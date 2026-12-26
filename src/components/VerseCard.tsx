import { BookOpen } from "lucide-react";
import type { VerseHit } from "../api";
import { phraseTerm, Term } from "../fold";
import type { T } from "../i18n";
import { renderMarkdown } from "../markdown";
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

/** A verse among the results and on Home: its reference first, its lines and the beginning of its translation, that open its
 *  page; and the word for word, the other books of verses that have it, and the texts of the library that quote it. (The
 *  verses of a chapter: VerseList.tsx) */
export function VerseCard({ t, v, brief, onVerse, onOpenDoc }: {
  t: T;
  v: VerseHit;
  /** among other things («Todo», Home): only the verse and the beginning of its translation */
  brief?: boolean;
  /** to its page */
  onVerse: (v: VerseKey) => void;
  onOpenDoc: (docId: number, ordinal?: number, terms?: Term[]) => void;
}) {
  // the word for word, in sight from the start; folded in one verse, the ones that come after are folded too
  const [words, setWords] = usePersisted("verseWords", true);
  const at = keyOf(v);
  const names = [v.called, v.reference].filter((r) => r !== null).map(pageRef);
  return (
    <article className={`verse-card${brief ? " brief" : ""}`}>
      <button className="verse-open" onClick={() => at && onVerse(at)} title={t.versesOpenHere}>
        {names.length > 0 && <span className="vc-ref">{names.join(" · ")}</span>}
        <span className="vl-lines">
          {v.best.split("\n").map((l, i) => (
            <span key={i}>{l}</span>
          ))}
        </span>
        {v.translation && <div className="vl-tr" dangerouslySetInnerHTML={{ __html: renderMarkdown(v.translation) }} />}
      </button>
      {!brief && v.synonyms && (
        <details className="verse-where verse-syn" open={words} onToggle={(e) => setWords((e.target as HTMLDetailsElement).open)}>
          <summary className="small muted">{t.versesWords}</summary>
          <WordForWord className="verse-words" words={glosses(v.synonyms, v.best)} />
        </details>
      )}
      {!brief && v.also.length > 0 && (
        <p className="verse-also small">
          <span className="muted">{t.versesAlso}</span>
          {v.also.map((a) => (
            <button key={a.reference} className="link-btn small" onClick={() => onVerse({ docId: a.doc_id, ordinal: a.ordinal })}>
              {pageRef(a.reference)}
            </button>
          ))}
        </p>
      )}
      {!brief && v.docs > 0 && (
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
