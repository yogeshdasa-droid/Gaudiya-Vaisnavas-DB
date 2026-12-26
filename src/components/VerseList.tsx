import type { VerseHit } from "../api";
import type { T } from "../i18n";
import { renderMarkdown } from "../markdown";
import { letterSize } from "../reading";
import { keyOf, lastNumbers, pageRef, refNumbers, VerseKey } from "../verseRefs";

/** The verses of a chapter, one after another on one sheet, the same as the page of a verse (26-12-2026, Whisper, of the boxes
 *  there were: «no me termina de gustar»; of the page: «esa sí está chula»): the number first, for that is what is looked for,
 *  the verse, and its translation. The rest is on the page of each one, a click away. */
export function VerseList({ t, of, title, verses, on, fontSize, onVerse }: {
  t: T;
  /** the work and the chapter: «Śrīmad-Bhāgavatam 5.3» */
  of?: string;
  /** the name of the chapter, or of the work if it has none */
  title: string;
  verses: VerseHit[];
  /** the one that was asked for */
  on?: (v: VerseHit) => boolean;
  fontSize: number;
  onVerse: (v: VerseKey) => void;
}) {
  const numbers = lastNumbers(verses.map((v) => refNumbers(v.called ?? v.reference ?? "")));
  // (several verses with one translation for all of them: it is said once)
  const again = (i: number) => !!verses[i].group && verses[i].group === verses[i - 1]?.group && verses[i].translation === verses[i - 1].translation;
  const open = (v: VerseHit) => {
    const at = keyOf(v);
    // (words were being chosen, to copy them)
    if (at && !window.getSelection()?.toString()) onVerse(at);
  };
  return (
    <article className="verse-sheet verse-list" style={{ fontSize: letterSize(fontSize) }}>
      <header>
        {of && <p>{of}</p>}
        <h1>{title}</h1>
      </header>
      {verses.map((v, i) => (
        <div key={`${v.id}:${v.doc_id}:${v.ordinal}`} className={`vl-verse${on?.(v) ? " on" : ""}`} role="button" tabIndex={0} title={t.versesOpenHere} onClick={() => open(v)} onKeyDown={(e) => e.key === "Enter" && open(v)}>
          <b>{numbers[i]}</b>
          <div>
            <p className="vl-lines">
              {v.best.split("\n").map((l, k) => (
                <span key={k}>{l}</span>
              ))}
            </p>
            {v.translation && !again(i) && <div className="vl-tr" dangerouslySetInnerHTML={{ __html: renderMarkdown(v.translation) }} />}
            {/* (its name in the book it comes from; and the translation of several verses together) */}
            {((v.called && v.reference) || v.group) && <p className="vl-more">{[v.called && v.reference && pageRef(v.reference), v.group && (again(i) ? t.versesGroupAgain : t.versesGroup(pageRef(v.group)))].filter(Boolean).join(" · ")}</p>}
          </div>
        </div>
      ))}
    </article>
  );
}
