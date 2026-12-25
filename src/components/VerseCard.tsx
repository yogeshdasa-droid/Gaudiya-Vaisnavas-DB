import { BookOpen } from "lucide-react";
import type { VerseHit } from "../api";
import type { T } from "../i18n";
import { renderMarkdown, verseHtml } from "../markdown";
import { usePersisted } from "../persisted";
import type { VersePlaceOf } from "../verseRefs";

/** A verse, the same everywhere (25-12-2026): its lines with the reference of the book it comes from, the translation, the
 *  other books of verses that have it, and the texts of the library that quote it. */
export function VerseCard({ t, v, compact, brief, on, onVerse, onOpenDoc }: {
  t: T;
  v: VerseHit;
  /** in the results and on Home: smaller, and the verse with its translation opens it */
  compact?: boolean;
  /** among other things («Todo», Home): only the verse and the beginning of its translation */
  brief?: boolean;
  /** the one that was asked for, in its chapter */
  on?: boolean;
  /** to its chapter in «Versos» */
  onVerse: (p: VersePlaceOf) => void;
  onOpenDoc: (docId: number, ordinal?: number) => void;
}) {
  // the word for word, in sight from the start; folded in one verse, the ones that come after are folded too
  const [words, setWords] = usePersisted("verseWords", true);
  const at = v.doc_id === null || v.ordinal === null ? null : { docId: v.doc_id, ordinal: v.ordinal };
  const verse = <div className="reader-body" dangerouslySetInnerHTML={{ __html: verseHtml(v.reference ?? "", v.best) }} />;
  const translation = v.translation && (
    <div className="verse-tr">
      <div className="reader-body" dangerouslySetInnerHTML={{ __html: renderMarkdown(v.translation) }} />
      {v.translation_of && !brief && <p className="muted small">{t.versesTrOf(v.translation_of)}</p>}
    </div>
  );
  return (
    <article className={`verse-card${compact ? " compact" : ""}${brief ? " brief" : ""}${on ? " on" : ""}`}>
      {compact && (at || v.places[0]) ? (
        <button className="verse-open" onClick={() => (at ? onVerse(at) : onOpenDoc(v.places[0].doc_id, v.places[0].ordinal))} title={at ? t.versesOpenHere : v.places[0].title}>
          {verse}
          {translation}
        </button>
      ) : (
        <>
          {verse}
          {translation}
        </>
      )}
      {!brief && v.synonyms && (
        <details className="verse-where verse-syn" open={words} onToggle={(e) => setWords((e.target as HTMLDetailsElement).open)}>
          <summary className="small muted">{t.versesWords}</summary>
          <div className="reader-body verse-words" dangerouslySetInnerHTML={{ __html: renderMarkdown(v.synonyms.replace(/\s*--\s*/g, " – ")) }} />
        </details>
      )}
      {!brief && v.also.length > 0 && (
        <p className="verse-also small">
          <span className="muted">{t.versesAlso}</span>
          {v.also.map((a) => (
            <button key={a.reference} className="link-btn small" onClick={() => onVerse({ docId: a.doc_id, ordinal: a.ordinal })}>
              {a.reference}
            </button>
          ))}
        </p>
      )}
      {!brief && v.docs > 0 && (
        <details className="verse-where">
          <summary className="small muted">{t.versesIn(v.docs)}</summary>
          {v.places.map((p) => (
            <button key={`${p.doc_id}:${p.ordinal}`} className="link-btn small" onClick={() => onOpenDoc(p.doc_id, p.ordinal)}>
              <BookOpen size={13} /> {p.title}
              {p.heading && p.heading !== p.title ? " › " + p.heading : ""}
            </button>
          ))}
        </details>
      )}
      {!compact && at && (
        <button className="link-btn small verse-book" onClick={() => onOpenDoc(at.docId, at.ordinal)}>
          <BookOpen size={13} /> {t.versesOpen}
        </button>
      )}
    </article>
  );
}
