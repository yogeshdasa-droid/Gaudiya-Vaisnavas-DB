// A line of a text that was underlined, found again in it (24-12-2026).

const WORD = /[\p{L}\p{N}\p{M}]+/gu;

function every(text: string, quote: string): number[] {
  const out: number[] = [];
  for (let i = text.indexOf(quote); i >= 0; i = text.indexOf(quote, i + 1)) out.push(i);
  return out;
}

/** Which one it is, when the same words come more than once: how many are before it. */
export const nthOf = (text: string, quote: string, at: number): number => every(text, quote).filter((i) => i < at).length;

/**
 * Where the quoted words are: [first letter, one past the last], or null.
 * `nth`: which of them, if they are repeated (the last one there is, if some have been taken away). If they are not
 * written exactly the same (the signs of the «Editor» style, a comma that has been corrected), by their words alone.
 */
export function findQuote(text: string, quote: string, nth = 0): [number, number] | null {
  if (!quote.trim()) return null;
  const same = every(text, quote);
  if (same.length) {
    const i = same[Math.min(nth, same.length - 1)];
    return [i, i + quote.length];
  }
  const want = Array.from(quote.matchAll(WORD), (m) => m[0].toLowerCase());
  if (!want.length) return null;
  const have = Array.from(text.matchAll(WORD), (m) => ({ w: m[0].toLowerCase(), i: m.index, e: m.index + m[0].length }));
  const found: [number, number][] = [];
  outer: for (let k = 0; k + want.length <= have.length; k++) {
    for (let j = 0; j < want.length; j++) if (have[k + j].w !== want[j]) continue outer;
    found.push([have[k].i, have[k + want.length - 1].e]);
  }
  return found.length ? found[Math.min(nth, found.length - 1)] : null;
}

/** a line underlined in a part of a text */
export interface Underlined {
  id: number;
  quote: string;
  nth: number;
  colour: string;
  note: string;
}
/** what is written when something is underlined: `id`, the line that changes (null: a new one); `gone`, those it takes the place of */
export interface Underlining {
  quote: string;
  nth: number;
  id: number | null;
  note: string;
  gone: number[];
}

const placed = (text: string, lines: Underlined[]) =>
  lines.flatMap((l) => {
    const at = findQuote(text, l.quote, l.nth);
    return at ? [{ l, a: at[0], b: at[1] }] : [];
  });

/** The lines that the letters a–b touch. */
export const linesAt = <L extends Underlined>(text: string, [a, b]: [number, number], lines: L[]): L[] =>
  placed(text, lines).flatMap((x) => (x.a < b && x.b > a ? [x.l as L] : []));

/**
 * The letters a–b underlined in `colour` over what is underlined already, so that nothing is underlined twice (Whisper, 27-12-2026):
 * the same words change their colour; those of the same colour that it touches become one line with it; and those of another
 * colour that are whole in it go. A word inside a line of another colour is one more line. No note is lost.
 */
export function underlineOver(text: string, [a, b]: [number, number], lines: Underlined[], colour: string): Underlining {
  let rest = placed(text, lines);
  const taken: typeof rest = [];
  let [from, to] = [a, b];
  for (;;) {
    const now = rest.filter((x) => (x.l.colour === colour ? x.a < to && x.b > from : x.a >= a && x.b <= b));
    if (!now.length) break;
    rest = rest.filter((x) => !now.includes(x));
    taken.push(...now);
    from = Math.min(from, ...now.map((x) => x.a));
    to = Math.max(to, ...now.map((x) => x.b));
  }
  taken.sort((x, y) => x.a - y.a || x.l.id - y.l.id);
  const same = taken.filter((x) => x.a === from && x.b === to);
  const id = (same.find((x) => x.l.note) ?? same[0])?.l.id ?? null;
  const quote = text.slice(from, to);
  return {
    quote,
    nth: nthOf(text, quote, from),
    id,
    note: [...new Set(taken.map((x) => x.l.note.trim()).filter(Boolean))].join("\n\n"),
    gone: taken.map((x) => x.l.id).filter((x) => x !== id),
  };
}
