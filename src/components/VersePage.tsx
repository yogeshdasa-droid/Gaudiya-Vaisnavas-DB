import { useEffect, useMemo, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Copy, Quote } from "lucide-react";
import { api, VerseComment, VerseHit, VerseSource } from "../api";
import { devanagari, isSanskrit, lacksSigns, withVisarga } from "../devanagari";
import { phraseTerm, Term } from "../fold";
import type { T } from "../i18n";
import { renderMarkdown } from "../markdown";
import { letterSize } from "../reading";
import { glosses } from "../synonyms";
import { chapterOf, pageRef, Shelf, VerseKey, VersePlaceOf } from "../verseRefs";
import { PageHead } from "./PageHead";
import { verseCards } from "./useVerses";
import { WordForWord } from "./VerseCard";

/** works that are all in Sanskrit (in the others it is seen by the words of each verse) */
const SANSKRIT = /^(SB|BG|Īśo|NOI|BRS|HBV|Śikṣāṣṭaka|Manaḥ-śikṣā|Padyāvalī|Vilāpa) /;
/** the works whose only whole edition here was badly scanned */
const SCANNED = /^Gaura-gaṇoddeśa-dīpikā /;
/** of a long purport, what is seen before «Read on» */
const PURPORT = 9000;

/** The page of a verse, as the Vedabase has it (Whisper, 25-12-2026: «algo así quiero»): its letters, the transliteration, the
 *  word for word, the translation and the purport; and then what the other books of the library say about it. */
export function VersePage({ t, lang, at, shelf, fontSize, crumbs, onVerse, onOpenDoc, onCopy }: {
  t: T;
  lang: string;
  at: VerseKey;
  shelf: Shelf | null;
  fontSize: number;
  /** the way to it: its work and its chapter */
  crumbs: (v: VerseHit | null) => React.ReactNode;
  onVerse: (v: VerseKey) => void;
  onOpenDoc: (docId: number, ordinal?: number, terms?: Term[]) => void;
  onCopy: (text: string) => void;
}) {
  // (undefined: being read; null: it is not there)
  const [v, setV] = useState<VerseHit | null | undefined>(undefined);
  const key = JSON.stringify(at);
  useEffect(() => {
    let alive = true;
    const read = "id" in at ? api.verseOne(at.id, at.of) : verseCards([at]).then((l) => l[0] ?? null);
    read.then((x) => alive && setV(x), () => alive && setV(null));
    return () => void (alive = false);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  // the verse before and the one after
  const place: VersePlaceOf | null = v && v.doc_id !== null && v.ordinal !== null ? { docId: v.doc_id, ordinal: v.ordinal } : null;
  const [steps, setSteps] = useState<[VerseKey | null, VerseKey | null]>([null, null]);
  useEffect(() => {
    let alive = true;
    const of = v?.called ? chapterOf(v.called).work : (v?.work ?? undefined);
    if (place && !of) setSteps([shelf?.next(place, -1) ?? null, shelf?.next(place, 1) ?? null]);
    else if (v) api.verseSteps(v.id, of).then(([a, b]) => alive && setSteps([a && { id: a.id, of }, b && { id: b.id, of }]), () => {});
    return () => void (alive = false);
  }, [v, shelf]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (i: 0 | 1) => {
    const to = steps[i];
    if (to) onVerse("id" in to ? to : { docId: to.docId, ordinal: to.ordinal });
  };
  const stepBtns = (
    <>
      <button className="btn ghost" disabled={!steps[0]} title={t.vp.prev} onClick={() => go(0)}>
        <ChevronLeft size={15} />
      </button>
      <button className="btn ghost" disabled={!steps[1]} title={t.vp.next} onClick={() => go(1)}>
        <ChevronRight size={15} />
      </button>
    </>
  );
  // the arrows of the keyboard, as in the reader
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const el = document.activeElement as HTMLElement | null;
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || (el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)) || document.querySelector(".modal-backdrop, .ctx-menu")) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") (e.preventDefault(), go(e.key === "ArrowLeft" ? 0 : 1));
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  });

  return (
    <>
      <PageHead
        t={t}
        icon={Quote}
        title={crumbs(v ?? null)}
        actions={
          <>
            {v && (
              <button className="btn ghost" title={t.vp.copy} onClick={() => onCopy([v.best, v.translation && plain(v.translation), (v.called ?? v.reference) && `(${pageRef((v.called ?? v.reference)!)})`].filter(Boolean).join("\n\n"))}>
                <Copy size={15} />
              </button>
            )}
            {stepBtns}
          </>
        }
      />
      {v === null && <p className="muted">{t.vp.gone}</p>}
      {v && <Sheet key={key} t={t} lang={lang} v={v} fontSize={fontSize} onVerse={onVerse} onOpenDoc={onOpenDoc} />}
      {v && (steps[0] || steps[1]) && <div className="verse-steps">{stepBtns}</div>}
    </>
  );
}

