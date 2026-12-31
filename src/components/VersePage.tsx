import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Copy, Pencil, Quote } from "lucide-react";
import { api, DocListItem, VerseComment, VerseHit, VerseSource } from "../api";
import { devanagari, isSanskrit, lacksSigns, withVisarga } from "../devanagari";
import { wordIn } from "../dictionary";
import { phraseTerm, Term } from "../fold";
import type { T } from "../i18n";
import { renderMarkdown } from "../markdown";
import { letterSize } from "../reading";
import { glosses } from "../synonyms";
import { rangeOf } from "../textpos";
import { chapterOf, keyOf, pageRef, refFrom, refNumbers, Shelf, VerseKey, VersePlaceOf, VersesAt } from "../verseRefs";
import { PageHead } from "./PageHead";
import { ask } from "./ui";
import { findRef, verseCards, verseWritten } from "./useVerses";
import { WordForWord } from "./VerseCard";

/** works that are all in Sanskrit (in the others it is seen by the words of each verse) */
const SANSKRIT = /^(SB|BG|Īśo|NOI|BRS|HBV|Śikṣāṣṭaka|Manaḥ-śikṣā|Padyāvalī|Vilāpa) /;
/** the works whose only whole edition here was badly scanned */
const SCANNED = /^Gaura-gaṇoddeśa-dīpikā /;
/** of a long purport, what is seen before «Read on» */
const PURPORT = 9000;

/** The page of a verse, as the Vedabase has it (Whisper, 25-12-2026: «algo así quiero»): its letters, the transliteration, the
 *  word for word, the translation and the purport; and then what the other books of the library say about it. */
