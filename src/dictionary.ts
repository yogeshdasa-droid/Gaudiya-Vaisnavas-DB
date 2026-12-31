import type { WordEntry } from "./api";
import { findMatches, foldWord, Term } from "./fold";

/** «ratiḥ», «ratim»: a form of the word that was typed */
export const isForm = (w: WordEntry) => w.rank === 1;

/** what a word means, in one line: its first meanings, not one that is said by another («Kṛṣṇa», «Lord Kṛṣṇa») */
export function firstSenses(w: WordEntry, most = 3): string {
  const out: string[] = [];
  for (const { meaning } of w.senses) {
    const low = meaning.toLowerCase();
    if (out.some((o) => o.toLowerCase().includes(low) || low.includes(o.toLowerCase()))) continue;
    out.push(meaning);
    if (out.length === most) break;
  }
  return out.join(" · ");
}

/** Where a word is in a line of a verse, to mark it there: itself, or the longer one it was joined to («āhitam» in «ivāhitaṁ»). */
export function wordIn(line: string, word: string): [number, number][] {
  const all = Array.from(line.matchAll(/[\p{L}\p{M}]+/gu), (m) => ({ w: foldWord(m[0]), a: m.index, b: m.index + m[0].length }));
  const want = (word.match(/[\p{L}\p{M}]+/gu) ?? []).map(foldWord).filter(Boolean);
  const out = findMatches(all.map((x) => x.w), [{ words: want, prefix: false }]).map(([i, n]): [number, number] => [all[i].a, all[i + n - 1].b]);
  const whole = want.join("");
  return out.length || whole.length < 4 ? out : all.filter((x) => x.w.includes(whole)).map((x) => [x.a, x.b]);
}

/** the word of a glossary, to be marked in its text */
export const termOf = (word: string): Term[] => {
  const words = (word.split(",")[0].match(/[\p{L}\p{M}]+/gu) ?? []).map(foldWord).filter(Boolean);
  return words.length ? [{ words, prefix: false }] : [];
};
