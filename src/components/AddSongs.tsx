// New recordings, several at once (Whisper, 31-12-2026: «para añadir songs o cambiarlas y buscarlas, ¿se podría mejorar?»): files of
// the PC, chosen or dropped on «Canciones», or a page of the web; each one with its song, that is guessed by its name, and who sings
// them. A file whose song is not said goes to «Por colocar».
import { useMemo, useState } from "react";
import { FileMusic, Globe, Link2, Music, X } from "lucide-react";
import { open as openFiles } from "@tauri-apps/plugin-dialog";
import { api, SONGS_LIB } from "../api";
import { foldName } from "../fold";
import type { T } from "../i18n";
import { nearSongs, putInSong } from "../looseSongs";
import { AUDIO, fileName, folderOf, pageOf, songsOf, whoIn, withLink } from "../songAudio";
import type { SongAudio } from "./SongAudio";
import { SongFinder } from "./SongFinder";
import { Modal } from "./ui";

interface One {
  id: string;
  /** a page of the web, and not a file */
  url?: string;
  name: string;
  keys: string[];
  near: string[];
}
const slashes = (path: string) => path.replace(/\\/g, "/");

export function AddSongs({ t, audio, files = [], onClose, onDone }: { t: T; audio: SongAudio; /** those that were dropped on the page */ files?: string[]; onClose: () => void; /** the song of the first one («»: of none) */ onDone: (key: string, n: number) => void }) {
  const { auto, choices, all } = audio;
  const one = (path: string): One => {
    const file = slashes(path);
    return { id: path, name: fileName(file), keys: songsOf(file.slice(file.lastIndexOf("/") + 1), all.known), near: nearSongs(file, all.known) };
  };
  const [list, setList] = useState<One[]>(() => files.map(one));
  const [who, setWho] = useState("");
  const [link, setLink] = useState("");
  const [told, setTold] = useState("");
  const [busy, setBusy] = useState(false);
  const singers = useMemo(() => [...new Set([...auto.keys()].map((r) => whoIn(r, choices)))].filter(Boolean).sort((a, b) => foldName(a).localeCompare(foldName(b))), [auto, choices]);
  const more = (l: One[]) => setList((was) => [...was, ...l.filter((x) => !was.some((y) => y.id === x.id))]);
  const chooseFiles = async () => {
    const got = await openFiles({ multiple: true, title: t.song.addNew, filters: [{ name: "Audio", extensions: AUDIO }] });
    if (got?.length) more(got.map(one));
  };
  const addLink = () => {
    const url = pageOf(link);
    if (!url) return setTold(t.song.noPage);
    more([{ id: url, url, name: url, keys: [], near: [] }]);
    setLink("");
    setTold("");
  };
  const save = async () => {
    // (a page is kept with its song: without one it would be nowhere)
    if (list.some((x) => x.url && !x.keys.length)) return setTold(t.song.linkNeeds);
    setBusy(true);
    setTold(t.song.copying);
    try {
      const mine = list.filter((x) => !x.url);
      const rels = mine.length ? await api.libraryAddAudio(SONGS_LIB, mine.map((x) => x.id), folderOf(who, auto.keys(), choices.singers)) : [];
      let next = choices;
      mine.forEach((x, i) => {
        for (const k of x.keys) next = putInSong(next, auto, rels[i], k);
        // (it was taken out of the one its name says)
        if (!x.keys.length && one(x.id).keys.length) next = { ...next, of: { ...next.of, [rels[i]]: [] } };
      });
      for (const x of list) if (x.url) next = withLink(next, x.keys[0], { url: x.url, singer: who.trim() });
      audio.setChoices(next);
      audio.read();
      onDone(list[0].keys[0] ?? "", list.length);
    } catch (e) {
      setTold(String(e));
      setBusy(false);
    }
  };
  return (
    <Modal
      title={t.song.addNew}
      icon={<Music size={18} />}
      wide
      className="song-add"
      onClose={onClose}
      footer={
        <>
          <span className="muted small grow">{told}</span>
          <button className="btn ghost" onClick={onClose}>
            {t.cancel}
          </button>
          <button className="btn" disabled={!list.length || busy} onClick={() => void save()}>
            {t.song.addN(list.length)}
          </button>
        </>
      }
    >
      <div className="song-add-from">
        <button className="btn ghost" autoFocus onClick={() => void chooseFiles()}>
          <FileMusic size={15} /> {t.song.files}
        </button>
        <span className="song-add-link">
          <input value={link} placeholder={t.song.linkHint} spellCheck={false} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addLink()} />
          <button className="btn ghost" disabled={!link.trim()} onClick={addLink}>
            <Link2 size={15} /> {t.song.addLink}
          </button>
        </span>
      </div>
      <p className="muted small">{t.song.filesHint}</p>
      {list.length > 0 && (
        <>
          <label className="song-add-who">
            {t.song.who}
            <input value={who} placeholder={t.song.nameNobody} list="song-add-singers" spellCheck={false} onChange={(e) => setWho(e.target.value)} />
            <datalist id="song-add-singers">
              {singers.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </label>
          {list.map((x) => (
            <section key={x.id} className="song-add-one">
              <header>
                {x.url ? <Globe size={15} /> : <Music size={15} />}
                <b>{x.name}</b>
                <button className="icon-btn" title={t.song.leaveOut} aria-label={t.song.leaveOut} onClick={() => setList(list.filter((y) => y !== x))}>
                  <X size={14} />
                </button>
              </header>
              <SongFinder t={t} songs={all.songs} keys={x.keys} near={x.near} onKeys={(keys) => setList(list.map((y) => (y === x ? { ...x, keys } : y)))} />
            </section>
          ))}
        </>
      )}
    </Modal>
  );
}
