// Listening to a song (Whisper, 26-12-2026: «sometimes the same song is sung by different artists, would be nice if there was an
// option to choose which one you want to hear»): who sings it, each one a click, in its sheet and in the lists; and the dialog
// where a recording is given to a song or taken from it. The recordings are of a folder of the PC (songAudio.ts says which is
// which); the player is that of «Audios».
import { useCallback, useEffect, useMemo, useState } from "react";
import { FolderOpen, ListMusic, Pause, Play, Search } from "lucide-react";
import { open as openFolder } from "@tauri-apps/plugin-dialog";
import { api, libUrl, LibraryView, SONGS_LIB, VerseSet } from "../api";
import { clock, player, Track, useNow } from "../audioPlayer";
import { foldName } from "../fold";
import type { T } from "../i18n";
import { usePref } from "../prefs";
import { bySound, choose, fileName, Known, knownBy, Recording, singerOf, SongChoices, songKey, whoSings } from "../songAudio";
import type { SetAt } from "../verseSets";
import { useMenu } from "./audios/Transport";
import { Modal } from "./ui";

const FOLDER = "O:\\Gaudiya Vaisnavas DB\\_resources";
const NONE: SongChoices = {};

export interface SongAudio {
  folder: string | null;
  /** the songs of the book, by their key */
  names: Map<string, string>;
  auto: Map<string, string[]>;
  /** who sings each song */
  of: Map<string, Recording[]>;
  /** seconds of each recording */
  lengths: Record<string, number>;
  choices: SongChoices;
  setChoices: (c: SongChoices) => void;
  /** another folder */
  read: () => void;
}

// the folder is read once, and what each name says found out once
let reading: Promise<LibraryView> | null = null;
let lengthsOf: Promise<Record<string, number>> | null = null;
let said: { view: LibraryView; doc: number; auto: Map<string, string[]> } | null = null;
async function readFolder(): Promise<LibraryView> {
  const v = await api.getLibrary(SONGS_LIB);
  if (v.folder) return v;
  return api.setLibraryFolder(SONGS_LIB, FOLDER).then(() => api.getLibrary(SONGS_LIB), () => v);
}

const nameOf = (set: VerseSet) => set.parts.flatMap((p) => p.sections.map((s) => ({ name: s.name || p.name, first: s.first })));

/** The recordings of the songs of a book (null: it is not of songs, or they are being read). */
export function useSongAudio(set?: VerseSet): SongAudio | null {
  const songs = !!set?.songs;
  const [view, setView] = useState<LibraryView | null>(null);
  const [lengths, setLengths] = useState<Record<string, number>>({});
  const [choices, setChoices] = usePref<SongChoices>("songAudio", NONE);
  const [again, setAgain] = useState(0);
  const read = useCallback(() => {
    reading = lengthsOf = null;
    setAgain((n) => n + 1);
  }, []);
  useEffect(() => {
    if (!songs) return;
    let alive = true;
    (reading ??= readFolder()).then(
      (v) => {
        if (!alive) return;
        setView(v);
        if (!v.entries.length) return;
        (lengthsOf ??= api.audioDurations(SONGS_LIB)).then((l) => alive && setLengths(l), () => (lengthsOf = null));
      },
      () => (reading = null),
    );
    return () => void (alive = false);
  }, [songs, again]);
  return useMemo(() => {
    if (!set || !songs || !view) return null;
    const names = new Map(nameOf(set).map((s) => [songKey(s.name), s.name]));
    if (said?.view !== view || said.doc !== set.doc) {
      const known: Known[] = nameOf(set).map((s) => ({ key: songKey(s.name), sounds: knownBy(s.name, s.first) }));
      said = { view, doc: set.doc, auto: bySound(view.entries, known) };
    }
    return { folder: view.folder, names, auto: said.auto, of: whoSings(said.auto, choices), lengths, choices, setChoices, read };
  }, [set, songs, view, choices, lengths, setChoices, read]);
}

const singer = (t: T, r: { singer: string }) => r.singer || t.song.other;
const tracks = (t: T, list: Recording[], name: string, at: SetAt): Track[] =>
  list.map((r) => ({ rel: r.rel, url: libUrl(SONGS_LIB, r.rel), title: name, sub: [singer(t, r), r.note].filter(Boolean).join(" · "), song: at }));

/** In a list of songs: it plays, and if several sing it, it asks who. `now`: what is playing. */
export function SongPlay({ t, audio, list, name, at, now }: { t: T; audio: SongAudio; list: Recording[]; name: string; at: SetAt; now: ReturnType<typeof useNow> }) {
  const { open, setOpen, box } = useMenu();
  const on = list.some((r) => r.rel === now.rel);
  const play = (i: number) => {
    player.play(tracks(t, list, name, at), i);
    setOpen(false);
  };
  const one = list.length === 1;
  return (
    <span className="song-play" ref={box}>
      <button className={on ? "on" : ""} aria-expanded={one ? undefined : open} title={one ? `${t.song.listen}: ${singer(t, list[0])}` : t.song.who} onClick={() => (one ? play(0) : setOpen(!open))}>
        {on && now.playing ? <Pause size={14} /> : <Play size={14} />}
        {!one && <small>{list.length}</small>}
      </button>
      {open && (
        <div className="au-list-menu">
          <div className="au-list-menu-head">{t.song.who}</div>
          {list.map((r, i) => (
            <button key={r.rel} className={`au-list-menu-row${r.rel === now.rel ? " on" : ""}`} title={fileName(r.rel)} onClick={() => play(i)}>
              {r.rel === now.rel && now.playing ? <Pause size={13} /> : <Play size={13} />}
              <span>
                {singer(t, r)}
                {r.note && <em> · {r.note}</em>}
              </span>
              {audio.lengths[r.rel] > 0 && <em>{clock(audio.lengths[r.rel])}</em>}
            </button>
          ))}
        </div>
      )}
    </span>
  );
}

