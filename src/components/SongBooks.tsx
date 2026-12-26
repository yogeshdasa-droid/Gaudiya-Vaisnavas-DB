// The song books in «Canciones»: their covers, and where they say what is typed (the words of a song that is not in the
// Gauḍīya-gīti-guccha). A click opens the book, on that page.
import { useEffect, useState } from "react";
import { BookOpen } from "lucide-react";
import { DocListItem, fileUrl } from "../api";
import { foldName, Term } from "../fold";
import type { T } from "../i18n";
import { BookHit, searchSongBooks, SongBooks } from "../songBooks";

type OpenDoc = (docId: number, ordinal?: number, terms?: Term[]) => void;
const bare = (title: string) => title.replace(/\s·\s\d+$/, "").replace(/\.pdf$/i, "");

function BookCard({ book, onOpen, sub }: { book: DocListItem; onOpen: () => void; sub?: string }) {
  const [plain, setPlain] = useState(false);
  return (
    <button className="lib-book" onClick={onOpen} title={book.title}>
      <span className="lib-book-cover">
        {plain ? (
          <span className="lib-cover-ph" aria-hidden>
            <BookOpen size={34} strokeWidth={1.4} />
            <span>{bare(book.title)}</span>
          </span>
        ) : (
          <img src={fileUrl("cover", book.id)} alt="" loading="lazy" onError={() => setPlain(true)} />
        )}
      </span>
      <span className="lib-book-title">{bare(book.title)}</span>
      {sub && <span className="muted small">{sub}</span>}
    </button>
  );
}

/** `songs`: the book whose songs are one by one in «Versos» */
export function SongBookCovers({ t, books, typed, songs, onOpenDoc }: { t: T; books: SongBooks; typed: string; songs: { doc: number; sub: string; open: () => void }; onOpenDoc: OpenDoc }) {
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
            <BookCard key={b.id} book={b} sub={b.id === songs.doc ? songs.sub : undefined} onOpen={() => (b.id === songs.doc ? songs.open() : onOpenDoc(b.id))} />
          ))}
        </div>
      </section>
    );
  const others = books.others.filter(has).sort((a, b) => Number(b.id === songs.doc) - Number(a.id === songs.doc));
  return (
    <>
      {group(t.song.others, others)}
      {group(t.song.folderBooks, books.folder.filter(has))}
    </>
  );
}

/** Where the song books say what is typed. */
export function SongBookHits({ t, books, typed, onOpenDoc }: { t: T; books: SongBooks; typed: string; onOpenDoc: OpenDoc }) {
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
  if (q.length < 3) return null;
  return (
    <>
      <h2 className="songs-loose">
        {t.song.inBooks} <span className="muted small">{found?.q === q ? `(${found.hits.length})` : "…"}</span>
      </h2>
      {found?.q === q && !found.hits.length && <p className="muted">{t.song.notInBooks}</p>}
      {/* (what was found before stays while the next is looked for: the page does not jump) */}
      {found && (
        <div className="song-hits">
          {found.hits.map(({ hit, terms }) => (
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
