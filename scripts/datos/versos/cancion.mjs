// What the song books have in common (cancioneros.mjs, mas-cancioneros.mjs): how a song is written so that «Versos» reads it
// (verse_sets.rs): «*author*», «::: verse 1 … :::», «*Synonyms.*», «**Translation.**».
export const tidy = (s) => s.replace(/\s+/g, " ").replace(/ ([),.;:?!])/g, "$1").replace(/([[(]) /g, "$1").trim();
export const block = (n, lines) => `::: verse ${n}`.trimEnd() + `\n${lines.join("\n")}\n:::`;
/** «gopī-nātha, mama nivedana śuno» → «Gopīnātha, Mama Nivedana Śuno» */
export const named = (line) => {
  const s = line.normalize("NFC").replace(/[“”"]/g, "").replace(/^[(\s]+|[\s,;:.\-–—]+$/g, "").trim();
  return s.replace(/(^|[\s(-])([‘’']?)(\p{L})/gu, (m, a, q, c) => (a === "-" ? m : a + q + c.toUpperCase()));
};
/** «*kṛṣṇa*—of Kṛṣṇa; *nāma*—the name»: the words in italics are only of the look; and each «—» without spaces */
export const synonyms = (s) => tidy(s).replace(/\s*[—–]+\s*/g, "—").replace(/;(?=\S)/g, "; ");
/** a song: its place in the book, its author and its stanzas */
export class Song {
  constructor(part, name, author = "") {
    Object.assign(this, { part, name, author, items: [], after: [] });
  }
  get text() {
    const o = this.author ? [`*${this.author}*`] : [];
    for (const i of this.items) {
      if (i.text) o.push(i.text);
      if (!i.lines) continue;
      o.push(block(i.n ?? "", i.lines));
      if (i.refs) o.push(`<small>${i.refs}</small>`);
      if (i.syn) o.push(`*Synonyms.* ${i.syn}`);
      if (i.tr) o.push(`**Translation.** ${i.tr}`);
    }
    return [...o, ...this.after].join("\n\n") + "\n";
  }
}
