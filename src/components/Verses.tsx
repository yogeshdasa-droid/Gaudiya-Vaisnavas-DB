import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Quote, Search } from "lucide-react";
import type { Term } from "../fold";
import { PageHead } from "./PageHead";
import { VerseList } from "./VerseList";
import { SetRow, useVerseSets, VerseSets } from "./VerseSets";
import { VersePage } from "./VersePage";
import { buildIndex, inTheirs, useShelf, VERSES_DIR, verseCards } from "./useVerses";
import { api, DocListItem, VerseHit, VerseSet, VerseWork } from "../api";
import { T } from "../i18n";
import { byName, chapterName, chapterOf, indexName, isPlay, PRAYER_BOOKS, prayerName, Shelf, ShelfAt, ShelfChapter, ShelfPart, shortRef, titleOf, VerseKey, VersesAt, workName, workOf } from "../verseRefs";

/** the chapter of the verses that are said to be of a work, and not where in it */
const NO_NUMBER = "–";
/** a part with so few verses (what the library has of the Bhakti-rasāmṛta-sindhu) is read whole, not chapter by chapter */
const FEW = 40;
const versesOf = (p: ShelfPart) => p.chapters.reduce((n, c) => n + c.verses.length, 0);
const isWhole = (p: ShelfPart) => p.chapters.length === 1 || versesOf(p) <= FEW;

/** «Versos» (Whisper, 21-11-2026; by works and chapters since 25-12-2026): the books of verses (collection «Versos», one
 *  section for each verse, loaded by scripts/datos/versos/cargar.mjs), from the work to the canto, the chapter and its verses,
 *  and each verse on its page; and the works whose verses are in the other books of the library, taken from them by the index
 *  of verses (verse_index.rs). To look for one, the search box on top: a reference or some words of it. */
