// The references of the verses («SB 10.14.8», «BG 2.13», «CC Madhya 20.57», «Īśo 1»…): what is typed in the search box and
// the headings of the collection «Versos» are read by the same rule, and from the headings come the shelf of works, their
// cantos and chapters, and where each verse is (25-12-2026; the one before cut the reference at its dots, so that only the
// works without chapters were ever found).
import titles from "./data/verse-chapters.json";
import { foldName } from "./fold";
import type { SetAt } from "./verseSets";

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

/** whether it may be a reference, of any work: some words and then its numbers */
export const maybeRef = (q: string): boolean => !!readRef(q) || /^\s*\D{2,60}?[\s,.]*\d{1,3}(?:[\s.,:]+\d{1,3}){0,3}(?:\s?[-–]\s?\d{1,3})?\s*$/.test(q);

/** where a verse is: the text (one of the collection «Versos») and its part */
export interface VersePlaceOf {
  docId: number;
  ordinal: number;
}
/** a verse: its place in the books of verses or, if it is in none of them, its number in the index of verses */
export type VerseKey = VersePlaceOf | { id: number; /** read as one of this work, that has it with its own number («BRS») */ of?: string };
/** what «Versos» shows: a work, a canto or a chapter of the books of verses; a verse; or a work known by the other books */
/** the page of a verse: read as one of the work that was asked for, if it has there another name; from its book, if it is one of verses */
export function keyOf(v: { id: number; called: string | null; doc_id: number | null; ordinal: number | null }): VerseKey | null {
  if (v.called) return { id: v.id, of: chapterOf(v.called).work };
  if (v.doc_id !== null && v.ordinal !== null) return { docId: v.doc_id, ordinal: v.ordinal };
  return v.id ? { id: v.id } : null;
}
/** the works that are whole in the books of verses (WHOLE_WORKS in verse_index.rs) */
export const isWholeWork = (work: WorkId) => ["SB", "BG", "CC", "NOI", "ISO", "SIKS"].includes(work);
/** (`word`: the one of the dictionary that it was opened for, marked in it) */
export type VersesAt = ShelfAt | { one: VerseKey; word?: string } | { of: string; chapter?: string } | SetAt;
export const sameVerses = (a?: VersesAt, b?: VersesAt): boolean => {
  const key = (x?: VersesAt) => (!x ? "" : "one" in x ? JSON.stringify(x.one) : "of" in x ? `${x.of}|${x.chapter ?? ""}` : "set" in x ? JSON.stringify([x.set, x.part, x.section, x.az]) : `${x.work}|${x.part}|${x.chapter ?? ""}`);
  return key(a) === key(b);
};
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

/** the books of prayers, whose prayers are works of their own in the index: in their order in the book */
export const PRAYER_BOOKS: { name: string; works: string[] }[] = [
  {
    name: "Stavāvalī",
    works: ["Caitanyāṣṭaka (Stavāvalī)", "Gaurāṅga-stava-kalpataru", "Manaḥ-śikṣā", "Govardhanāśraya-daśaka", "Govardhana-vāsa-prārthanā-daśaka", "Rādhā-kuṇḍāṣṭaka (Stavāvalī)", "Vraja-vilāsa-stava", "Vilāpa-kusumāñjali", "Prema-pūrābhidha-stotra", "Granthakartuḥ Prārthanā", "Sva-niyama-daśaka", "Rādhikāṣṭottara-śata-nāma-stotra", "Rādhikāṣṭaka (Stavāvalī)", "Premāmbhoja-maranda", "Sva-saṅkalpa-prakāśa-stotra", "Ujjvala-kusuma-keli", "Prārthanāmṛta-stotra", "Navāṣṭaka", "Gopāla-rāja-stotra", "Madana-gopāla-stotra", "Viśākhānandada-stotra", "Mukundāṣṭaka (Stavāvalī)", "Utkaṇṭhā-daśaka", "Nava-yuva-dvandva-didṛkṣāṣṭaka", "Abhīṣṭa-prārthanāṣṭaka", "Dāna-nirvartana-kuṇḍāṣṭaka", "Prārthanāśraya-caturdaśaka", "Abhīṣṭa-sūcana", "Stavāvalī"],
  },
  {
    name: "Stava-mālā",
    works: ["Ānanda-candrikā-stotra", "Prema-sudhā-sattra", "Rādhāṣṭaka (Stava-mālā)", "Prārthanā-paddhati", "Cāṭu-puṣpāñjali", "Gāndharvā-prārthanāṣṭaka", "Stava-mālā"],
  },
];
/** «Rādhikāṣṭaka (Stavāvalī)» in the row of the Stavāvalī is «Rādhikāṣṭaka»; the verses that are only said to be of the book, «…» */
export const prayerName = (book: string, work: string): string => (work === book ? "…" : work.replace(` (${book})`, ""));

