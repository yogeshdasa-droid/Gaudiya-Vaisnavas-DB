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
