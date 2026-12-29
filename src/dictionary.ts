import type { WordEntry } from "./api";
import { foldWord, Term } from "./fold";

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

/** the word of a glossary, to be marked in its text */
export const termOf = (word: string): Term[] => {
  const words = (word.split(",")[0].match(/[\p{L}\p{M}]+/gu) ?? []).map(foldWord).filter(Boolean);
  return words.length ? [{ words, prefix: false }] : [];
};
