// The names written in the boxes of the drawings: whole, in two lines (three if they are very long), instead of cut
// with «…» (24-12-2026). SVG does not break lines by itself, so it is done here, with the width of the letter in use.

/** The width in pixels of a text at a size of letter. */
export type Measure = (s: string, size: number) => number;

/** A rough width, for the tests (and until the letter is known). */
export const roughly: Measure = (s, size) => s.length * size * 0.56;

/** The real width, with the letter of the window. */
export function measureWith(font: string, weight = "400"): Measure {
  const ctx = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
  if (!ctx) return roughly;
  const known = new Map<string, number>();
  return (s, size) => {
    const k = `${size}|${s}`;
    const had = known.get(k);
    if (had !== undefined) return had;
    ctx.font = `${weight} ${size}px ${font}`;
    const w = ctx.measureText(s).width;
    known.set(k, w);
    return w;
  };
}

/** A name in lines no wider than `width`; what does not fit in `max` lines ends with «…». */
export function inLines(name: string, width: number, size: number, measure: Measure = roughly, max = 3): string[] {
  const fits = (s: string) => measure(s, size) <= width;
  const out: string[] = [];
  let line = "";
  // also after a hyphen: «Kṛṣṇa-dvaipāyana»
  for (const word of name.trim().split(/\s+/).flatMap((w) => w.match(/[^-–—]+[-–—]?|[-–—]/g) ?? [w])) {
    const glue = line === "" || /[-–—]$/.test(line) ? "" : " ";
    if (fits(line + glue + word)) {
      line += glue + word;
      continue;
    }
    if (line) out.push(line);
    line = word;
    while (!fits(line) && line.length > 1) {
      let n = line.length - 1;
      while (n > 1 && !fits(line.slice(0, n))) n--;
      out.push(line.slice(0, n));
      line = line.slice(n);
    }
  }
  if (line) out.push(line);
  if (out.length <= max) return out;
  let last = out.slice(max - 1).join(" ");
  while (last.length > 1 && !fits(last + "…")) last = last.slice(0, -1);
  return [...out.slice(0, max - 1), last.trimEnd() + "…"];
}

const WORD = 10.5; // the letter of the words on the lines
/** The words written beside the lines («according to Baladeva»), at the right of each one: the width of the drawing for
 *  them to be read whole (as far as `room`), and `cut`, for the one that would still go out of it. */
export function lineWords(words: { x: number; text: string }[], width: number, room: number, measure: Measure = roughly) {
  const ends = words.map((w) => w.x + measure(w.text, WORD) + 18); // the drawing starts at -10
  const wide = Math.ceil(Math.max(width, Math.min(room, Math.max(0, ...ends))));
  return { width: wide, cut: (x: number, text: string) => inLines(text, Math.max(12, wide - 14 - x), WORD, measure, 1)[0] ?? "" };
}

export const PHOTO = 34; // the photo of a box (a round one, on the left)
export const LIST_PHOTO = 24; // and in a list box

export interface ListName {
  id: number;
  /** from the top of its box */
  y: number;
  h: number;
  text: string[];
  /** something to write under the name (its kind, its note…) */
  sub: boolean;
}
/** The names of a list box, one under the other, each one as tall as it needs. */
export function listNames(of: { id: number; name: string; photo: boolean; plus: boolean; sub: boolean }[], w: number, measure: Measure = roughly, top = 6): { names: ListName[]; h: number } {
  let y = top;
  const names = of.map(({ id, name, photo, plus, sub }) => {
    const text = inLines(name, w - 18 - (photo ? LIST_PHOTO + 6 : 0) - (plus ? 32 : 0), 12, measure);
    const h = Math.max(photo ? LIST_PHOTO + 4 : 0, text.length * 14.5 + (sub ? 12 : 0) + 5);
    y += h;
    return { id, y: y - h, h, text, sub };
  });
  return { names, h: y + 6 };
}
