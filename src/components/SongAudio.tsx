// Listening to a song (Whisper, 26-12-2026: «sometimes the same song is sung by different artists, would be nice if there was an
// option to choose which one you want to hear»): who sings it, each one a click, in its sheet and in the lists; and the dialog
// where a recording is given to a song or taken from it, and new ones are put («an option for me to add a song or link to some
// canciones that has no audio»): a file of the PC, which is copied to the folder of the recordings, or a page of the web. Which
// recording is of which song, songAudio.ts says; the player is that of «Audios».
import { useCallback, useEffect, useMemo, useState } from "react";
import { FileMusic, FolderOpen, Globe, Link2, ListMusic, Pause, Play, Plus, Search, X } from "lucide-react";
import { open as openFolder } from "@tauri-apps/plugin-dialog";
import { api, libUrl, LibraryView, SONGS_LIB, VerseSet } from "../api";
import { clock, player, Track, useNow } from "../audioPlayer";
import { foldName } from "../fold";
import type { T } from "../i18n";
import { usePref } from "../prefs";
import { AUDIO, bySound, choose, fileName, folderOf, pageOf, Recording, SongChoices, whoIn, whoSings, withLink, withoutLink } from "../songAudio";
import { AllSongs, allSongs } from "../songs";
import type { SetAt } from "../verseSets";
import { useMenu } from "./audios/Transport";
import { NamePencil, useNamer } from "./SongName";
import { ask, Modal } from "./ui";

const FOLDER = "O:\\Gaudiya Vaisnavas DB\\_resources";
const NONE: SongChoices = {};

// the pages of the web are opened inside the window (App says how)
let openPage: (url: string, title: string) => void = (url) => void api.openExternal(url);
export const setSongPage = (f: typeof openPage) => void (openPage = f);

export interface SongAudio {
  folder: string | null;
  /** the folder is not there (a disc that is not connected) */
  missing: boolean;
  /** the songs of all the books, each one once */
  all: AllSongs;
  /** how each song is called, by its key */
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
let said: { view: LibraryView; all: AllSongs; auto: Map<string, string[]> } | null = null;
let songsOf: { sets: VerseSet[]; all: AllSongs } | null = null;
const songsIn = (sets: VerseSet[]) => (songsOf?.sets === sets ? songsOf : (songsOf = { sets, all: allSongs(sets) })).all;
async function readFolder(): Promise<LibraryView> {
  const v = await api.getLibrary(SONGS_LIB);
  if (v.folder) return v;
  return api.setLibraryFolder(SONGS_LIB, FOLDER).then(() => api.getLibrary(SONGS_LIB), () => v);
}

/** The recordings of the songs of these books (null: none is said, or they are being read). */
export function useSongAudio(sets?: VerseSet[]): SongAudio | null {
  const songs = !!sets;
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
    if (!sets || !view) return null;
    const all = songsIn(sets);
    if (said?.view !== view || said.all !== all) said = { view, all, auto: bySound(view.entries, all.known) };
    return { folder: view.folder, missing: view.missing, all, names: all.names, auto: said.auto, of: whoSings(said.auto, choices), lengths, choices, setChoices, read };
  }, [sets, view, choices, lengths, setChoices, read]);
}

/** another folder of recordings */
export async function changeFolder(t: T, audio: SongAudio) {
  const d = await openFolder({ directory: true, title: t.song.folder });
  if (typeof d === "string") await api.setLibraryFolder(SONGS_LIB, d).then(audio.read);
}

export const singer = (t: T, r: { singer: string }) => r.singer || t.song.other;
/** what tells it from the others: how the user calls it, and its disc */
const noteOf = (r: Recording) => [r.title, r.note].filter(Boolean).join(" · ");
const tracks = (t: T, list: Recording[], name: string, at: SetAt): Track[] =>
  list.filter((r) => !r.url).map((r) => ({ rel: r.rel, url: libUrl(SONGS_LIB, r.rel), title: r.title ?? name, sub: [singer(t, r), r.note].filter(Boolean).join(" · "), song: { at } }));

/** one of those of a song: it is played, or its page opened */
function hear(t: T, list: Recording[], r: Recording, name: string, at: SetAt) {
  if (r.url) {
    player.pause();
    return openPage(r.url, `${name} · ${singer(t, r)}`);
  }
  const files = tracks(t, list, name, at);
  player.play(files, files.findIndex((f) => f.rel === r.rel));
}
const Sign = ({ r, now, size }: { r: { rel: string; url?: string }; now: ReturnType<typeof useNow>; size: number }) => (r.url ? <Globe size={size} /> : r.rel === now.rel && now.playing ? <Pause size={size} /> : <Play size={size} />);

