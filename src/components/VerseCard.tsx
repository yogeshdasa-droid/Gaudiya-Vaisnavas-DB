import { BookOpen } from "lucide-react";
import type { VerseHit } from "../api";
import { phraseTerm, Term } from "../fold";
import type { T } from "../i18n";
import { renderMarkdown, verseHtml } from "../markdown";
import { usePersisted } from "../persisted";
import { glosses } from "../synonyms";
import { keyOf, pageRef, VerseKey } from "../verseRefs";

/** «tataḥ — thereafter; saḥ — the Lord» */
export const WordForWord = ({ words, className }: { words: [string, string][]; className: string }) => (
  <p className={className}>
    {words.map(([w, m], i) => (
      <span key={i}>
        <em>{w}</em>
        {m && <> — {m}</>}
        {i < words.length - 1 ? "; " : "."}
      </span>
    ))}
  </p>
);

/** A verse, the same everywhere (25-12-2026): its lines with the reference of the book it comes from, the translation, the
 *  other books of verses that have it, and the texts of the library that quote it. */
export function VerseCard({ t, v, compact, brief, short, on, onVerse, onOpenDoc }: {
  t: T;
  v: VerseHit;
  /** in the results and on Home: smaller, and the verse with its translation opens it */
  compact?: boolean;
  /** among other things («Todo», Home): only the verse and the beginning of its translation */
  brief?: boolean;
  /** in a chapter: the verse and its translation, one after another; the rest is on its page */
  short?: boolean;
  /** the one that was asked for, in its chapter */
  on?: boolean;
  /** to its page */
  onVerse: (v: VerseKey) => void;
  onOpenDoc: (docId: number, ordinal?: number, terms?: Term[]) => void;
}) {
  // the word for word, in sight from the start; folded in one verse, the ones that come after are folded too
  const [words, setWords] = usePersisted("verseWords", true);
  const at = keyOf(v);
  const verse = <div className="reader-body" dangerouslySetInnerHTML={{ __html: verseHtml([v.called, v.reference].filter((r) => r !== null).map(pageRef).join(" · "), v.best) }} />;
  const translation = v.translation && (
    <div className="verse-tr">
      <div className="reader-body" dangerouslySetInnerHTML={{ __html: renderMarkdown(v.translation) }} />
      {v.translation_of && !brief && !short && <p className="muted small">{t.versesTrOf(v.translation_of)}</p>}
      {v.group && !brief && <p className="muted small">{t.versesGroup(pageRef(v.group))}</p>}
      {v.own && !brief && !short && <p className="muted small">{[t.vp.ownMine, v.own.source].filter(Boolean).join(" · ")}</p>}
      {v.translation_from && !brief && !short && (
        <p className="muted small">
          {t.vp.from} «{v.translation_from.title}»
        </p>
      )}
    </div>
  );
  return (
    <article className={`verse-card${compact ? " compact" : ""}${brief ? " brief" : ""}${on ? " on" : ""}`}>
      <button className="verse-open" onClick={() => at && onVerse(at)} title={t.versesOpenHere}>
        {verse}
        {translation}
      </button>
      {!brief && !short && v.synonyms && (
        <details className="verse-where verse-syn" open={words} onToggle={(e) => setWords((e.target as HTMLDetailsElement).open)}>
          <summary className="small muted">{t.versesWords}</summary>
          <WordForWord className="verse-words" words={glosses(v.synonyms, v.best)} />
        </details>
      )}
      {!brief && !short && v.also.length > 0 && (
        <p className="verse-also small">
          <span className="muted">{t.versesAlso}</span>
          {v.also.map((a) => (
            <button key={a.reference} className="link-btn small" onClick={() => onVerse({ docId: a.doc_id, ordinal: a.ordinal })}>
              {pageRef(a.reference)}
            </button>
          ))}
        </p>
      )}
      {!brief && !short && v.docs > 0 && (
        <details className="verse-where">
          <summary className="small muted">{t.versesIn(v.docs)}</summary>
          {v.places.map((p) => (
            <button key={`${p.doc_id}:${p.ordinal}`} className="link-btn small" title={t.vp.inBook} onClick={() => onOpenDoc(p.doc_id, p.ordinal, [phraseTerm(v.best, 4)])}>
              <BookOpen size={13} /> {p.title}
              {p.heading && p.heading !== p.title ? " › " + p.heading : ""}
            </button>
          ))}
        </details>
      )}
    </article>
  );
}