/** the names in full of the works that the index of verses calls by their initials */
const NAMES: Record<string, string> = { CB: "Śrī Caitanya-bhāgavata", CC: "Śrī Caitanya-caritāmṛta", BRS: "Bhakti-rasāmṛta-sindhu", HBV: "Hari-bhakti-vilāsa", NOI: "Śrī Upadeśāmṛta", SB: "Śrīmad-Bhāgavatam", BG: "Bhagavad-gītā" };
const LILA_NAME: Record<string, string> = { Ādi: "Ādi-khaṇḍa", Madhya: "Madhya-khaṇḍa", Antya: "Antya-khaṇḍa" };
/** «CB Madhya» → «Śrī Caitanya-bhāgavata · Madhya-khaṇḍa» */
export function workName(work: string): string {
  const [first, ...rest] = work.split(" ");
  const name = NAMES[first];
  if (!name) return work;
  const part = rest.join(" ");
  return part ? `${name} · ${(first === "CB" && LILA_NAME[part]) || part}` : name;
}
/** by the alphabet, with the accents and the «Śrī» of its name not counting: «Śrī Īśopaniṣad» in the I */
export const byName = (a: string, b: string): number => {
  const bare = (s: string) => foldName(s).replace(/^(sri|srila|srimad) /, "");
  return bare(a).localeCompare(bare(b));
};
/** how the index of verses calls a work of «Versos»: «BRS», «Hari-bhakti-vilāsa» → «HBV» */
export const indexName = (name: string): string => Object.keys(NAMES).find((k) => NAMES[k] === name) ?? name;
/** the waves (laharī) of the four parts of the Bhakti-rasāmṛta-sindhu */
const LAHARIS = [
  ["Sāmānya-bhakti", "Sādhana-bhakti", "Bhāva-bhakti", "Prema-bhakti"],
  ["Vibhāva", "Anubhāva", "Sāttvika-bhāva", "Vyabhicāri-bhāva", "Sthāyi-bhāva"],
  ["Śānta-rasa", "Prīta-rasa", "Preyo-rasa", "Vatsala-rasa", "Madhura-rasa"],
  ["Hāsya-rasa", "Adbhuta-rasa", "Vīra-rasa", "Karuṇa-rasa", "Raudra-rasa", "Bhayānaka-rasa", "Bībhatsa-rasa", "Maitrī-vaira-sthiti", "Rasābhāsa"],
];
/** the chapters of two works that are whole in the index, as their author called them */
const CHAPTER_NAMES: Record<string, Record<string, string>> = {
  "Bṛhad-bhāgavatāmṛta": {
    "1.1": "Bhauma",
    "1.2": "Divya",
    "1.3": "Prapañcātīta",
    "1.4": "Bhakta",
    "1.5": "Priya",
    "1.6": "Priyatama",
    "1.7": "Pūrṇa",
    "2.1": "Vairāgya",
    "2.2": "Jñāna",
    "2.3": "Bhajana",
    "2.4": "Vaikuṇṭha",
    "2.5": "Prema",
    "2.6": "Abhīṣṭa-lābha",
    "2.7": "Jagad-ānanda",
  },
  "Vidagdha-mādhava": { "1": "Veṇu-nāda-vilāsa", "2": "Manmatha-lekha", "3": "Rādhā-saṅga", "4": "Veṇu-haraṇa", "5": "Rādhā-prasādana", "6": "Śarad-vihāra", "7": "Gaurī-tīrtha-vihāra" },
};
/** the chapter of a reference: «Capítulo 8»; in the Bhakti-rasāmṛta-sindhu its part and its wave, «1.2» → «Pūrva-vibhāga · Sādhana-bhakti» */
export function chapterName(work: string, n: string, chapter: (n: number) => string): string {
  if (work === "BRS") {
    const [part, wave] = n.split(".").map(Number);
    if (VIBHAGAS[part - 1]) return [`${VIBHAGAS[part - 1]}-vibhāga`, LAHARIS[part - 1][wave - 1]].filter(Boolean).join(" · ");
  }
  const named = CHAPTER_NAMES[work]?.[n];
  if (named) return isPlay(work) ? `${chapter(Number(n))} · ${named}` : named;
  // (the great part and the short one)
  if (work === "Rādhā-kṛṣṇa-gaṇoddeśa-dīpikā" && /^[12]$/.test(n)) return n === "1" ? "Bṛhad-bhāga" : "Laghu-bhāga";
  return Number(n) ? chapter(Number(n)) : n;
}
/** the works that are plays: what is numbered in them are their acts */
export const isPlay = (work: string) => /^(Lalita|Vidagdha)-mādhava$/.test(work);
/** the work and the chapter of a reference of the index: «BRS 1.2.234» → BRS and «1.2», «CB Madhya 28.200» → CB Madhya and «28» */
export function chapterOf(reference: string): { work: string; chapter?: string } {
  const m = /^(.*?)\s*(\d[\d.]*)?(?:-\d+)?$/.exec(reference);
  const work = m?.[1] ?? "";
  const nums = m?.[2]?.split(".") ?? [];
  return { work, chapter: nums.length < 2 ? undefined : (work === "BRS" || work === "Bṛhad-bhāgavatāmṛta") && nums.length > 2 ? nums.slice(0, 2).join(".") : nums[0] };
}
/** the numbers of a reference, as they are on the arrows of the page of a verse: «SB 5.13.2-3» → «5.13.2-3» */
export const refNumbers = (reference: string): string => /\d[\d.]*(?:-\d+)?$/.exec(reference)?.[0] ?? "";
/** The numbers of the verses of a chapter, only the last one («5.3.1», «5.3.2-3» → «1», «2-3»); whole if they are of several chapters */
export const lastNumbers = (all: string[]): string[] => (new Set(all.map((n) => n.replace(/\d+(-\d+)?$/, ""))).size === 1 ? all.map((n) => /\d+(-\d+)?$/.exec(n)?.[0] ?? "") : all);
/** What is typed on the page of a verse to go to another one (26-12-2026, Whisper: «desde esa pantalla quiero ir a…»). With only
 *  numbers, those that are missing are the ones of the verse that is being read: from SB 5.13.1, «14» is SB 5.13.14, «3.14» is
 *  SB 5.3.14 and «7.3.14», SB 7.3.14. With its name («bg 2.13»), as it is. */