/** In a list of songs: it plays, and if several sing it, it asks who; and one that has nothing, a button to put it. */
export function SongPlay({ t, audio, list, name, at, now, onAdd }: { t: T; audio: SongAudio; list: Recording[]; name: string; at: SetAt; /** what is playing */ now: ReturnType<typeof useNow>; onAdd?: () => void }) {
  const { open, setOpen, box } = useMenu();
  const on = list.some((r) => r.rel === now.rel);
  const play = (r: Recording) => {
    hear(t, list, r, name, at);
    setOpen(false);
  };
  if (!list.length)
    return (
      <span className="song-play none">
        {onAdd && (
          <button title={t.song.add} aria-label={t.song.add} onClick={onAdd}>
            <Plus size={14} />
          </button>
        )}
      </span>
    );
  const one = list.length === 1;
  return (
    <span className="song-play" ref={box}>
      <button className={on ? "on" : ""} aria-expanded={one ? undefined : open} title={one ? `${t.song.listen}: ${singer(t, list[0])}` : t.song.who} onClick={() => (one ? play(list[0]) : setOpen(!open))}>
        {one ? <Sign r={list[0]} now={now} size={14} /> : on && now.playing ? <Pause size={14} /> : <Play size={14} />}
        {!one && <small>{list.length}</small>}
      </button>
      {open && (
        <div className="au-list-menu">
          <div className="au-list-menu-head">{t.song.who}</div>
          {list.map((r) => (
            <button key={r.rel} className={`au-list-menu-row${r.rel === now.rel ? " on" : ""}`} title={r.url ?? fileName(r.rel)} onClick={() => play(r)}>
              <Sign r={r} now={now} size={13} />
              <span>
                {singer(t, r)}
                {noteOf(r) && <em> · {noteOf(r)}</em>}
              </span>
              {audio.lengths[r.rel] > 0 && <em>{clock(audio.lengths[r.rel])}</em>}
            </button>
          ))}
          {onAdd && (
            <button className="au-list-menu-row more" onClick={() => (setOpen(false), onAdd())}>
              <Plus size={13} />
              <span>{t.song.another}</span>
            </button>
          )}
        </div>
      )}
    </span>
  );
}

/** The dialog of a song, for a page with a list of them (a song that is given a recording may leave the list; the dialog stays). */
export function useSongPicker(t: T, audio: SongAudio | null) {
  const [of, setOf] = useState<{ name: string; at: SetAt } | null>(null);
  const open = useCallback((name: string, at: SetAt) => setOf({ name, at }), []);
  return { open, dialog: of && audio && <SongPicker t={t} audio={audio} name={of.name} songKey={audio.all.keyAt(of.at)} at={of.at} onClose={() => setOf(null)} /> };
}

