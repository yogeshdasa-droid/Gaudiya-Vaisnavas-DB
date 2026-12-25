import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Quote, Search } from "lucide-react";
import { PageHead } from "./PageHead";
import { VerseCard } from "./VerseCard";
import { buildIndex, useShelf, VERSES_DIR, verseCards } from "./useVerses";
import { api, DocListItem, VerseHit } from "../api";
import { T } from "../i18n";
import { Shelf, ShelfAt, ShelfChapter, ShelfPart, shortRef, titleOf, VersePlaceOf, workOf } from "../verseRefs";

/** a part with so few verses (what the library has of the Bhakti-rasāmṛta-sindhu) is read whole, not chapter by chapter */
const FEW = 40;
const versesOf = (p: ShelfPart) => p.chapters.reduce((n, c) => n + c.verses.length, 0);
const isWhole = (p: ShelfPart) => p.chapters.length === 1 || versesOf(p) <= FEW;

/** «Versos» (Whisper, 21-11-2026; by works and chapters since 25-12-2026): the books of verses (collection «Versos», one
 *  section for each verse, loaded by scripts/datos/versos/cargar.mjs), from the work to the canto, the chapter and its verses.
 *  To look for one, the search box on top: a reference or some words of it. */
export function Verses({ t, lang, docs, at, onAt, onOpenDoc, onFind }: {
  t: T;
  lang: string;
  docs: DocListItem[];
  /** the work, canto or chapter being read (the back arrow goes from one to the other) */
  at?: ShelfAt;
  onAt: (at?: ShelfAt) => void;
  onOpenDoc: (docId: number, ordinal?: number) => void;
  /** to the search box on top */
  onFind: () => void;
}) {
  const shelf = useShelf(docs);
  const [indexing, setIndexing] = useState(false);
  const [indexN, setIndexN] = useState<number | null>(null);
  // the library changed after the index was built (a text was added or edited)
  const [stale, setStale] = useState(false);
  const build = async () => {
    setIndexing(true);
    try {
      setIndexN(await buildIndex());
      setStale(false);
    } finally {
      setIndexing(false);
    }
  };
  useEffect(() => {
    // not built → build it; out of date for more than a day → build it again by itself; out of date since a little → say so
    api
      .verseIndexStatus()
      .then((st) => {
        if (st.verses > 0) setIndexN(st.verses);
        if (st.verses === 0 || (st.stale && st.age_hours >= 24)) build();
        else setStale(st.stale);
      })
      .catch(() => setIndexN(0));
  }, []);
  const onVerse = (p: VersePlaceOf) => {
    const to = shelf?.at(p);
    if (to) onAt(to);
    else onOpenDoc(p.docId, p.ordinal);
  };
  const box = useRef<HTMLDivElement>(null);
  const page = at ? `${at.work}|${at.part}|${at.chapter ?? ""}` : "";
  useEffect(() => {
    // (in braces: what a scroll gives back is not for React, which would take it for something to call on leaving)
    box.current?.scrollTo({ top: 0 });
  }, [page]);

  const books = docs.filter((d) => d.dir.split("/")[0] === VERSES_DIR);
  const part = at && shelf?.part(at.work, at.part);
  return (
    <div className="verses-page" ref={box}>
      {!books.length ? (
        <>
          <PageHead t={t} icon={Quote} title={t.verses} />
          <p className="muted">{t.versesNone}</p>
        </>
      ) : !shelf || !at || !part ? (
        <>
          <PageHead t={t} icon={Quote} title={t.verses} sub={shelf ? t.versesCount(shelf.total.toLocaleString(lang)) : undefined} help={[t.versesHelp, t.versesHelp2]} actions={<FindButton t={t} onFind={onFind} />} />
          {shelf && <Landing t={t} shelf={shelf} loose={books.filter((b) => shelf.loose.has(b.id))} onAt={onAt} onOpenDoc={onOpenDoc} />}
        </>
      ) : at.chapter === undefined && !isWhole(part) ? (
        <Chapters t={t} at={at} part={part} onAt={onAt} />
      ) : (
        <Chapter key={page} t={t} shelf={shelf} at={at} part={part} onAt={onAt} onVerse={onVerse} onOpenDoc={onOpenDoc} />
      )}
      {indexing ? (
        <p className="muted small verses-reindex">{t.versesIndexing}</p>
      ) : (
        !!indexN &&
        (stale || !at) && (
          <p className="muted small verses-reindex">
            {stale ? t.versesStale : t.versesIndexed(indexN.toLocaleString(lang))}{" "}
            <button className="link-btn small" onClick={build}>
              {stale ? t.versesUpdate : t.versesReindex}
            </button>
          </p>
        )
      )}
    </div>
  );
}

const FindButton = ({ t, onFind }: { t: T; onFind: () => void }) => (
  <button className="btn ghost" onClick={onFind}>
    <Search size={15} /> {t.versesFind}
  </button>
);