export function VersePage({ t, lang, docs, at, word, shelf, fontSize, crumbs, onAt, onVerse, onOpenDoc, onCopy }: {
  t: T;
  lang: string;
  docs: DocListItem[];
  at: VerseKey;
  /** the word of the dictionary that it was opened for */
  word?: string;
  shelf: Shelf | null;
  fontSize: number;
  /** the way to it: its work and its chapter */
  crumbs: (v: VerseHit | null) => React.ReactNode;
  onAt: (at?: VersesAt) => void;
  onVerse: (v: VerseKey) => void;
  onOpenDoc: (docId: number, ordinal?: number, terms?: Term[]) => void;
  onCopy: (text: string) => void;
}) {
  // (undefined: being read; null: it is not there)
  const [v, setV] = useState<VerseHit | null | undefined>(undefined);
  const key = JSON.stringify(at);
  const read = () => ("id" in at ? api.verseOne(at.id, at.of) : verseCards([at]).then((l) => l[0] ?? null));
  useEffect(() => {
    let alive = true;
    read().then((x) => alive && setV(x), () => alive && setV(null));
    return () => void (alive = false);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  // the verse before and the one after
  const place: VersePlaceOf | null = v && v.doc_id !== null && v.ordinal !== null ? { docId: v.doc_id, ordinal: v.ordinal } : null;
  const [steps, setSteps] = useState<(Step | null)[]>([null, null]);
  useEffect(() => {
    let alive = true;
    const of = v?.called ? chapterOf(v.called).work : (v?.work ?? undefined);
    if (place && !of)
      setSteps(
        ([-1, 1] as const).map((by) => {
          const to = shelf?.next(place, by);
          return to ? { to: { docId: to.docId, ordinal: to.ordinal }, name: shelf!.numbers(to) } : null;
        }),
      );
    else if (v) api.verseSteps(v.id, of).then((l) => alive && setSteps(l.map((s) => s && { to: { id: s.id, of }, name: refNumbers(s.reference) })), () => {});
    return () => void (alive = false);
  }, [v, shelf]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (i: 0 | 1) => steps[i] && onVerse(steps[i].to);
  const before = (
    <button className="btn ghost verse-step" disabled={!steps[0]} title={t.vp.prev} onClick={() => go(0)}>
      <ChevronLeft size={16} /> {steps[0]?.name}
    </button>
  );
  const after = (
    <button className="btn ghost verse-step" disabled={!steps[1]} title={t.vp.next} onClick={() => go(1)}>
      {steps[1]?.name} <ChevronRight size={16} />
    </button>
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
      {/* over the sheet, as wide as it and always in sight (26-12-2026, Whisper: «tengo que tirar abajo para poder ver las flechas») */}
      <div className="verse-head">
        <PageHead
          t={t}
          icon={Quote}
          title={crumbs(v ?? null)}
          actions={
            <>
              {v && (
                <button className="btn ghost" title={t.vp.copy} onClick={() => onCopy([v.best, v.own?.text ?? (v.translation && plain(v.translation)), (v.called ?? v.reference) && `(${pageRef((v.called ?? v.reference)!)})`].filter(Boolean).join("\n\n"))}>
                  <Copy size={15} />
                </button>
              )}
              {before}
              <GoTo key={key} t={t} now={v?.called ?? v?.reference ?? ""} docs={docs} onAt={onAt} onVerse={onVerse} />
              {after}
            </>
          }
        />
      </div>
      {v === null && <p className="muted">{t.vp.gone}</p>}
      {v && <Sheet key={key} t={t} lang={lang} v={v} word={word} fontSize={fontSize} onVerse={onVerse} onOpenDoc={onOpenDoc} onSaved={() => read().then(setV)} />}
      {v && (steps[0] || steps[1]) && (
        <div className="verse-steps">
          {before}
          {after}
        </div>
      )}
    </>
  );
}

/** the verse before or after: where it is, and its numbers */
interface Step {
  to: VerseKey;
  name: string;
}

/** Between the arrows, the number of the verse: another one is typed over it, and Enter goes there */
function GoTo({ t, now, docs, onAt, onVerse }: { t: T; /** the reference of the verse that is being read */ now: string; docs: DocListItem[]; onAt: (at?: VersesAt) => void; onVerse: (v: VerseKey) => void }) {
  const [text, setText] = useState<string | null>(null);
  // what was asked for, and no book has
  const [none, setNone] = useState<string | null>(null);
  const go = async () => {
    const q = refFrom(text ?? "", now);
    if (!text?.trim() || q === now) return setText(null);
    const found = await findRef(q, docs).catch(() => null);
    const verse = found?.list[0] && keyOf(found.list[0]);
    if (verse) return onVerse(verse);
    // (a chapter typed with its name: «sb 5.3»)
    if (found?.page && /[^\d\s.,:–—-]/.test(text)) return onAt(found.page);
    setNone(q);
  };
  return (
    <form className="verse-goto" onSubmit={(e) => (e.preventDefault(), void go())}>
      <input
        type="text"
        spellCheck={false}
        autoComplete="off"
        className={none ? "none" : undefined}
        aria-label={t.vp.goTo}
        title={t.vp.goToHint}
        placeholder={t.vp.goTo}
        value={text ?? refNumbers(now)}
        onFocus={(e) => e.target.select()}
        onChange={(e) => (setText(e.target.value), setNone(null))}
        onBlur={() => (setText(null), setNone(null))}
        onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), e.currentTarget.blur())}
      />
      {none && <span role="alert">{t.vp.notThere(pageRef(none))}</span>}
    </form>
  );
}

const plain = (md: string) => md.replace(/[*_]+/g, "").replace(/\s+/g, " ").trim();

/** the word that was looked up, marked in the verse and in its word for word (CSS Custom Highlight) */
const WORD = "looked-up";
function useWordMark(word: string | undefined, v: VerseHit) {
  const sheet = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (!word || !sheet.current || !CSS.highlights) return;
    const lines = [...sheet.current.querySelectorAll(".vp-verse > span, .vp-words em")];
    const all = lines.flatMap((el) => wordIn(el.textContent ?? "", word).map(([a, b]) => rangeOf(el, a, b)).filter((r) => r !== null));
    if (all.length) CSS.highlights.set(WORD, new Highlight(...all));
    return () => void CSS.highlights.delete(WORD);
  }, [word, v]);
  return sheet;
}

