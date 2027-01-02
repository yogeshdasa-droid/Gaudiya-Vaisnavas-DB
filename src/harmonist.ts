// «The Harmonist» without the window (1-1-2027; Whisper: «a section of its own, seen as our books but with a search by date»): the issues
// that there are, in their three parts, what is said of each one by its title and its date, and the index of their articles.
//   The Harmonist 27-01 · June 1929                            the original, 1927–1937 (volume and number)
//   The Harmonist 31-01 · September 4, 1934                    (from its volume 31 on, every fortnight)
//   Rays of The Harmonist 16 · Kārtika 2006 · Its subject      the printed magazine of Śrīla Gurudeva's time
//   Harmonist Monthly · Year 7 · 2014–2015                     the one of the web, an article each month
import type { DocListItem } from "./api";
import { foldName } from "./fold";

export const PARTS = ["old", "rays", "monthly"] as const;
export type Part = (typeof PARTS)[number];
export const DIRS: Record<Part, string> = { old: "Libros/The Harmonist (1927–1937)", rays: "Libros/Rays of The Harmonist", monthly: "Libros/Harmonist Monthly" };

/** the issues that were printed: they are seen in their pages, with their pictures (the Monthly has only its text) */
export const isPrinted = (d: { dir: string }) => d.dir === DIRS.old || d.dir === DIRS.rays;

export interface Issue {
  id: number;
  part: Part;
  title: string;
  /** its volume («27») and its number («1», «11–12») ; «» if it has none */
  vol: string;
  no: string;
  /** when it came out, as it is printed: «June 1929», «Kārtika 2006», «2014–2015» */
  when: string;
  /** what it is about, if its title says it */
  about: string;
  /** «1929-06», to put them in order */
  date: string;
  years: number[];
}

