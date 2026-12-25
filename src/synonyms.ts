import { lettersOf } from "./phrase";

/** The word for word of a verse («evam -- thus; etat — this»), as pairs: the word and what it means. */
export function glosses(s: string, verse = ""): [string, string][] {
  const out: [string, string][] = [];
  const begins = lettersOf(verse).s.slice(0, 4);
  /** before the first word, the title of the verse may have stayed: «Vidagdha-mādhava, Śrīla Rūpa Gosvāmī anarpita» */
  const own = (w: string) => {
    const words = w.split(" ");
    if (out.length || words.length < 3) return w;
    const i = begins ? words.findIndex((x) => lettersOf(x).s.startsWith(begins)) : -1;
    return i > 0 ? words.slice(i).join(" ") : words.length > 4 ? words[words.length - 1] : w;
  };
  for (const piece of s.replace(/[*_]+/g, "").replace(/\s+/g, " ").split(/;\s*/)) {
    const m = /^(.*?)\s*(?:--|—|–|\s-\s|=)\s*(.*)$/.exec(piece.trim());
    if (m && m[1]) out.push([own(m[1]), m[2].replace(/[.]+$/, "")]);
    else if (piece.trim()) {
      // (a «;» inside a meaning)
      const last = out[out.length - 1];
      if (last) last[1] += `; ${piece.trim().replace(/[.]+$/, "")}`;
    }
  }
  return out;
}