function Sheet({ t, lang, v, word, fontSize, onVerse, onOpenDoc, onSaved }: { t: T; lang: string; v: VerseHit; word?: string; fontSize: number; onVerse: (v: VerseKey) => void; onOpenDoc: (docId: number, ordinal?: number, terms?: Term[]) => void; /** the translation of the user was written, changed or taken away */ onSaved: () => Promise<void> }) {
  const sheet = useWordMark(word, v);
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
  // (with one of the user's, those of the books come after it)
  const fromBooks = v.own && first ? [first, ...rest] : rest;
  const [purport, ...others] = v.comments[0]?.own ? v.comments : [null, ...v.comments];
  const from = (s: VerseSource | null) =>
    s && (
      <button className="link-btn small vp-from" title={t.vp.inBook} onClick={() => open(s)}>
        <BookOpen size={13} /> {s.title}
      </button>
    );
  return (
    <article ref={sheet} className="verse-sheet" style={{ fontSize: letterSize(fontSize) }}>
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
        {v.own ? null : first ? (
          <>
            <div className="vp-tr" dangerouslySetInnerHTML={{ __html: renderMarkdown(first.text) }} />
            {first.of && <p className="muted small">{t.versesTrOf(first.of)}</p>}
            {v.group && first.text === v.translation && <p className="muted small">{t.versesGroup(pageRef(v.group))}</p>}
            {from(first.from)}
          </>
        ) : (
          <p className="muted">{t.vp.none}</p>
        )}
        <OwnTranslation t={t} v={v} none={!first} onSaved={onSaved} />
        {fromBooks.length > 0 && (
          <details className="vp-more">
            <summary>{t.vp.others(fromBooks.length)}</summary>
            {fromBooks.map((n, i) => (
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

/** what was being written when another verse was opened: it is there on coming back */
let left: { verse: string; text: string; source: string } | null = null;

/** The translation that the user writes for a verse (Whisper, 25-12-2026: «si hay un edit la puedo poner yo cuando la encuentre»):
 *  it goes before those of the books, that stay as they are. */
function OwnTranslation({ t, v, none, onSaved }: { t: T; v: VerseHit; /** the books have none */ none: boolean; onSaved: () => Promise<void> }) {
  const [draft, setDraft] = useState(left?.verse === v.best ? left : null);
  const change = (d: typeof left) => (setDraft(d), (left = d));
  const [busy, setBusy] = useState(false);
  const write = async (text: string, source: string) => {
    setBusy(true);
    try {
      await api.verseOwnSet(v, text, source);
      verseWritten();
      await onSaved();
      change(null);
    } finally {
      setBusy(false);
    }
  };
  const save = () => draft?.text.trim() && !busy && write(draft.text, draft.source);
  if (draft)
    return (
      <form
        className="vp-own-form"
        onSubmit={(e) => (e.preventDefault(), save())}
        onKeyDown={(e) => {
          if (e.key === "Enter" && e.ctrlKey) (e.preventDefault(), save());
        }}
      >
        <textarea autoFocus rows={7} spellCheck={false} placeholder={t.vp.ownText} aria-label={t.vp.ownText} value={draft.text} onChange={(e) => change({ ...draft, text: e.target.value })} />
        <input type="text" spellCheck={false} placeholder={t.vp.ownSource} aria-label={t.vp.ownSource} value={draft.source} onChange={(e) => change({ ...draft, source: e.target.value })} />
        <div>
          <button type="submit" className="btn primary" disabled={busy || !draft.text.trim()} title={t.vp.ownSave}>
            {t.save}
          </button>
          <button type="button" className="btn ghost vp-btn" onClick={() => change(null)}>
            {t.cancel}
          </button>
        </div>
      </form>
    );
  const open = () => change({ verse: v.best, text: v.own?.text ?? "", source: v.own?.source ?? "" });
  if (!v.own)
    return (
      <button className={none ? "btn ghost vp-btn" : "link-btn small vp-from"} onClick={open}>
        <Pencil size={none ? 15 : 13} /> {none ? t.vp.ownWrite : t.vp.ownAdd}
      </button>
    );
  return (
    <>
      <div className="vp-tr" dangerouslySetInnerHTML={{ __html: renderMarkdown(v.own.text) }} />
      <p className="vp-own muted small">
        {[t.vp.ownMine, v.own.source].filter(Boolean).join(" · ")}
        <button className="link-btn small" onClick={open}>
          <Pencil size={13} /> {t.edit}
        </button>
        <button className="link-btn small" disabled={busy} onClick={async () => (await ask(t.vp.ownRemoveAsk)) && write("", "")}>
          {t.vp.ownRemove}
        </button>
      </p>
    </>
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