export function refFrom(typed: string, now: string): string {
  const q = typed.trim();
  const m = /^(\d+(?:[\s.,:]+\d+)*)(?:\s*[-–—]\s*(\d+))?[\s.]*$/.exec(q);
  const here = /^(.*?)\s*(\d[\d.]*)(?:-\d+)?$/.exec(now);
  if (!m || !here) return q;
  const nums = m[1].split(/[\s.,:]+/);
  const mine = here[2].split(".");
  return `${here[1]} ${[...mine.slice(0, Math.max(0, mine.length - nums.length)), ...nums].join(".")}${m[2] ? `-${m[2]}` : ""}`;
}
/** the title of the page of a verse: «ŚB 3.3.1», «Caitanya-bhāgavata Madhya 28.200» */
export function pageRef(reference: string): string {
  if (reference.startsWith("SB ")) return `Ś${reference.slice(1)}`;
  if (/^(BG|CC|Īśo) /.test(reference)) return reference;
  const [first, ...rest] = reference.split(" ");
  return NAMES[first] ? `${NAMES[first].replace(/^Śrī /, "")} ${rest.join(" ")}` : reference;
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
  /** the numbers of a verse: «5.13.2», «1.2.28-29» */
  numbers(v: ShelfVerse): string {
    const at = this.at(v);
    return [/^\d+$/.test(at?.part ?? "") && at?.part, at?.chapter, v.to > v.verse ? `${v.verse}-${v.to}` : v.verse].filter(Boolean).join(".");
  }
  /** the verse before or after one, also in the next chapter */
  next(p: VersePlaceOf, by: 1 | -1): ShelfVerse | null {
    const at = this.at(p);
    const c = at && this.chapter(at);
    if (!at || !c) return null;
    const i = c.verses.findIndex((v) => v.docId === p.docId && v.ordinal === p.ordinal);
    if (c.verses[i + by]) return c.verses[i + by];
    const to = this.step(at, by);
    const list = to && this.chapter(to)?.verses;
    return (list && (by > 0 ? list[0] : list[list.length - 1])) || null;
  }
  /** the chapter before or after (also in the next canto) */
  step(at: ShelfAt, by: 1 | -1): ShelfAt | null {
    const w = this.works.find((x) => x.id === at.work);
    const all = w?.parts.flatMap((p) => p.chapters.map((c) => ({ work: w.id, part: p.part, chapter: c.n || undefined }))) ?? [];
    const i = all.findIndex((x) => x.part === at.part && x.chapter === at.chapter);
    return i < 0 ? null : (all[i + by] ?? null);
  }
}
