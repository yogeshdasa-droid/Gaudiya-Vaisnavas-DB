// «Aa»: how the texts are read — the letter, its size, the paper, the margins… the same for every text (24-12-2026).
import type { T } from "../../i18n";
import { Letter, LETTERS, Paper, setReading, useReading } from "../../reading";
import type { ReaderStyle } from "../Reader";

const LETTER: Letter[] = ["mono", "serif", "sans"];
const PAPER: Paper[] = ["auto", "white", "sepia", "black"];
export const STYLES: ReaderStyle[] = ["kindle", "plain", "editor"];

interface Props {
  t: T;
  fontSize: number;
  onFontSize: (n: number) => void;
  style: ReaderStyle;
  onStyle: (s: ReaderStyle) => void;
  /** (a text that is always shown the same way: the parchment, the «Gaṇoddeśa») */
  fixed: boolean;
  /** under a recording: the text goes down with the page, never by pages */
  inPage?: boolean;
  /** a paper was chosen */
  onPaper?: () => void;
}

export function AaMenu({ t, fontSize, onFontSize, style, onStyle, fixed, inPage, onPaper }: Props) {
  const r = useReading();
  const A = t.rd;
  return (
    <div className="menu aa-menu" onClick={(e) => e.stopPropagation()}>
      <div className="aa-row">
        <span>{A.size}</span>
        <div className="seg">
          <button title={t.fontSmaller} disabled={fontSize <= 13} onClick={() => onFontSize(Math.max(13, fontSize - 1))}>
            <span className="aa small">A</span>
          </button>
          <span className="aa-size">{fontSize}</span>
          <button title={t.fontLarger} disabled={fontSize >= 32} onClick={() => onFontSize(Math.min(32, fontSize + 1))}>
            <span className="aa">A</span>
          </button>
        </div>
      </div>
      <div className="aa-row">
        <span>{A.letter}</span>
        <div className="seg">
          {LETTER.map((l) => (
            <button key={l} className={r.letter === l ? "on" : ""} style={{ fontFamily: LETTERS[l] }} onClick={() => setReading({ letter: l })}>
              {A.letters[l]}
            </button>
          ))}
        </div>
      </div>
      <div className="aa-row">
        <span>{A.paper}</span>
        <div className="aa-papers">
          {PAPER.map((x) => (
            <button key={x} className={`aa-paper ${x}${r.paper === x ? " on" : ""}`} title={A.papers[x]} onClick={() => (setReading({ paper: x }), onPaper?.())}>
              {A.papers[x]}
            </button>
          ))}
        </div>
      </div>
      <div className="aa-row">
        <span>{A.margins}</span>
        <div className="seg">
          {[0, 1, 2].map((m) => (
            <button key={m} className={r.margin === m ? "on" : ""} onClick={() => setReading({ margin: m })}>
              {A.marginOf[m]}
            </button>
          ))}
        </div>
      </div>
      <div className="aa-row">
        <span>{A.lines}</span>
        <div className="seg">
          {[0, 1, 2].map((m) => (
            <button key={m} className={r.line === m ? "on" : ""} onClick={() => setReading({ line: m })}>
              {A.lineOf[m]}
            </button>
          ))}
        </div>
      </div>
      <div className="aa-row">
        <span>{A.edges}</span>
        <div className="seg">
          <button className={r.justify ? "on" : ""} onClick={() => setReading({ justify: true })}>
            {A.justified}
          </button>
          <button className={!r.justify ? "on" : ""} onClick={() => setReading({ justify: false })}>
            {A.ragged}
          </button>
        </div>
      </div>
      {!inPage && (
        <div className="aa-row">
          <span>{A.reading}</span>
          <div className="seg">
            <button className={r.pages ? "on" : ""} onClick={() => setReading({ pages: true })}>
              {A.byPages}
            </button>
            <button className={!r.pages ? "on" : ""} onClick={() => setReading({ pages: false })}>
              {A.sliding}
            </button>
          </div>
        </div>
      )}
      {!fixed && (
        <div className="aa-row">
          <span>{A.frame}</span>
          <div className="seg">
            {STYLES.map((s) => (
              <button key={s} className={style === s ? "on" : ""} onClick={() => onStyle(s)}>
                {A.frames[s]}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
