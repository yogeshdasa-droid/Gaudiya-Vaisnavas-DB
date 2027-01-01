// Where a book is (Whisper, 31-12-2026: «that one is no song book… we take it out of there and put it in his library, and perhaps
// the option of my being able to do it»): its library, and whether it is among the song books.
import { useMemo, useState } from "react";
import { FolderInput, Library, Search, UserRound } from "lucide-react";
import { api, DocListItem, PersonListItem } from "../../api";
import { foldName } from "../../fold";
import type { T } from "../../i18n";
import { homeOf, isSongBook, librariesOf, SONG_FOLDER, songsMark } from "../../songBooks";
import { Modal } from "../ui";
import { useVerseSets } from "../VerseSets";
import { filterPersons } from "./shared";

/** `out`: it was asked for from the song books, so as to take it out of them */
export function BookDialog({ t, book, out, docs, persons, onClose, onDone }: { t: T; book: DocListItem; out: boolean; docs: DocListItem[]; persons: PersonListItem[]; onClose: () => void; onDone: (library: string, songs: boolean) => void }) {
  const sets = useVerseSets();
  const read = useMemo(() => sets?.filter((s) => s.songs).map((s) => s.doc) ?? [], [sets]);
  const [ticked, setTicked] = useState<boolean | null>(out ? false : null);
  const [dir, setDir] = useState(book.dir);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const songs = ticked ?? isSongBook(book, read);
  // (out of the song books, what is in their folder has to go to some library)
  const nowhere = !songs && dir === SONG_FOLDER;

  const libraries = useMemo(() => librariesOf(docs), [docs]);
  const rows = useMemo(() => {
    const words = foldName(typed).split(" ").filter(Boolean);
    const found = libraries.filter((l) => words.every((w) => foldName(l.name).includes(w)));
    const known = new Set(found.map((l) => l.dir));
    // the records whose library this would be: those that have one under another name, and those that have none yet
    const more = filterPersons(persons, typed, 12)
      .map((p) => ({ dir: homeOf(p), name: p.name, books: libraries.find((l) => l.dir === homeOf(p))?.books ?? 0 }))
      .filter((l) => !known.has(l.dir));
    const here = found.find((l) => l.dir === dir);
    return [...(here ? [here] : []), ...found.filter((l) => l !== here), ...more];
    // (the one that is picked does not jump to the top of the list under the mouse)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [libraries, persons, typed]);

  const save = () =>
    sets &&
    !nowhere &&
    api
      .placeBook(book.id, dir, songsMark({ ...book, dir }, songs, read))
      .then(() => onDone(dir.slice(dir.indexOf("/") + 1), songs))
      .catch((e) => setError(String(e)));

  return (
    <Modal
      title={t.bookAt.title}
      icon={<FolderInput size={18} />}
      onClose={onClose}
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>
            {t.cancel}
          </button>
          <button className="btn" autoFocus={!nowhere} disabled={!sets || nowhere} onClick={save}>
            {t.save}
          </button>
        </>
      }
    >
      <p className="book-at-name">{book.title}</p>
      <label className="check">
        <input type="checkbox" checked={songs} onChange={(e) => setTicked(e.target.checked)} /> {t.bookAt.songs}
      </label>
      <div className="person-filter book-at-find">
        <Search size={14} />
        <input
          value={typed}
          autoFocus={nowhere}
          placeholder={t.bookAt.find}
          spellCheck={false}
          onChange={(e) => setTyped(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && typed && rows[0] && setDir(rows[0].dir)}
        />
      </div>
      {nowhere && <p className="muted small">{t.bookAt.choose}</p>}
      <div className="picker-list static book-at-list" role="listbox" aria-label={t.bookAt.library}>
        {rows.map((l) => (
          <button key={l.dir} role="option" aria-selected={l.dir === dir} className={l.dir === dir ? "on" : ""} onClick={() => setDir(l.dir)}>
            {l.books ? <Library size={13} /> : <UserRound size={13} />} {l.name}
            <em>{[l.dir === book.dir && t.bookAt.here, l.books ? t.bookAt.books(l.books) : t.bookAt.none].filter(Boolean).join(" · ")}</em>
          </button>
        ))}
        {!rows.length && <p className="muted small">{t.bookAt.nothing}</p>}
      </div>
      {error && <div className="error-box">{error}</div>}
    </Modal>
  );
}