/** In the sheet of a song: who sings it, each one a click. */
export function SongSounds({ t, audio, name, at }: { t: T; audio: SongAudio; name: string; at: SetAt }) {
  const now = useNow();
  const [editing, setEditing] = useState(false);
  const key = songKey(name);
  const list = audio.of.get(key) ?? [];
  return (
    <div className="song-sounds">
      {list.map((r, i) => {
        const on = r.rel === now.rel;
        return (
          <button key={r.rel} className={`pick${on ? " on" : ""}`} aria-pressed={on && now.playing} title={fileName(r.rel)} onClick={() => player.play(tracks(t, list, name, at), i)}>
            {on && now.playing ? <Pause size={14} /> : <Play size={14} />}
            {singer(t, r)}
            {r.note && <small>{r.note}</small>}
            {audio.lengths[r.rel] > 0 && <small>{clock(audio.lengths[r.rel])}</small>}
          </button>
        );
      })}
      <button className="pick edit" title={t.song.edit} onClick={() => setEditing(true)}>
        <ListMusic size={15} /> {!list.length && t.song.add}
      </button>
      {editing && <SongPicker t={t} audio={audio} name={name} songKey={key} at={at} onClose={() => setEditing(false)} />}
    </div>
  );
}

const MOST = 120;
const has = (text: string, words: string[]) => {
  const t = foldName(text);
  return words.every((w) => t.includes(w));
};
/** Which recordings are of this song: those it has, and all the others to look for one; each can be listened to first. */
function SongPicker({ t, audio, name, songKey: key, at, onClose }: { t: T; audio: SongAudio; name: string; songKey: string; at: SetAt; onClose: () => void }) {
  const now = useNow();
  const [typed, setTyped] = useState("");
  // (as they were on opening it: one that is marked does not go to another place)
  const [had] = useState(() => new Set((audio.of.get(key) ?? []).map((r) => r.rel)));
  const { auto, choices } = audio;
  const songsOf = (rel: string) => choices.of?.[rel] ?? auto.get(rel) ?? [];
  const all = useMemo(
    () =>
      [...auto.keys()]
        .map((rel) => ({ rel, singer: singerOf(rel, choices.singers), file: fileName(rel), songs: (choices.of?.[rel] ?? auto.get(rel) ?? []).map((k) => audio.names.get(k) ?? k) }))
        // those that are of no song yet, before
        .sort((a, b) => Number(a.songs.length > 0) - Number(b.songs.length > 0) || a.file.localeCompare(b.file)),
    [auto], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const words = foldName(typed).split(" ").filter(Boolean);
  const mine = all.filter((r) => had.has(r.rel));
  const others = all.filter((r) => !had.has(r.rel) && (!words.length || has(`${r.file} ${r.rel} ${r.singer} ${r.songs.join(" ")}`, words)));
  const row = (r: (typeof all)[number]) => {
    const on = r.rel === now.rel;
    const elsewhere = songsOf(r.rel).filter((k) => k !== key).map((k) => audio.names.get(k) ?? k);
    return (
      <div key={r.rel} className={`song-pick${on ? " on" : ""}`}>
        <button className="icon-btn" title={t.song.listen} onClick={() => player.play(tracks(t, [{ rel: r.rel, singer: r.singer, note: "" }], r.file, at), 0)}>
          {on && now.playing ? <Pause size={14} /> : <Play size={14} />}
        </button>
        <label>
          <input type="checkbox" checked={songsOf(r.rel).includes(key)} onChange={(e) => audio.setChoices(choose(choices, auto, r.rel, key, e.target.checked))} />
          <span>
            {r.file}
            <small>{[singer(t, r), ...r.rel.split("/").slice(1, -1), elsewhere.length ? `→ ${elsewhere.join(" · ")}` : ""].filter(Boolean).join(" · ")}</small>
          </span>
          {audio.lengths[r.rel] > 0 && <em>{clock(audio.lengths[r.rel])}</em>}
        </label>
      </div>
    );
  };
  const change = async () => {
    const d = await openFolder({ directory: true, title: t.song.folder });
    if (typeof d === "string") await api.setLibraryFolder(SONGS_LIB, d).then(audio.read);
  };
  return (
    <Modal
      title={name}
      icon={<ListMusic size={18} />}
      wide
      className="song-picker"
      onClose={onClose}
      footer={
        <button className="btn ghost" title={t.song.folder} onClick={() => void change()}>
          <FolderOpen size={15} /> {audio.folder ?? t.song.folder}
        </button>
      }
    >
      <p className="muted">{t.song.hint}</p>
      {mine.map(row)}
      <div className="person-filter">
        <Search size={14} />
        <input autoFocus value={typed} placeholder={t.song.find} spellCheck={false} onChange={(e) => setTyped(e.target.value)} />
      </div>
      {others.slice(0, MOST).map(row)}
      {!others.length && <p className="muted">{t.song.nothing}</p>}
      {others.length > MOST && <p className="muted">{t.song.more(others.length - MOST)}</p>}
    </Modal>
  );
}