const plain = (md: string) => md.replace(/[*_]+/g, "").replace(/\s+/g, " ").trim();

function Sheet({ t, lang, v, fontSize, onVerse, onOpenDoc }: { t: T; lang: string; v: VerseHit; fontSize: number; onVerse: (v: VerseKey) => void; onOpenDoc: (docId: number, ordinal?: number, terms?: Term[]) => void }) {
  // the book, opened at the verse itself
  const open = (s: { doc_id: number; ordinal: number }) => onOpenDoc(s.doc_id, s.ordinal, [phraseTerm(v.best, 4)]);
  // (as the work that is being read calls it)
  const name = v.called ?? v.reference;
  const poor = useMemo(() => lacksSigns(v.best, SCANNED.test(name ?? "")), [v, name]);
  const own = useMemo(() => {
    if (poor || (!SANSKRIT.test(name ?? "") && !isSanskrit(v.best))) return null;
    const n = /(\d+(?:-\d+)?)$/.exec(name ?? "")?.[1];
    return devanagari(withVisarga(v.best), n);
  }, [v, name, poor]);
  const also = [...(v.called && v.reference && v.doc_id !== null && v.ordinal !== null ? [{ reference: v.reference, doc_id: v.doc_id, ordinal: v.ordinal }] : []), ...v.also];
  const cited = v.cited.filter((c) => c !== v.called);
  const words = useMemo(() => glosses(v.synonyms ?? "", v.best), [v]);
  // the translations: the one of the language of the app first, whatever book it is from
  const [first, ...rest] = useMemo(() => {
    const all: { lang: string; text: string; from: VerseSource | null; of: string | null }[] = v.notes.map((n) => ({ ...n, of: null }));
    if (v.translation) all.unshift({ lang: v.translation_from ? "" : "en", text: v.translation, from: v.translation_from, of: v.translation_of });
    const mine = all.findIndex((n) => n.lang === lang);
    if (lang === "es" && mine > 0) all.unshift(...all.splice(mine, 1));
    return all;
  }, [v, lang]);
  const [purport, ...others] = v.comments[0]?.own ? v.comments : [null, ...v.comments];
  const from = (s: VerseSource | null) =>
    s && (
      <button className="link-btn small vp-from" title={t.vp.inBook} onClick={() => open(s)}>
        <BookOpen size={13} /> {s.title}
      </button>
    );
  return (
    <article className="verse-sheet" style={{ fontSize: letterSize(fontSize) }}>
      <h1>{name ? pageRef(name) : t.vp.noRef}</h1>
      {own && (
        <div className="vp-deva" lang="sa" title={t.vp.note}>
          {own.map((l, i) => (
            <span key={i}>{l}</span>
          ))}
        </div>
      )}
      <div className="vp-verse">
        {v.best.split("\n").map((l, i) => (
          <span key={i}>{l}</span>
        ))}
      </div>
      {poor && <p className="muted small vp-poor">{t.vp.poor}</p>}
      {words.length > 0 && (
        <section>
          <h2>{t.vp.words}</h2>
          <WordForWord className="vp-words" words={words} />
          {from(v.synonyms_from)}
        </section>
      )}
      <section>
        <h2>{t.vp.translation}</h2>
        {first ? (
          <>
            <div className="vp-tr" dangerouslySetInnerHTML={{ __html: renderMarkdown(first.text) }} />
            {first.of && <p className="muted small">{t.versesTrOf(first.of)}</p>}
            {v.group && first.text === v.translation && <p className="muted small">{t.versesGroup(pageRef(v.group))}</p>}
            {from(first.from)}
          </>
        ) : (
          <p className="muted">{t.vp.none}</p>
        )}
        {rest.length > 0 && (
          <details className="vp-more">
            <summary>{t.vp.others(rest.length)}</summary>
            {rest.map((n, i) => (
              <blockquote key={i}>
                <div dangerouslySetInnerHTML={{ __html: renderMarkdown(n.text) }} />
                {from(n.from)}
              </blockquote>
            ))}
          </details>
        )}
      </section>
      {purport && (
        <section>
          <h2>{t.vp.purport}</h2>
          <Words t={t} c={purport} most={PURPORT} />
          {from(purport.from)}
        </section>
      )}
      {others.length > 0 && (
        <section>
          <h2>{t.vp.comment}</h2>
          {others.map((c, i) => c && <Comment key={i} t={t} c={c} onOpen={() => open(c.from)} />)}
        </section>
      )}
      {(also.length > 0 || cited.length > 0 || v.places.length > 0) && (
        <footer>
          {also.length > 0 && (
            <p>
              <span className="muted">{t.versesAlso}</span>
              {also.map((a) => (
                <button key={a.reference} className="link-btn small" onClick={() => onVerse({ docId: a.doc_id, ordinal: a.ordinal })}>
                  {pageRef(a.reference)}
                </button>
              ))}
            </p>
          )}
          {cited.length > 0 && (
            <p>
              <span className="muted">{t.vp.cited}</span>
              <span>{cited.map(pageRef).join(" · ")}</span>
            </p>
          )}
          {v.places.length > 0 && (
            <details className="verse-where" open={v.docs <= 4}>
              <summary className="small muted">{t.versesIn(v.docs)}</summary>
              {v.places.map((p) => (
                <button key={`${p.doc_id}:${p.ordinal}`} className="link-btn small" title={t.vp.inBook} onClick={() => open(p)}>
                  <BookOpen size={13} /> {p.title}
                  {p.heading && p.heading !== p.title ? " › " + p.heading : ""}
                </button>
              ))}
            </details>
          )}
        </footer>
      )}
    </article>
  );
}

