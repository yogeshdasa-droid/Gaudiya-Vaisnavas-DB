// The references of the verses («SB 10.14.8», «BG 2.13», «CC Madhya 20.57», «Īśo 1»…): what is typed in the search box and
// the headings of the collection «Versos» are read by the same rule, and from the headings come the shelf of works, their
// cantos and chapters, and where each verse is (25-12-2026; the one before cut the reference at its dots, so that only the
// works without chapters were ever found).
import titles from "./data/verse-chapters.json";
import { foldName } from "./fold";

export type WorkId = "SB" | "BG" | "CC" | "BRS" | "HBV" | "PBC" | "ISO" | "NOI" | "SIKS" | "MS" | "PADY" | "VIL";

interface WorkInfo {
  id: WorkId;
  name: string;
  /** how it is written before the numbers */
  short: string;
  /** the numbers of a whole reference: canto, chapter and verse; chapter and verse; or only the verse */
  depth: 1 | 2 | 3;
  /** folded ways of calling it */
  called: string[];
}
const work = (id: WorkId, name: string, short: string, depth: 1 | 2 | 3, ...called: string[]): WorkInfo => ({ id, name, short, depth, called: [short, name, ...called].map(foldName) });

/** in the order of the shelf */
export const WORKS: WorkInfo[] = [
  work("SB", "Śrīmad-Bhāgavatam", "SB", 3, "S.B.", "Bhāg", "Bhāgavatam", "Śrīmad Bhāgavata", "Bhāgavata", "Bhāgavata Purāṇa"),
  work("BG", "Bhagavad-gītā", "BG", 2, "B.G.", "Gītā", "Bhagavadgītā", "Śrīmad Bhagavad-gītā", "Bhagavad-gītā As It Is"),
  work("CC", "Śrī Caitanya-caritāmṛta", "CC", 2, "C.C.", "Caitanya-caritāmṛta"),
  work("BRS", "Bhakti-rasāmṛta-sindhu", "BRS", 3, "Bhaktirasāmṛta-sindhu", "Bhaktirasāmṛtasindhu"),
  work("ISO", "Śrī Īśopaniṣad", "Īśo", 1, "Īśopaniṣad"),
  work("NOI", "Śrī Upadeśāmṛta", "NOI", 1, "Upadeśāmṛta", "Nectar of Instruction"),
  work("SIKS", "Śikṣāṣṭaka", "Śikṣāṣṭaka", 1, "Śrī Śikṣāṣṭaka", "Śikṣāṣṭakam", "Śrī Śikṣāṣṭakam"),
  work("MS", "Manaḥ-śikṣā", "Manaḥ-śikṣā", 1),
  work("PADY", "Padyāvalī", "Padyāvalī", 1),
  work("HBV", "Hari-bhakti-vilāsa", "HBV", 2),
  work("PBC", "Prema-bhakti-candrikā", "PBC", 2),
  work("VIL", "Vilāpa-kusumāñjali", "Vilāpa", 1),
];
export const workOf = (id: WorkId) => WORKS.find((w) => w.id === id)!;

/** the parts of the Caitanya-caritāmṛta: the short ones only after «CC» */
const LILAS = ["Ādi", "Madhya", "Antya"];
const LILA_OF: Record<string, number> = { adi: 0, madhya: 1, antya: 2 };
const LILA_SHORT: Record<string, number> = { a: 0, ad: 0, m: 1, mad: 1, an: 2, ant: 2 };
/** the divisions of the Bhakti-rasāmṛta-sindhu */
const VIBHAGAS = ["Pūrva", "Dakṣiṇa", "Paścima", "Uttara"];

export interface Ref {
  work: WorkId;
  /** the canto («10»), the līlā («Madhya») or the division: "" in the works without them */
  part: string;
  chapter?: number;
  verse?: number;
  /** the last one of several («SB 1.2.28-29») */
  to?: number;
}

/** A reference typed in any way («sb 10.14.8», «bg2.13», «Cc. M 20.57», «gītā 18.66», «bg 2») or the heading of a verse;
 *  null if it is not one. With less numbers than a verse, it is a canto or a chapter. */