const ROMAN: [number, string][] = [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
/** 27 → «XXVII» */
export function roman(n: number): string {
  let out = "";
  for (const [v, s] of ROMAN) for (; n >= v; n -= v) out += s;
  return out;
}

/** the years that a title says: «2014–2015» are two */
function yearsIn(s: string): number[] {
  const found = [...s.matchAll(/\b(19|20)\d\d\b/g)].map((m) => +m[0]);
  if (found.length < 2) return found;
  const from = Math.min(...found), to = Math.max(...found);
  return to - from > 12 ? found : Array.from({ length: to - from + 1 }, (_, i) => from + i);
}

/** All the issues, from the first to the last of each part. */
export function issuesOf(docs: DocListItem[]): Issue[] {
  const out: Issue[] = [];
  for (const d of docs) {
    const part = PARTS.find((p) => DIRS[p] === d.dir);
    if (!part) continue;
    const [head, when = "", ...rest] = d.title.split(" · ").map((x) => x.trim());
    const [, vol = "", no = ""] = /(?:(\d+)-)?(\d+(?:[–-]\d+)?)$/.exec(head) ?? [];
    const date = d.date ?? "";
    const monthly = part === "monthly";
    out.push({
      id: d.id,
      part,
      title: d.title,
      vol,
      no: monthly ? when : no.replace(/^0+(?=\d)/, "").replace(/([–-])0+(?=\d)/, "$1"),
      when: monthly ? rest[0] ?? "" : when,
      about: rest.slice(monthly ? 1 : 0).join(" · "),
      date,
      years: yearsIn(`${when} ${rest.join(" ")}`).length && monthly ? yearsIn(rest.join(" ")) : yearsIn(when).length ? yearsIn(when) : date ? [+date.slice(0, 4)] : [],
    });
  }
  return out.sort((a, b) => PARTS.indexOf(a.part) - PARTS.indexOf(b.part) || a.date.localeCompare(b.date) || a.title.localeCompare(b.title, undefined, { numeric: true }));
}

/** the years there are, with how many issues each has */
export function yearsOf(list: Issue[]): { year: number; n: number }[] {
  const n = new Map<number, number>();
  for (const i of list) for (const y of i.years) n.set(y, (n.get(y) ?? 0) + 1);
  return [...n].map(([year, n]) => ({ year, n })).sort((a, b) => a.year - b.year);
}

const MONTHS = ["en", "es"].map((l) => Array.from({ length: 12 }, (_, m) => new Date(2001, m, 15).toLocaleDateString(l, { month: "long" })));
const SEASONS: Record<string, string> = { Spring: "primavera", Summer: "verano", Autumn: "otoño", Winter: "invierno" };
/** the day of an issue, in the language of the window: «June 1929» → «junio 1929», «September 4, 1934» → «4 de septiembre de 1934», «Summer
 *  2001» → «verano 2001»; what is neither a month nor a season stays («Kārtika 2006») */
export function whenOf(i: Issue, lang: "es" | "en"): string {
  if (lang === "en") return i.when;
  return i.when.replace(/^(\p{L}+) (\d{1,2}), (\d{4})$/u, "$2 de $1 de $3").replace(/\p{L}+/gu, (w) => {
    const m = MONTHS[0].indexOf(w);
    return m < 0 ? (SEASONS[w] ?? w) : MONTHS[1][m];
  });
}

const wordsOf = (s: string) => foldName(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
/** everything by which an issue may be asked for: «june 1932», «junio 1932», «vol 30», «xxx», «kartik 2006», «27-01» */
function hayOf(i: Issue): string[] {
  const m = /^\d{4}-(\d\d)/.exec(i.date);
  const months = m && i.part === "old" ? MONTHS.map((l) => l[+m[1] - 1]).join(" ") : "";
  return wordsOf([i.title, whenOf(i, "es"), months, i.years.join(" "), i.vol && `vol volumen ${i.vol}`, i.no && `no numero ${i.no}`, /k[aā]rt/i.test(i.when) ? "kartik kartika karttika" : ""].filter(Boolean).join(" "));
}
/** The issues that say all these words in their name or their date. A number has to be the whole number («vol 3» is not the 30, nor
 *  «xxx» the XXXII), but a year may be half typed («193»). */
export function findIssues(list: Issue[], typed: string): Issue[] {
  // the Roman numbers go as they are typed: folded, «xxxi» and «xxxii» are one word
  const ROMAN = /(?<![\p{L}\p{N}])[ivx]{2,}(?![\p{L}\p{N}])/giu;
  const vols = (typed.match(ROMAN) ?? []).map((r) => r.toUpperCase());
  const words = wordsOf(typed.replace(ROMAN, " "));
  if (!words.length && !vols.length) return [];
  return list.filter((i) => {
    const hay = hayOf(i);
    return (
      vols.every((r) => !!i.vol && roman(+i.vol) === r) &&
      words.every((w) => hay.some((h) => (/^\d{1,2}$/.test(w) ? h.replace(/^0+/, "") === w.replace(/^0+/, "") : h.startsWith(w))))
    );
  });
}

// ---- the articles

/** an article, once: those that went on for several issues have a place in each */
export interface Article {
  name: string;
  letter: string;
  at: { issue: Issue; ordinal: number }[];
}
/** the title of an article, from the heading of its part: without its pages, nor its month (the Monthly), nor «(continued)» */
export const articleName = (heading: string) =>
  heading
    .replace(/\s*[·(]?\s*\bpp?\.\s*\d+(?:\s*[–—-]\s*\d+)?\)?\s*$/, "")
    .replace(/\s*\((?:January|February|March|April|May|June|July|August|September|October|November|December) (?:19|20)\d\d\)\s*$/, "")
    .replace(/\s*\((?:\d{1,3}|cont(?:inue)?d?\.?)\)\s*$/i, "")
    .trim();
/** parts of an issue that are no articles */
const NOT_ONE = /^(?:cover|contents?|index|title page|back cover|inside cover|imprint|advertisements?|notices?|about these issues|colou?r plates?)$|\(in sanskrit\)$/i;
const bare = (name: string) => foldName(name).replace(/[^\p{L}\p{N} ]+/gu, "").trim();
const plain = (name: string) => bare(name).replace(/^(?:the|a|an) (?=\S)/, "");

/** The index of the articles of these issues, by their name. */
export function articlesOf(list: Issue[], headings: [number, number, string][]): Article[] {
  const by = new Map(list.map((i) => [i.id, i]));
  const all = new Map<string, Article & { order: string }>();
  for (const [doc, ordinal, heading] of headings) {
    const issue = by.get(doc), name = articleName(heading);
    if (!issue || !name || NOT_ONE.test(name)) continue;
    const order = plain(name);
    if (!order) continue;
    const one = all.get(order) ?? { name, letter: /^[a-z]/.test(order) ? order[0].toUpperCase() : "#", at: [], order };
    // (the same one in two parts of an issue: where it begins)
    if (one.at[one.at.length - 1]?.issue !== issue) one.at.push({ issue, ordinal });
    all.set(order, one);
  }
  return [...all.values()].sort((a, b) => a.order.localeCompare(b.order));
}
/** the articles of each issue, in their order */
export function contentsOf(list: Issue[], headings: [number, number, string][]): Map<number, { name: string; ordinal: number }[]> {
  const out = new Map<number, { name: string; ordinal: number }[]>(list.map((i) => [i.id, []]));
  for (const [doc, ordinal, heading] of headings) {
    const mine = out.get(doc), name = articleName(heading);
    if (mine && name && !NOT_ONE.test(name) && mine[mine.length - 1]?.name !== name) mine.push({ name, ordinal });
  }
  return out;
}
/** the articles whose title has all these words, by their beginning */
export function findArticles(list: Article[], typed: string): Article[] {
  const words = wordsOf(typed);
  if (!words.length) return [];
  return list.filter((a) => {
    const hay = wordsOf(a.name);
    return words.every((w) => hay.some((h) => h.startsWith(w)));
  });
}

export interface Group {
  key: string;
  part: Part;
  /** of the original, its volume */
  vol: string;
  list: Issue[];
}
/** the issues as they are seen: the original by its volumes, the others together */
export function groupsOf(list: Issue[]): Group[] {
  const out: Group[] = [];
  for (const i of list) {
    const vol = i.part === "old" ? i.vol : "", key = `${i.part}${vol}`;
    const last = out[out.length - 1];
    if (last?.key === key) last.list.push(i);
    else out.push({ key, part: i.part, vol, list: [i] });
  }
  return out;
}