/** What a book says, in its words: the beginning, and the rest when it is asked for */
function Words({ t, c, most }: { t: T; c: VerseComment; most: number }) {
  const [text, setText] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  useEffect(() => {
    let alive = true;
    api.verseComment(c).then((s) => alive && setText(s), () => alive && setText(""));
    return () => void (alive = false);
  }, [c]);
  const html = useMemo(() => {
    if (!text) return "";
    const end = text.length > most * 1.2 && !all ? text.indexOf("\n\n", most) : -1;
    return renderMarkdown(end > 0 ? text.slice(0, end) : text);
  }, [text, all, most]);
  if (text === null) return <p className="muted">…</p>;
  return (
    <>
      <div className="vp-text" dangerouslySetInnerHTML={{ __html: html }} />
      {!all && text.length > most * 1.2 && (
        <button className="link-btn vp-on" onClick={() => setAll(true)}>
          {t.vp.goOn}
        </button>
      )}
    </>
  );
}

function Comment({ t, c, onOpen }: { t: T; c: VerseComment; onOpen: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="vp-more" onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary>{c.from.title}</summary>
      {open && (
        <blockquote>
          <Words t={t} c={c} most={4000} />
          <button className="link-btn small vp-from" onClick={onOpen}>
            <BookOpen size={13} /> {t.vp.inBook}
          </button>
        </blockquote>
      )}
    </details>
  );
}
