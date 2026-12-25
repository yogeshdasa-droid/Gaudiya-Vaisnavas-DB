// Finding a phrase in a text by its letters alone: without signs, spaces, hyphens or line breaks («idam ācamanīyaṁ» =
// «idamacamaniyam»), and with some letter wrong («guruve» for «gurave»), as the index of verses does (verse_index.rs). It is
// what takes a verse, or some words searched for, to the very place where a book has them: in the reader and in its PDF.

/** The letters of a text, and where each one is in it */
export interface Letters {
  s: string;
  /** from which character of the text it comes */
  at: number[];
}

const PLAIN = /^[a-z0-9]$/;
/** letters without signs that the marks do not explain («ø», «ł»), and those that are two */
const ODD: Record<string, string> = { ß: "ss", æ: "ae", œ: "oe", ø: "o", ł: "l", đ: "d", ı: "i", "ﬁ": "fi", "ﬂ": "fl", "ﬀ": "ff", "ﬃ": "ffi", "ﬄ": "ffl" };

/** `change`: what a letter of a book with a font of its own really is (its PDF gives «ñ» for «ṣ») */
export function lettersOf(text: string, change?: (c: string) => string): Letters {
  const at: number[] = [];
  const out: string[] = [];
  for (let i = 0; i < text.length; i++) {
    let c = text[i];
    if (change) c = change(c);
    const code = c.charCodeAt(0);
    if (code < 128) {
      const low = c.toLowerCase();
      if (PLAIN.test(low)) (out.push(low), at.push(i));
      continue;
    }
    for (const x of ODD[c.toLowerCase()] ?? c.normalize("NFD").toLowerCase()) if (PLAIN.test(x)) (out.push(x), at.push(i));
  }
  return { s: out.join(""), at };
}

/** where it is in the text: from one character up to another (not included), and how many letters are wrong */
export interface Place {
  from: number;
  to: number;
  wrong: number;
  /** its letters as the text has them: with these, the other places that say the same are found */
  s: string;
}

/** How many letters may be wrong: one in eight, and none in a short word. */
export const allowed = (n: number) => (n < 10 ? 0 : Math.max(1, Math.floor(n / 8)));

/** Every place of `text` that has the letters of `phrase`; if none has them, the nearest one, if it is near enough. */
export function findPhrase(text: Letters, phrase: string, most?: number): Place[] {
  const q = lettersOf(phrase).s;
  if (q.length < 3) return [];
  const place = (a: number, b: number, wrong: number): Place => ({ from: text.at[a], to: text.at[b - 1] + 1, wrong, s: text.s.slice(a, b) });
  const out: Place[] = [];
  for (let i = text.s.indexOf(q); i >= 0; i = text.s.indexOf(q, i + q.length)) out.push(place(i, i + q.length, 0));
  if (out.length) return out;
  const near = nearest(text.s, q, most ?? allowed(q.length));
  return near ? [place(near.from, near.to, near.wrong)] : [];
}

/** The piece of `s` nearest to `q` (letters changed, missing or too many), if it has no more than `most` wrong (Sellers). */
export function nearest(s: string, q: string, most: number): { from: number; to: number; wrong: number } | null {
  const n = q.length;
  if (!most || !n || !s.length) return null;
  // one column: how many are wrong with the first i letters of q ending here, and where that piece begins
  const cost = new Uint16Array(n + 1);
  const from = new Uint32Array(n + 1);
  for (let i = 0; i <= n; i++) cost[i] = i;
  let best: { from: number; to: number; wrong: number } | null = null;
  // (only the rows that can still be good enough: Ukkonen)
  let last = Math.min(n, most + 1);
  for (let j = 0; j < s.length; j++) {
    const c = s.charCodeAt(j);
    let diag = cost[0];
    let diagFrom = from[0];
    cost[0] = 0;
    from[0] = j + 1;
    for (let i = 1; i <= last; i++) {
      const up = cost[i];
      const upFrom = from[i];
      let k = diag + (q.charCodeAt(i - 1) === c ? 0 : 1);
      let f = i === 1 && diag === 0 ? j : diagFrom;
      if (up + 1 < k) ((k = up + 1), (f = upFrom));
      if (cost[i - 1] + 1 < k) ((k = cost[i - 1] + 1), (f = from[i - 1]));
      cost[i] = k;
      from[i] = f;
      diag = up;
      diagFrom = upFrom;
    }
    while (last > 0 && cost[last] > most) last--;
    if (last === n) {
      if (!best || cost[n] < best.wrong) best = { from: from[n], to: j + 1, wrong: cost[n] };
    } else {
      last++;
      cost[last] = Math.min(65000, cost[last - 1] + 1, most + 1);
      from[last] = from[last - 1];
    }
  }
  return best;
}

/** Of the words found in a part (their place and which word each is), the first one of where most of them are together. */
export function densest(marks: { at: number; word: string }[], span = 420): number {
  let best = 0;
  let most = 0;
  for (let i = 0; i < marks.length; i++) {
    const seen = new Set<string>();
    let to = marks[i].at;
    for (let k = i; k < marks.length && marks[k].at <= marks[i].at + span; k++) if (!seen.has(marks[k].word)) (seen.add(marks[k].word), (to = marks[k].at));
    // (as many words, and nearer to each other)
    const score = seen.size * 1000 - (to - marks[i].at);
    if (score > most) ((most = score), (best = i));
  }
  return best;
}