/** the first page: the works, and what opens each one */
function Landing({ t, shelf, loose, onAt, onOpenDoc }: { t: T; shelf: Shelf; loose: DocListItem[]; onAt: (at: ShelfAt) => void; onOpenDoc: (docId: number) => void }) {
  const small = shelf.works.filter((w) => w.parts.length === 1 && isWhole(w.parts[0]));
  return (
    <div className="verses-help">
      {shelf.works
        .filter((w) => !small.includes(w))
        .map((w) => (
          <div key={w.id} className="verse-work">
            <strong>
              {w.name}
              <em>{t.versesN(w.verses)}</em>
            </strong>
            <span>
              {w.parts.length > 1
                ? w.parts.map((p) => (
                    <button key={p.part} className="pick" title={t.versesN(versesOf(p))} onClick={() => onAt({ work: w.id, part: p.part })}>
                      {p.label}
                    </button>
                  ))
                : w.parts[0].chapters.map((c) => (
                    <button key={c.n} className="pick" title={[c.title, t.versesN(c.verses.length)].filter(Boolean).join("\n")} onClick={() => onAt({ work: w.id, part: "", chapter: c.n })}>
                      {c.n}
                    </button>
                  ))}
            </span>
          </div>
        ))}
      <div className="verse-work">
        <strong>{t.versesOther}</strong>
        <span>
          {small.map((w) => (
            <button key={w.id} className="pick" title={t.versesN(w.verses)} onClick={() => onAt({ work: w.id, part: w.parts[0].part })}>
              {w.name}
            </button>
          ))}
          {loose.map((d) => (
            <button key={d.id} className="pick" onClick={() => onOpenDoc(d.id)}>
              {d.title}
            </button>
          ))}
        </span>
      </div>
    </div>
  );
}

/** «Versos › Śrīmad-Bhāgavatam 10 › 14»: each step goes back to it */
function Crumbs({ t, at, onAt }: { t: T; at: ShelfAt; onAt: (at?: ShelfAt) => void }) {
  const name = workOf(at.work).name + (at.part ? ` · ${at.work === "CC" ? `${at.part}-līlā` : at.part}` : "");
  return (
    <span className="verse-crumbs">
      <button onClick={() => onAt()}>{t.verses}</button>
      <ChevronRight size={15} />
      {at.chapter === undefined ? <span>{name}</span> : <button onClick={() => onAt({ work: at.work, part: at.part })}>{name}</button>}
      {at.chapter !== undefined && (
        <>
          <ChevronRight size={15} />
          <span>{at.chapter}</span>
        </>
      )}
    </span>
  );
}

function Chapters({ t, at, part, onAt }: { t: T; at: ShelfAt; part: ShelfPart; onAt: (at?: ShelfAt) => void }) {
  return (
    <>
      <PageHead t={t} icon={Quote} title={<Crumbs t={t} at={at} onAt={onAt} />} sub={`${t.versesChapters(part.chapters.length)} · ${t.versesN(versesOf(part))}`} />
      <div className="verse-chapters">
        {part.chapters.map((c) => (
          <button key={c.n} onClick={() => onAt({ work: at.work, part: at.part, chapter: c.n })}>
            <b>{c.n}</b>
            <span>{c.title || t.versesChapter(c.n)}</span>
            <em>{t.versesN(c.verses.length)}</em>
          </button>
        ))}
      </div>
    </>
  );
}

function Chapter({ t, shelf, at, part, onAt, onVerse, onOpenDoc }: { t: T; shelf: Shelf; at: ShelfAt; part: ShelfPart; onAt: (at?: ShelfAt) => void; onVerse: (p: VersePlaceOf) => void; onOpenDoc: (docId: number, ordinal?: number) => void }) {
  const chapters: ShelfChapter[] = useMemo(() => (at.chapter === undefined ? part.chapters : part.chapters.filter((c) => c.n === at.chapter)), [part, at.chapter]);
  const verses = useMemo(() => chapters.flatMap((c) => c.verses), [chapters]);
  const [cards, setCards] = useState<VerseHit[] | null>(null);
  useEffect(() => {
    let alive = true;
    verseCards(verses).then((v) => alive && setCards(v), () => alive && setCards([]));
    return () => void (alive = false);
  }, [verses]);
  // the verse asked for, in sight
  const list = useRef<HTMLDivElement>(null);
  const wanted = at.verse === undefined ? undefined : verses.find((v) => v.verse === at.verse);
  useEffect(() => {
    if (cards && at.verse !== undefined) list.current?.querySelector(".verse-card.on")?.scrollIntoView({ block: "center" });
  }, [cards, at.verse]);
  const before = shelf.step(at, -1);
  const after = shelf.step(at, 1);
  const steps = at.chapter !== undefined && (
    <>
      <button className="btn ghost" disabled={!before} onClick={() => before && onAt(before)} title={t.rd.prevChapter}>
        <ChevronLeft size={15} /> {before ? shortRef(before) : ""}
      </button>
      <button className="btn ghost" disabled={!after} onClick={() => after && onAt(after)} title={t.rd.nextChapter}>
        {after ? shortRef(after) : ""} <ChevronRight size={15} />
      </button>
    </>
  );
  const title = at.chapter === undefined ? "" : titleOf(at.work, at.part, at.chapter);
  return (
    <>
      <PageHead t={t} icon={Quote} title={<Crumbs t={t} at={at} onAt={onAt} />} sub={t.versesN(verses.length)} actions={steps || undefined} />
      {title && <h2 className="verse-chapter-title">{title}</h2>}
      <div className="verse-list" ref={list}>
        {!cards && <p className="muted">…</p>}
        {cards?.map((v) => (
          <VerseCard key={`${v.doc_id}:${v.ordinal}`} t={t} v={v} on={!!wanted && wanted.docId === v.doc_id && wanted.ordinal === v.ordinal} onVerse={onVerse} onOpenDoc={onOpenDoc} />
        ))}
      </div>
      {steps && cards && <div className="verse-steps">{steps}</div>}
    </>
  );
}