/** In the sheet of a song: who sings it, each one a click. */
export function SongSounds({ t, audio, name, at }: { t: T; audio: SongAudio; name: string; at: SetAt }) {
  const now = useNow();
  const [editing, setEditing] = useState(false);
  const key = audio.all.keyAt(at);
  const list = audio.of.get(key) ?? [];
  return (
    <div className="song-sounds">
      {list.map((r) => {
        const on = r.rel === now.rel;
        return (
          <button key={r.rel} className={`pick${on ? " on" : ""}`} aria-pressed={r.url ? undefined : on && now.playing} title={r.url ?? fileName(r.rel)} onClick={() => hear(t, list, r, name, at)}>
            <Sign r={r} now={now} size={14} />
            {singer(t, r)}
            {noteOf(r) && <small>{noteOf(r)}</small>}
            {audio.lengths[r.rel] > 0 && <small>{clock(audio.lengths[r.rel])}</small>}
          </button>
        );
      })}
      <button className="pick edit" title={t.song.edit} onClick={() => setEditing(true)}>
        <ListMusic size={15} /> {list.length ? t.song.change : t.song.add}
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
/** Which recordings are of this song: a new one is put, or one of those there are is looked for; each can be listened to first. */
function SongPicker({ t, audio, name, songKey: key, at, onClose }: { t: T; audio: SongAudio; name: string; songKey: string; at: SetAt; onClose: () => void }) {
  const now = useNow();
  const [typed, setTyped] = useState("");
  // (as they were on opening it: one that is marked does not go to another place)
  const [had, setHad] = useState(() => new Set((audio.of.get(key) ?? []).map((r) => r.rel)));
  const [who, setWho] = useState("");
  const [link, setLink] = useState("");
  const [told, setTold] = useState("");
  const { auto, choices } = audio;
  const namer = useNamer(t, audio);
  const links = choices.links?.[key] ?? [];
  const page = pageOf(link);
  const singers = useMemo(() => [...new Set([...auto.keys()].map((rel) => whoIn(rel, choices)))].filter(Boolean).sort((a, b) => foldName(a).localeCompare(foldName(b))), [auto, choices]);
  const addFiles = async () => {
    if (!audio.folder || audio.missing) return changeFolder(t, audio);
    const files = await openFolder({ multiple: true, title: `${t.song.file} ${name}`, filters: [{ name: "Audio", extensions: AUDIO }] });
    if (!files?.length) return;
    setTold(t.song.copying);
    try {
      const rels = await api.libraryAddAudio(SONGS_LIB, files, folderOf(who, auto.keys(), choices.singers));
      audio.setChoices(rels.reduce((c, rel) => choose(c, auto, rel, key, true), choices));
      setHad(new Set([...had, ...rels]));
      setTold(t.song.added(rels.join(" · ")));
      audio.read();
    } catch (e) {
      setTold(String(e));
    }
  };
  const addLink = () => {
    if (!page) return setTold(t.song.noPage);
    audio.setChoices(withLink(choices, key, { url: page, singer: who.trim() }));
    setLink("");
    setTold("");
  };
  const songsOf = (rel: string) => choices.of?.[rel] ?? auto.get(rel) ?? [];
  const all = useMemo(
    () =>
      [...auto.keys()]
        .map((rel) => ({ rel, file: fileName(rel), songs: (choices.of?.[rel] ?? auto.get(rel) ?? []).map((k) => audio.names.get(k) ?? k) }))
        // those that are of no song yet, before
        .sort((a, b) => Number(a.songs.length > 0) - Number(b.songs.length > 0) || a.file.localeCompare(b.file)),
    [auto], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const words = foldName(typed).split(" ").filter(Boolean);
  // (its title and who sings it, as they are now: they may have just been changed)
  const called = (rel: string, file: string) => choices.called?.[rel]?.title ?? file;
  const mine = all.filter((r) => had.has(r.rel));
  const others = all.filter((r) => !had.has(r.rel) && (!words.length || has(`${called(r.rel, r.file)} ${r.rel} ${whoIn(r.rel, choices)} ${r.songs.join(" ")}`, words)));
  const row = (r: (typeof all)[number]) => {
    const on = r.rel === now.rel, title = called(r.rel, r.file), who = whoIn(r.rel, choices);
    const here = songsOf(r.rel).includes(key);
    const elsewhere = songsOf(r.rel).filter((k) => k !== key).map((k) => audio.names.get(k) ?? k);
    return (
      <div key={r.rel} className={`song-pick${on ? " on" : ""}${here || !had.has(r.rel) ? "" : " out"}`}>
        <button className="song-hear" title={t.song.listen} onClick={() => player.play(tracks(t, [{ rel: r.rel, singer: who, note: "" }], title, at), 0)}>
          {on && now.playing ? <Pause size={14} /> : <Play size={14} />}
          <span>
            {title}
            <small>{[singer(t, { singer: who }), ...r.rel.split("/").slice(1, -1), elsewhere.length ? `→ ${elsewhere.join(" · ")}` : ""].filter(Boolean).join(" · ")}</small>
          </span>
          {audio.lengths[r.rel] > 0 && <em>{clock(audio.lengths[r.rel])}</em>}
        </button>
        <NamePencil t={t} onClick={() => namer.open(r.rel)} />
        <button className="btn ghost small song-in" onClick={() => audio.setChoices(choose(choices, auto, r.rel, key, !here))}>
          {here ? <X size={13} /> : <Plus size={13} />} {here ? t.song.takeOff : t.song.putThis}
        </button>
      </div>
    );
  };
  return (
    <>
      <Modal
        title={name}
        icon={<ListMusic size={18} />}
        wide
        className="song-picker"
        onClose={onClose}
        footer={
          <button className="btn ghost" title={t.song.folder} onClick={() => void changeFolder(t, audio)}>
            <FolderOpen size={15} /> {audio.folder ?? t.song.folder}
          </button>
        }
      >
        {mine.map(row)}
        {links.map((l) => (
          <div key={l.url} className="song-pick">
            <button className="icon-btn" title={t.song.openPage} onClick={() => hear(t, [], { rel: l.url, url: l.url, singer: l.singer, note: "" }, name, at)}>
              <Globe size={14} />
            </button>
            <span className="song-link">
              {l.singer || t.song.link}
              <small>{l.url}</small>
            </span>
            <button className="icon-btn" title={t.song.removeLink} onClick={async () => (await ask(t.song.removeLinkAsk(l.url))) && audio.setChoices(withoutLink(choices, key, l.url))}>
              <X size={14} />
            </button>
          </div>
        ))}
        <h3>{t.song.new}</h3>
        <div className="song-new">
          <input value={who} placeholder={t.song.whoNew} list="song-singers" spellCheck={false} onChange={(e) => setWho(e.target.value)} />
          <datalist id="song-singers">
            {singers.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
          <button className="btn ghost" title={t.song.fileHint} onClick={() => void addFiles()}>
            <FileMusic size={15} /> {t.song.file}
          </button>
          <input value={link} placeholder={t.song.linkHint} spellCheck={false} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addLink()} />
          <button className="btn ghost" disabled={!link.trim()} onClick={addLink}>
            <Link2 size={15} /> {t.song.addLink}
          </button>
        </div>
        {told && <p className="muted small">{told}</p>}
        <h3>{t.song.those}</h3>
        <p className="muted small">{t.song.hint}</p>
        <div className="person-filter">
          <Search size={14} />
          <input autoFocus value={typed} placeholder={t.song.find} spellCheck={false} onChange={(e) => setTyped(e.target.value)} />
        </div>
        {others.slice(0, MOST).map(row)}
        {!others.length && <p className="muted">{t.song.nothing}</p>}
        {others.length > MOST && <p className="muted">{t.song.more(others.length - MOST)}</p>}
      </Modal>
      {namer.dialog}
    </>
  );
}
