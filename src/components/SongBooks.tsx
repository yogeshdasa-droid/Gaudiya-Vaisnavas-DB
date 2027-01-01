// The song books in «Canciones»: their covers, and where they say what is typed (the words of a song that is in none of those
// that are song by song). A click opens the book, on that page.
import { useEffect, useMemo, useState } from "react";
import { BookOpen, FolderInput, Trash2 } from "lucide-react";
import { DocListItem, fileUrl } from "../api";
import { foldName, Term } from "../fold";
import type { T } from "../i18n";
import { BookHit, searchSongBooks, SongBooks } from "../songBooks";
import type { SetAt } from "../verseSets";

export interface SungAt {
  key: string;
  name: string;
  at: SetAt;
}
type OpenDoc = (docId: number, ordinal?: number, terms?: Term[]) => void;
/** what can be done with a book from its cover */
export interface BookActs {
  /** out of the song books, or to another library */
  place: (docId: number) => void;
  trash: (docId: number) => void;
}
const bare = (title: string) => title.replace(/\s·\s\d+$/, "").replace(/\.pdf$/i, "");

function BookCard({ t, book, onOpen, sub, acts }: { t: T; book: DocListItem; onOpen: () => void; sub?: string; acts: BookActs }) {
  const [plain, setPlain] = useState(false);
  return (
    <button className="lib-book" data-ctx="doc" data-id={book.id} onClick={onOpen} title={book.title}>
      <span className="lib-book-cover">
        {plain ? (
          <span className="lib-cover-ph" aria-hidden>
            <BookOpen size={34} strokeWidth={1.4} />
            <span>{bare(book.title)}</span>
          </span>
        ) : (
          <img src={fileUrl("cover", book.id)} alt="" loading="lazy" onError={() => setPlain(true)} />
        )}
        <span role="button" className="lib-cover-edit" title={t.bookAt.button} onClick={(e) => (e.stopPropagation(), acts.place(book.id))}>
          <FolderInput size={14} />
        </span>
        <span role="button" className="lib-cover-edit trash" title={t.moveToTrash} onClick={(e) => (e.stopPropagation(), acts.trash(book.id))}>
          <Trash2 size={14} />
        </span>
      </span>
      <span className="lib-book-title">{bare(book.title)}</span>
      {sub && <span className="muted small">{sub}</span>}
    </button>
  );
}

/** `songs`: the books whose songs are one by one in «Versos» (they go before the others) */
export function SongBookCovers({ t, books, typed, songs, onOpenDoc, acts }: { t: T; books: SongBooks; typed: string; songs: Map<number, { sub: string; open: () => void }>; onOpenDoc: OpenDoc; acts: BookActs }) {
  const words = foldName(typed).split(/\s+/).filter(Boolean);
  const has = (d: DocListItem) => words.every((w) => foldName(d.title).includes(w));
  const group = (name: string, list: DocListItem[]) =>
    list.length > 0 && (
      <section className="lib-group">
        <h2 className="lib-dir">
          {name} <span className="muted small">({list.length})</span>
        </h2>
        <div className="lib-items covers">
          {list.map((b) => (
            <BookCard key={b.id} t={t} book={b} acts={acts} sub={songs.get(b.id)?.sub} onOpen={songs.get(b.id)?.open ?? (() => onOpenDoc(b.id))} />
          ))}
        </div>
      </section>
    );
  const order = [...songs.keys()].reverse();
  const shown = (list: DocListItem[]) => list.filter(has).sort((a, b) => order.indexOf(b.id) - order.indexOf(a.id));
  return (
    <>
      {group(t.song.others, shown(books.others))}
      {group(t.song.folderBooks, shown(books.folder))}
    </>
  );
}

/** Where the song books say what is typed: in the words of a song (a click, and it is seen beside), and in the books that are not song by
 *  song. `songAt`: the song that is in a page of a book. */
export function SongBookHits({ t, books, typed, onOpenDoc, songAt, onSong, not }: { t: T; books: SongBooks; typed: string; onOpenDoc: OpenDoc; songAt: (docId: number, ordinal: number) => SungAt | null; onSong: (at: SetAt) => void; /** the songs that are already on the page */ not?: Set<string> }) {
  const [found, setFound] = useState<{ q: string; hits: BookHit[] } | null>(null);
  const q = typed.trim();
  useEffect(() => {
    if (q.length < 3) return setFound(null);
    let alive = true;
    const wait = window.setTimeout(() => void searchSongBooks(q, books).then((hits) => alive && setFound({ q, hits })), 350);
    return () => {
      alive = false;
      window.clearTimeout(wait);
    };
  }, [q, books]);
  const [songs, rest] = useMemo(() => {
    const songs = new Map<string, SungAt & { snippet: string }>(), rest: BookHit[] = [];
    for (const h of found?.hits ?? []) {
      const s = songAt(h.hit.docId, h.hit.ordinal);
      if (!s) rest.push(h);
      // (several books have it: once)
      else if (!not?.has(s.key) && !songs.has(s.key)) songs.set(s.key, { ...s, snippet: h.hit.snippet });
    }
    return [[...songs.values()], rest];
  }, [found, songAt, not]);
  if (q.length < 3) return null;
  return (
    <>
      {songs.length > 0 && (
        <>
          <h2 className="songs-loose">
            {t.song.inWords} <span className="muted small">({songs.length})</span>
          </h2>
          <div className="song-hits">
            {songs.map((s) => (
              <button key={s.key} onClick={() => onSong(s.at)}>
                <b>{s.name}</b>
                <span className="snippet" dangerouslySetInnerHTML={{ __html: s.snippet }} />
              </button>
            ))}
          </div>
        </>
      )}
      <h2 className="songs-loose">
        {t.song.inBooks} <span className="muted small">{found?.q === q ? `(${rest.length})` : "…"}</span>
      </h2>
      {found?.q === q && !rest.length && !songs.length && <p className="muted">{t.song.notInBooks}</p>}
      {/* (what was found before stays while the next is looked for: the page does not jump) */}
      {found && (
        <div className="song-hits">
          {rest.map(({ hit, terms }) => (
            <button key={hit.sectionId} onClick={() => onOpenDoc(hit.docId, hit.ordinal, terms)}>
              <b>
                {bare(hit.title)}
                {hit.heading && hit.sections > 1 && <small> · {hit.heading}</small>}
              </b>
              <span className="snippet" dangerouslySetInnerHTML={{ __html: hit.snippet }} />
            </button>
          ))}
        </div>
      )}
    </>
  );
}