export function readRef(q: string): Ref | null {
  const m = /^([^\d#"]*?)[\s.,]*(\d{1,3}(?:\s*[.,:\s]\s*\d{1,3}){0,2})(?:\s*[-–—]\s*(\d{1,3}))?[\s.]*$/.exec(q.trim());
  if (!m) return null;
  const words = foldName(m[1]).split(" ").filter(Boolean);
  const nums = m[2].split(/[.,:\s]+/).filter(Boolean).map(Number);
  let part = "";
  let info: WorkInfo | undefined;
  if (words[words.length - 1] === "lila") words.pop();
  const last = words[words.length - 1] ?? "";
  const rest = words.slice(0, -1).join(" ");
  const cc = workOf("CC");
  const lila = LILA_OF[last] ?? (rest ? LILA_SHORT[last] : undefined);
  if (lila !== undefined && (!rest || cc.called.includes(rest))) {
    info = cc;
    part = LILAS[lila];
  } else info = WORKS.find((w) => w.called.includes(words.join(" ")));
  if (!info || (info.id === "CC" && !part)) return null;
  if (info.depth === 3) part = String(nums.shift());
  const [chapter, verse] = info.depth === 1 ? [undefined, nums[0]] : nums;
  let to = m[3] ? Number(m[3]) : undefined;
  // «1.2.255-6» is up to 256
  if (to !== undefined && verse !== undefined && to < verse) {
    const ten = 10 ** m[3].length;
    if (verse >= ten) to += verse - (verse % ten);
  }
  if (nums.length > (info.depth === 1 ? 1 : 2) || (to !== undefined && (verse === undefined || to < verse))) return null;
  return { work: info.id, part, chapter, verse, to };
}

/** where a verse is: the text (one of the collection «Versos») and its part */
export interface VersePlaceOf {
  docId: number;
  ordinal: number;
}
export interface ShelfVerse extends VersePlaceOf {
  verse: number;
  to: number;
}
export interface ShelfChapter {
  /** 0 in the works without chapters */
  n: number;
  title: string;
  verses: ShelfVerse[];
}
export interface ShelfPart {
  part: string;
  /** «10», «Madhya-līlā»; "" in the works without parts */
  label: string;
  chapters: ShelfChapter[];
}
export interface ShelfWork {
  id: WorkId;
  name: string;
  parts: ShelfPart[];
  verses: number;
}
/** a page of «Versos»: a work, one of its parts, one of its chapters; and the verse to go to */
export interface ShelfAt {
  work: WorkId;
  part: string;
  chapter?: number;
  verse?: number;
}

export const titleOf = (id: WorkId, part: string, chapter: number): string =>
  (titles as Record<string, Record<string, string>>)[id]?.[part ? `${part}.${chapter}` : String(chapter)] ?? "";

/** «SB 10.14», «CC Madhya 8», «BG 2» */
export function shortRef(at: ShelfAt): string {
  const { short } = workOf(at.work);
  const lila = at.work === "CC" ? `${at.part} ` : at.part ? `${at.part}.` : "";
  return `${short} ${lila}${at.chapter || ""}`.replace(/[.\s]+$/, "");
}

/** The books of verses on their shelf, from their headings */
export class Shelf {
  readonly works: ShelfWork[];
  readonly total: number;
  /** headings that are not a reference: their text is opened as any other */
  readonly loose = new Set<number>();
  private readonly of = new Map<string, ShelfAt>();

  constructor(headings: { docId: number; ordinal: number; heading: string }[]) {
    const by = new Map<WorkId, Map<string, Map<number, ShelfVerse[]>>>();
    let total = 0;
    for (const h of headings) {
      const r = readRef(h.heading);
      if (r?.verse === undefined) {
        this.loose.add(h.docId);
        continue;
      }
      const parts = by.get(r.work) ?? by.set(r.work, new Map()).get(r.work)!;
      const chapters = parts.get(r.part) ?? parts.set(r.part, new Map()).get(r.part)!;
      const n = r.chapter ?? 0;
      const list = chapters.get(n) ?? chapters.set(n, []).get(n)!;
      list.push({ docId: h.docId, ordinal: h.ordinal, verse: r.verse, to: r.to ?? r.verse });
      this.of.set(`${h.docId}:${h.ordinal}`, { work: r.work, part: r.part, chapter: n || undefined, verse: r.verse });
      total++;
    }
    this.total = total;
    this.works = WORKS.filter((w) => by.has(w.id)).map((w) => {
      const order = (p: string) => (w.id === "CC" ? LILAS.indexOf(p) : Number(p || 0));
      const parts = [...by.get(w.id)!]
        .sort((a, b) => order(a[0]) - order(b[0]))
        .map(([part, chapters]) => ({
          part,
          label: w.id === "CC" ? `${part}-līlā` : w.id === "BRS" ? `${VIBHAGAS[Number(part) - 1] ?? part}-vibhāga` : part,
          chapters: [...chapters]
            .sort((a, b) => a[0] - b[0])
            .map(([n, verses]) => ({ n, title: n ? titleOf(w.id, part, n) : "", verses: verses.sort((a, b) => a.verse - b.verse || a.to - b.to) })),
        }));
      return { id: w.id, name: w.name, parts, verses: parts.reduce((s, p) => s + p.chapters.reduce((k, c) => k + c.verses.length, 0), 0) };
    });
  }

  part(work: WorkId, part: string): ShelfPart | undefined {
    return this.works.find((w) => w.id === work)?.parts.find((p) => p.part === part);
  }
  chapter(at: ShelfAt): ShelfChapter | undefined {
    return this.part(at.work, at.part)?.chapters.find((c) => c.n === (at.chapter ?? 0));
  }
  /** the verses of a whole reference; one inside a group («SB 1.2.28» in «SB 1.2.28-29») is that group */
  find(r: Ref): ShelfVerse[] {
    if (r.verse === undefined) return [];
    const [from, to] = [r.verse, r.to ?? r.verse];
    return this.chapter(r)?.verses.filter((v) => v.verse <= to && from <= v.to) ?? [];
  }
  /** the page a reference opens: a chapter or a canto (null if it is not there) */
  page(r: Ref): ShelfAt | null {
    const at = { work: r.work, part: r.part, chapter: r.chapter, verse: this.find(r)[0]?.verse };
    if (r.verse !== undefined && at.verse === undefined) return null;
    return (at.chapter === undefined ? this.part(at.work, at.part) : this.chapter(at)) ? at : null;
  }
  /** the page where a verse of the collection is */
  at(p: VersePlaceOf): ShelfAt | undefined {
    return this.of.get(`${p.docId}:${p.ordinal}`);
  }
  /** the chapter before or after (also in the next canto) */
  step(at: ShelfAt, by: 1 | -1): ShelfAt | null {
    const w = this.works.find((x) => x.id === at.work);
    const all = w?.parts.flatMap((p) => p.chapters.map((c) => ({ work: w.id, part: p.part, chapter: c.n || undefined }))) ?? [];
    const i = all.findIndex((x) => x.part === at.part && x.chapter === at.chapter);
    return i < 0 ? null : (all[i + by] ?? null);
  }
}
