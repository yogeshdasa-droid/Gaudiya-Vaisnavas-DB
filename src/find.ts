// What to mark in a text that is opened from a search or from a verse, and in which of its parts it is: the phrase as it was
// typed (or the verse), if the text has it; if not, its words, as always.
import type { SectionText } from "./api";
import { phraseTerm, type Term } from "./fold";
import { findPhrase, lettersOf } from "./phrase";

/** What was typed, with its words: the text that is opened looks first for the whole of it. */
export function toMark(query: string, terms: Term[]): Term[] {
  // («guru -maya», "in quotes", krsna* or one word: only its words)
  const plain = query.trim();
  if (/["“”«»*]|(^|\s)-\S|\sOR\s/.test(plain) || plain.split(/\s+/).length < 2 || lettersOf(plain).s.length < 6) return terms;
  return [phraseTerm(plain), ...terms];
}

/** The phrase in the parts that were read (`ordinal`, the one asked for, first): what is marked and where it is. A verse that
 *  is not there whole is looked for by its halves and by its lines. */
export function toFind(terms: Term[], secs: SectionText[], ordinal: number): { terms: Term[]; ordinal: number } {
  const ph = terms.find((t) => t.phrase);
  if (!ph) return { terms, ordinal };
  const words = terms.filter((t) => !t.phrase);
  const parts = [...secs].sort((a, b) => Number(b.ordinal === ordinal) - Number(a.ordinal === ordinal)).map((s) => ({ ordinal: s.ordinal, letters: lettersOf(s.text) }));
  const n = lettersOf(ph.phrase!).s.length;
  const one = n / Math.max(1, ph.wrong ?? 1);
  for (const phrase of pieces(ph.phrase!)) {
    const most = phrase === ph.phrase ? (ph.wrong ?? 0) : Math.floor(lettersOf(phrase).s.length / one);
    let best: { ordinal: number; wrong: number; s: string } | null = null;
    for (const p of parts) {
      const [at] = findPhrase(p.letters, phrase, most);
      if (at && (!best || at.wrong < best.wrong)) best = { ordinal: p.ordinal, wrong: at.wrong, s: at.s };
      if (best?.wrong === 0) break;
    }
    // (written otherwise in this text: what the text says, which it may say more than once)
    if (best) return { terms: [{ ...ph, phrase: best.wrong ? best.s : phrase, wrong: 0 }], ordinal: best.ordinal };
  }
  return { terms: words, ordinal };
}

function pieces(phrase: string): string[] {
  const lines = phrase.split("\n").filter((l) => l.trim());
  if (lines.length < 2) return [phrase];
  const half = Math.ceil(lines.length / 2);
  const halves = lines.length > 2 ? [lines.slice(0, half).join("\n"), lines.slice(half).join("\n")] : [];
  return [phrase, ...halves, ...lines].filter((p, i, all) => all.indexOf(p) === i && lettersOf(p).s.length >= 10);
}