export function Verses({ t, lang, docs, at, fontSize, onAt, onOpenDoc, onFind, onCopy }: {
  t: T;
  lang: string;
  docs: DocListItem[];
  /** the work, canto, chapter or verse being read (the back arrow goes from one to the other) */
  at?: VersesAt;
  fontSize: number;
  onAt: (at?: VersesAt) => void;
  onOpenDoc: (docId: number, ordinal?: number, terms?: Term[]) => void;
  /** to the search box on top */
  onFind: () => void;
  onCopy: (text: string) => void;
}) {
  const shelf = useShelf(docs);
  const [indexing, setIndexing] = useState(false);
  const [indexN, setIndexN] = useState<number | null>(null);
  // the library changed after the index was built (a text was added or edited)
  const [stale, setStale] = useState(false);
  const build = async (none = false) => {
    setIndexing(true);
    try {
      setIndexN(await buildIndex(none));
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
        if (st.verses === 0 || (st.stale && st.age_hours >= 24)) build(st.verses === 0);
        else setStale(st.stale);
      })
      .catch(() => setIndexN(0));
  }, []);
  const onVerse = (one: VerseKey) => onAt({ one });
  const box = useRef<HTMLDivElement>(null);
  const page = !at ? "" : "one" in at ? JSON.stringify(at.one) : "of" in at ? `${at.of}|${at.chapter ?? ""}` : "set" in at ? JSON.stringify(at) : `${at.work}|${at.part}|${at.chapter ?? ""}`;
  useEffect(() => {
    // (in braces: what a scroll gives back is not for React, which would take it for something to call on leaving)
    box.current?.scrollTo({ top: 0 });
  }, [page]);

  const books = docs.filter((d) => d.dir.split("/")[0] === VERSES_DIR);
  const sets = useVerseSets(docs);
  const here = at && "work" in at ? at : undefined;
  const part = here && shelf?.part(here.work, here.part);
  /** the way to a verse: by its chapter in the books of verses, or by its work */
  const wayTo = (v: VerseHit | null) => {
    if (!v) return t.verses;
    const on = !v.called && !v.work && v.doc_id !== null && v.ordinal !== null ? shelf?.at({ docId: v.doc_id, ordinal: v.ordinal }) : undefined;
    if (on) return <Crumbs t={t} at={on} verse={v.reference ?? ""} onAt={onAt} />;
    const { work, chapter } = chapterOf(v.called ?? v.reference ?? "");
    return <OtherCrumbs t={t} of={v.called ? work : (v.work ?? work)} chapter={chapter} link onAt={onAt} />;
  };
  return (
    <div className="verses-page" ref={box}>
      {!books.length ? (
        <>
          <PageHead t={t} icon={Quote} title={t.verses} />
          <p className="muted">{t.versesNone}</p>
        </>
      ) : at && "one" in at ? (
        <VersePage t={t} lang={lang} docs={docs} at={at.one} word={at.word} shelf={shelf} fontSize={fontSize} crumbs={wayTo} onAt={onAt} onVerse={onVerse} onOpenDoc={onOpenDoc} onCopy={onCopy} />
      ) : at && "of" in at ? (
        <OtherWork key={page} t={t} lang={lang} at={at} fontSize={fontSize} onAt={onAt} onVerse={onVerse} />
      ) : at && "set" in at ? (
        sets && <VerseSets t={t} sets={sets} at={at} fontSize={fontSize} onAt={onAt} onVerse={onVerse} onOpenDoc={onOpenDoc} />
      ) : !shelf || !here || !part ? (
        <>
          <PageHead t={t} icon={Quote} title={t.verses} sub={shelf ? t.versesCount((indexN || shelf.total).toLocaleString(lang)) : undefined} help={[t.versesHelp, t.versesHelp2]} actions={<FindButton t={t} onFind={onFind} />} />
          {shelf && <Landing t={t} shelf={shelf} sets={sets ?? []} loose={books.filter((b) => shelf.loose.has(b.id))} ready={indexN ?? 0} onAt={onAt} onOpenDoc={onOpenDoc} />}
        </>
      ) : here.chapter === undefined && !isWhole(part) ? (
        <Chapters t={t} at={here} part={part} onAt={onAt} />
      ) : (
        <Chapter key={page} t={t} lang={lang} shelf={shelf} at={here} part={part} fontSize={fontSize} onAt={onAt} onVerse={onVerse} />
      )}
      {indexing ? (
        <p className="muted small verses-reindex">{t.versesIndexing}</p>
      ) : (
        !!indexN &&
        (stale || !at) && (
          <p className="muted small verses-reindex">
            {stale ? t.versesStale : t.versesIndexed(indexN.toLocaleString(lang))}{" "}
            <button className="link-btn small" onClick={() => build()}>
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
function Landing({ t, shelf, sets, loose, ready, onAt, onOpenDoc }: { t: T; shelf: Shelf; /** the books made of verses */ sets: VerseSet[]; loose: DocListItem[]; /** how many verses the index has (another number, and its works are read again) */ ready: number; onAt: (at: VersesAt) => void; onOpenDoc: (docId: number) => void }) {
  const [others, setOthers] = useState<VerseWork[]>([]);
  useEffect(() => {
    let alive = true;
    api.verseWorks().then((w) => alive && setOthers(w), () => {});
    return () => void (alive = false);
  }, [ready]);
  // the Caitanya-bhāgavata, that is whole, by its three parts; the Bhakti-rasāmṛta-sindhu, by its chapters; the rest, one after another
  const cb = ["CB Ādi", "CB Madhya", "CB Antya"].flatMap((w) => others.find((o) => o.work === w) ?? []);
  // (the works that «Versos» has only some verses of are there with those of the other books)
  const brs = others.find((o) => o.work === "BRS" && o.chapters.length > 1);
  // the books of prayers, each one with its prayers
  const prayers = PRAYER_BOOKS.map((b) => ({ ...b, has: b.works.flatMap((w) => others.find((o) => o.work === w) ?? []) })).filter((b) => b.has.length > 2);
  const quoted = others.filter((o) => !o.work.startsWith("CB ") && o !== brs && !prayers.some((b) => b.has.includes(o)));
  const onShelf = shelf.works.filter((w) => !others.some((o) => o.work === indexName(w.name)));
  const small = onShelf.filter((w) => w.parts.length === 1 && isWhole(w.parts[0]));
  // the song books: the first one by its parts, and the others in one list (there are two dozen)
  const songs = sets.filter((s) => s.songs);
  // all the others in one list, by the alphabet (26-12-2026, Whisper; before, those with more verses first)
  const rest: { key: string | number; name: string; verses?: number; open: () => void }[] = [
    ...small.map((w) => ({ key: w.id, name: w.name, verses: w.verses, open: () => onAt({ work: w.id, part: w.parts[0].part }) })),
    ...quoted.map((w) => ({ key: w.work, name: workName(w.work), verses: w.verses, open: () => onAt({ of: w.work }) })),
    ...loose.map((d) => ({ key: d.id, name: d.title, open: () => onOpenDoc(d.id) })),
  ].sort((a, b) => byName(a.name, b.name));
  return (
    <div className="verses-help">
      {onShelf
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
      {cb.length > 0 && (
        <div className="verse-work">
          <strong>
            {workName("CB")}
            <em>{t.versesN(cb.reduce((n, w) => n + w.verses, 0))}</em>
          </strong>
          <span>
            {cb.map((w) => (
              <button key={w.work} className="pick" title={t.versesN(w.verses)} onClick={() => onAt({ of: w.work })}>
                {workName(w.work).split(" · ")[1]}
              </button>
            ))}
          </span>
        </div>
      )}
      {brs && (
        <div className="verse-work">
          <strong>
            {workName(brs.work)}
            <em>{t.versesN(brs.verses)}</em>
          </strong>
          <span>
            {brs.chapters
              .filter(([c]) => c)
              .map(([c, n]) => (
                <button key={c} className="pick" title={`${chapterName(brs.work, c, t.versesChapter)}\n${t.versesN(n)}`} onClick={() => onAt({ of: brs.work, chapter: c })}>
                  {c}
                </button>
              ))}
          </span>
        </div>
      )}
      {[...sets.filter((s) => !s.songs), ...songs.slice(0, 1)].map((s) => (
        <SetRow key={s.doc} t={t} set={s} onAt={onAt} />
      ))}
      {songs.length > 1 && (
        <div className="verse-work">
          <strong>
            {t.song.books}
            <em>{t.versesStanzas(songs.slice(1).reduce((n, s) => n + s.verses, 0))}</em>
          </strong>
          <span>
            {songs.slice(1).map((s) => {
              const n = s.parts.reduce((k, p) => k + p.sections.length, 0);
              return (
                <button key={s.doc} className="pick" title={`${t.versesSongs(n)} · ${t.versesStanzas(s.verses)}`} onClick={() => onAt({ set: s.doc })}>
                  {s.title} <small>{n}</small>
                </button>
              );
            })}
          </span>
        </div>
      )}
      {prayers.map((b) => (
        <div key={b.name} className="verse-work">
          <strong>
            {b.name}
            <em>{t.versesN(b.has.reduce((n, w) => n + w.verses, 0))}</em>
          </strong>
          <span>
            {b.has.map((w) => (
              <button key={w.work} className="pick" title={t.versesN(w.verses)} onClick={() => onAt({ of: w.work })}>
                {prayerName(b.name, w.work)} <small>{w.verses}</small>
              </button>
            ))}
          </span>
        </div>
      ))}
      <div className="verse-work">
        <strong>
          {t.versesOther}
          {quoted.length > 0 && <em>{t.versesQuotedSub}</em>}
        </strong>
        <span>
          {rest.map((w) => (
            <button key={w.key} className="pick" title={w.verses ? t.versesN(w.verses) : undefined} onClick={w.open}>
              {w.name} {!!w.verses && <small>{w.verses}</small>}
            </button>
          ))}
        </span>
      </div>
    </div>
  );
}

/** «Versos › Śrī Caitanya-bhāgavata · Madhya-khaṇḍa › 28» */
function OtherCrumbs({ t, of, chapter, link, onAt }: { t: T; of: string; chapter?: string; /** it is not the page one is on: also the last step goes somewhere */ link?: boolean; onAt: (at?: VersesAt) => void }) {
  return (
    <span className="verse-crumbs">
      <button onClick={() => onAt()}>{t.verses}</button>
      {of && (
        <>
          <ChevronRight size={15} />
          {chapter || link ? <button onClick={() => onAt({ of })}>{workName(of)}</button> : <span>{workName(of)}</span>}
        </>
      )}
      {chapter && (
        <>
          <ChevronRight size={15} />
          {link ? <button onClick={() => onAt({ of, chapter })}>{chapterName(of, chapter, String)}</button> : <span>{chapterName(of, chapter, String)}</span>}
        </>
      )}
    </span>
  );
}

/** a work known by the books that quote it, or by itself: its chapters if it has many, and its verses */
function OtherWork({ t, lang, at, fontSize, onAt, onVerse }: { t: T; lang: string; at: { of: string; chapter?: string }; fontSize: number; onAt: (at?: VersesAt) => void; onVerse: (v: VerseKey) => void }) {
  const [work, setWork] = useState<VerseWork | null>(null);
  const [cards, setCards] = useState<VerseHit[] | null>(null);
  useEffect(() => {
    let alive = true;
    api.verseWorks().then(
      (all) => {
        if (!alive) return;
        const w = all.find((x) => x.work === at.of) ?? { work: at.of, verses: 0, chapters: [] };
        setWork(w);
        if (w.chapters.length && !at.chapter) return;
        return api.workVerses(at.of, !w.chapters.length ? undefined : at.chapter === NO_NUMBER ? "" : at.chapter).then((v) => alive && setCards(v));
      },
      () => alive && setCards([]),
    );
    return () => void (alive = false);
  }, [at.of, at.chapter]);
  // (the verses that no book gives a number to go last)
  const chapters = [...(work?.chapters.filter((c) => c[0]) ?? []), ...(work?.chapters.filter((c) => !c[0]).map(([, n]): [string, number] => [NO_NUMBER, n]) ?? [])];
  const byChapter = chapters.length > 0 && !at.chapter;
  const i = chapters.findIndex((c) => c[0] === at.chapter);
  const steps = i >= 0 && (
    <>
      <button className="btn ghost" disabled={i === 0} onClick={() => onAt({ of: at.of, chapter: chapters[i - 1][0] })} title={t.rd.prevChapter}>
        <ChevronLeft size={15} /> {chapters[i - 1]?.[0]}
      </button>
      <button className="btn ghost" disabled={i === chapters.length - 1} onClick={() => onAt({ of: at.of, chapter: chapters[i + 1][0] })} title={t.rd.nextChapter}>
        {chapters[i + 1]?.[0]} <ChevronRight size={15} />
      </button>
    </>
  );
  const n = byChapter ? (work?.verses ?? 0) : (cards?.length ?? 0);
  const nameOf = (c: string) => (c === NO_NUMBER ? t.versesNoNumber : chapterName(at.of, c, isPlay(at.of) ? t.versesAct : t.versesChapter));
  return (
    <>
      <div className={steps ? "verse-head" : undefined}>
        <PageHead t={t} icon={Quote} title={<OtherCrumbs t={t} of={at.of} chapter={at.chapter} onAt={onAt} />} sub={n ? [byChapter && t.versesChapters(chapters.filter((c) => c[0] !== NO_NUMBER).length), t.versesN(n)].filter(Boolean).join(" · ") : undefined} actions={steps || undefined} />
      </div>
      {byChapter ? (
        <div className="verse-chapters">
          {chapters.map(([c, many]) => (
            <button key={c} onClick={() => onAt({ of: at.of, chapter: c })}>
              <b>{c}</b>
              <span>{nameOf(c)}</span>
              <em>{t.versesN(many)}</em>
            </button>
          ))}
        </div>
      ) : (
        <>
          {!cards && <p className="muted">…</p>}
          {cards && (
            <VerseList
              t={t}
              of={at.chapter ? `${workName(at.of)}${at.chapter === NO_NUMBER ? "" : ` ${at.chapter}`}` : undefined}
              title={at.chapter ? nameOf(at.chapter) : workName(at.of)}
              verses={cards.map((v) => inTheirs(v, lang))}
              fontSize={fontSize}
              onVerse={onVerse}
            />
          )}
        </>
      )}
      {steps && cards && <div className="verse-steps">{steps}</div>}
    </>
  );
}

/** «Versos › Śrīmad-Bhāgavatam 10 › 14»: each step goes back to it */
function Crumbs({ t, at, verse, onAt }: { t: T; at: ShelfAt; /** the page of one of its verses */ verse?: string; onAt: (at?: ShelfAt) => void }) {
  const name = workOf(at.work).name + (at.part ? ` · ${at.work === "CC" ? `${at.part}-līlā` : at.part}` : "");
  return (
    <span className="verse-crumbs">
      <button onClick={() => onAt()}>{t.verses}</button>
      <ChevronRight size={15} />
      {at.chapter === undefined && !verse ? <span>{name}</span> : <button onClick={() => onAt({ work: at.work, part: at.part })}>{name}</button>}
      {at.chapter !== undefined && (
        <>
          <ChevronRight size={15} />
          {verse ? <button onClick={() => onAt({ ...at, verse: at.verse })}>{at.chapter}</button> : <span>{at.chapter}</span>}
        </>
      )}
      {verse && (
        <>
          <ChevronRight size={15} />
          <span>{/\d+(?:-\d+)?$/.exec(verse)?.[0]}</span>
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

function Chapter({ t, lang, shelf, at, part, fontSize, onAt, onVerse }: { t: T; lang: string; shelf: Shelf; at: ShelfAt; part: ShelfPart; fontSize: number; onAt: (at?: ShelfAt) => void; onVerse: (v: VerseKey) => void }) {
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
    if (cards && at.verse !== undefined) list.current?.querySelector(".vl-verse.on")?.scrollIntoView({ block: "center" });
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
      <div className={steps ? "verse-head" : undefined}>
        <PageHead t={t} icon={Quote} title={<Crumbs t={t} at={at} onAt={onAt} />} sub={t.versesN(verses.length)} actions={steps || undefined} />
      </div>
      {!cards && <p className="muted">…</p>}
      {cards && (
        <div ref={list}>
          <VerseList
            t={t}
            of={at.chapter === undefined ? undefined : shortRef(at).replace(workOf(at.work).short, workOf(at.work).name)}
            title={at.chapter === undefined ? workOf(at.work).name : title || t.versesChapter(at.chapter)}
            verses={cards.map((v) => inTheirs(v, lang))}
            on={(v) => !!wanted && wanted.docId === v.doc_id && wanted.ordinal === v.ordinal}
            fontSize={fontSize}
            onVerse={onVerse}
          />
        </div>
      )}
      {steps && cards && <div className="verse-steps">{steps}</div>}
    </>
  );
}
