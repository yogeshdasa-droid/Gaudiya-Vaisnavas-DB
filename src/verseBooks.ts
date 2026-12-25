/** The books of the collection «Versos» by work, for the first page of «Versos» (25-12-2026): Śrīmad-Bhāgavatam 1 2 3…,
 *  Śrī Caitanya-caritāmṛta Ādi Madhya Antya… The folder says the work; the title, the part. */
export interface VerseWork {
  work: string;
  /** in their order; a work in one book has only one, named like the work */
  parts: { id: number; label: string }[];
}

const CANTOS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth"];
const LILAS = ["Ādi", "Madhya", "Antya"];

export function verseWorks(books: { id: number; title: string; dir: string }[]): VerseWork[] {
  const works = new Map<string, { id: number; label: string; at: number; of: string; piece: boolean }[]>();
  for (const b of books) {
    const work = b.dir.split("/")[1] ?? b.title;
    const title = b.title.replace(/\s*\(verses\)/, "");
    const piece = /\s*\((\d+)\/\d+\)$/.exec(title);
    const whole = piece ? title.slice(0, piece.index) : title;
    const canto = CANTOS.indexOf(/(\S+) Canto$/.exec(whole)?.[1].toLowerCase() ?? "") + 1;
    const lila = LILAS.findIndex((l) => whole.endsWith(`${l}-līlā`)) + 1;
    const division = /^\S+ (\d+) \((.+)\)$/.exec(whole);
    const n = canto || lila || Number(division?.[1] ?? 0);
    const label = canto ? String(canto) : lila ? LILAS[lila - 1] : (division?.[2] ?? whole);
    const list = works.get(work) ?? works.set(work, []).get(work)!;
    list.push({ id: b.id, label: piece ? `${label} · ${piece[1]}` : label, at: n * 100 + Number(piece?.[1] ?? 0), of: whole, piece: !!piece });
  }
  return [...works]
    .map(([work, list]) => {
      // a canto in several books: they have it whole
      const inPieces = new Set(list.filter((x) => x.piece).map((x) => x.of));
      const parts = list.filter((x) => x.piece || !inPieces.has(x.of)).sort((a, b) => a.at - b.at || a.label.localeCompare(b.label));
      return { work, parts: parts.map(({ id, label }) => ({ id, label: parts.length === 1 ? work : label })) };
    })
    .sort((a, b) => b.parts.length - a.parts.length || a.work.localeCompare(b.work));
}
