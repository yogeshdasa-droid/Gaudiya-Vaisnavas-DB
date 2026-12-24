// The chapters of a book that is kept by pages («pp. 73–78», 24-12-2026): 308 of the long books only had those for
// contents. They are looked for in the PDF's own contents list; if it has none, in the contents page printed in the
// book, or in its «Chapter One» lines. What is found is kept (doc_chapters), so it is done once for each book.
import { foldWord } from "./fold";
import type { TocEntry } from "./api";

export interface Chapter {
  title: string;
  /** the part it begins in, and how far into its text (0–1) */
  ord: number;
  at: number;
  level: number;
}
export interface Part {
  ordinal: number;
  heading: string | null;
  text: string;
}

const PAGES = /\bpp?\.\s*(\d+)(?:\s*[–—-]\s*(\d+))?/;
/** the pages of a part: «pp. 73–78» → [73, 78] */
export function pagesOf(heading: string | null | undefined): [number, number] | null {
  const m = PAGES.exec(heading ?? "");
  return m ? [Number(m[1]), Number(m[2] ?? m[1])] : null;
}
/** Is this book kept by pages, with no chapters of its own? */
export const byPages = (toc: Pick<TocEntry, "heading">[]) => toc.length > 10 && toc.filter((e) => /^pp?\.\s*\d/.test(e.heading ?? "")).length > toc.length * 0.8;

const WORD = /[\p{L}\p{N}\p{M}]+/gu;
const words = (s: string) => Array.from(s.matchAll(WORD), (m) => ({ w: foldWord(m[0]), i: m.index }));
const SKIP = /^(?:front|back|title|half.?title|copyright|dedication|cover|tapa|portada|contraportada|index of|contents?|table of contents|[ií]ndice|contenidos?|blank)(?:\s+(?:page|cover))?$/i;
const NUM = "one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|primer[oa]?|segund[oa]|tercer[oa]?|cuart[oa]|quint[oa]";
const LABEL = `(?:chapter|cap[ií]tulo|canto|wave|ray)[ \\t]+(?:\\d{1,3}|[ivxl]{1,7}|(?:${NUM})(?:[ -](?:${NUM}))?)`;

const UNITS = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const NAMES: Record<string, number> = {};
UNITS.forEach((w, i) => (NAMES[w] = i));
"zeroth first second third fourth fifth sixth seventh eighth ninth tenth".split(" ").forEach((w, i) => (NAMES[w] = i));
"cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce".split(" ").forEach((w, i) => (NAMES[w] = i));
"- primer segund tercer cuart quint".split(" ").forEach((w, i) => ["", "o", "a"].forEach((e) => (NAMES[w + e] = i)));
Object.assign(NAMES, { twenty: 20, thirty: 30, forty: 40, fifty: 50 });
/** «twenty-one» → 21, «XIV» → 14, «7» → 7; 0 if it is not a number */
export function numberOf(s: string): number {
  const x = s.toLowerCase().trim();
  if (/^\d+$/.test(x)) return Number(x);
  const named = x.split(/[ -]/).map((w) => NAMES[w]);
  if (named.every((n) => n !== undefined)) return named.reduce((a, b) => a + b, 0);
  if (!/^[ivxl]+$/.test(x)) return 0;
  const v: Record<string, number> = { i: 1, v: 5, x: 10, l: 50 };
  return [...x].reduce((n, c, i) => n + (v[c] < (v[x[i + 1]] ?? 0) ? -v[c] : v[c]), 0);
}

/** «CHAPTER ONE - THE NATURE OF BHAKTI» → «Chapter one - the nature of bhakti»: all in capitals (or all small) reads badly */
export function tidyTitle(s: string): string {
  // (in a PDF's list the lines of a title come with a sign of their own between them)
  let x = s.replace(/\p{Cc}+/gu, " ").replace(/\u00ad/g, "").replace(/(?<=[\p{L}\p{N}])_(?=[\p{L}\p{N}])/gu, ": ").replace(/[*_#`]+/g, "").replace(/(?:[.…·‧][ \t]?){4,}.*$/s, "").replace(/\s+/g, " ").replace(/^[\s.,:;–—-]+|[\s.,:;–—-]+$/g, "");
  const letters = x.replace(/[^\p{L}]/gu, "");
  if (letters.length > 3 && letters === letters.toUpperCase()) x = x.toLowerCase();
  x = x.replace(/^\p{Ll}/u, (c) => c.toUpperCase());
  return x.length > 110 ? x.slice(0, 107).replace(/\s+\S*$/, "") + "…" : x;
}

/** Where a title is in the text of a part (the place of its first letter), or -1. */
function placeOf(part: { w: string; i: number }[], title: { w: string }[]): number {
  if (!title.length) return -1;
  const n = Math.min(title.length, 7);
  outer: for (let k = 0; k + n <= part.length; k++) {
    for (let j = 0; j < n; j++) if (part[k + j].w !== title[j].w) continue outer;
    return part[k].i;
  }
  return -1;
}

const inOrder = (list: Chapter[]) => list.sort((a, b) => a.ord - b.ord || a.at - b.at);

// some PDFs have in their list the files they were made of («TLC-01», «p0003.tif»), or the letters of the index at the end
const FILE = /\.(?:pdf|p65|indd|docx?|qxd|pmd|tiff?|pcx|txt|jpe?g)$|_\S*_|^[A-Z]:\\|^[A-Z]{2,5}-?\d+\b/i;
const isName = (s: string) => /\p{L}{3,}/u.test(s) && !FILE.test(s);
// …or its letters broken: «El origen del Ratha-y€tr€»
const BROKEN = /[€¦¤¶§®¥¬±]|\p{L}[…‡†]\p{L}/u;

/** From the contents list inside the PDF: [title, page, level]. */
export function fromOutline(outline: [string, number, number][], parts: Part[]): Chapter[] {
  if (outline.filter(([t]) => BROKEN.test(t)).length > outline.length * 0.1) return [];
  let items = outline
    .filter(([t]) => isName(t))
    .map(([t, page, level]) => ({ title: tidyTitle(t), page, level }))
    .filter((x) => x.title && !SKIP.test(x.title));
  if (items.filter((x) => x.level === 0).length >= 6) items = items.filter((x) => x.level < 2);
  const out: Chapter[] = [];
  for (const it of items) {
    const part = parts.find((p) => {
      const g = pagesOf(p.heading);
      return g && it.page >= g[0] && it.page <= g[1];
    });
    if (!part) continue;
    const [a, b] = pagesOf(part.heading)!;
    const guess = (it.page - a) / (b - a + 1);
    const found = placeOf(words(part.text), words(it.title.replace(new RegExp(`^${LABEL}`, "i"), "")));
    const at = found >= 0 ? found / part.text.length : guess;
    // (found far from its page: it is only named there)
    out.push({ title: it.title, ord: part.ordinal, at: Math.abs(at - guess) < 0.45 ? at : guess, level: it.level });
  }
  return out.length >= 3 ? inOrder(out).slice(0, 400) : [];
}

/** Lets the window breathe if it has been working for a while (in the worst book this takes more than a second). */
let since = 0;
async function breathe() {
  if (performance.now() - since < 12) return;
  await new Promise((r) => setTimeout(r, 0));
  since = performance.now();
}

/** From the contents page printed at the beginning: «Nitya-dharma & History . . . . 221». */
export async function fromPrinted(parts: Part[]): Promise<Chapter[]> {
  const early = Math.min(12, Math.max(3, Math.ceil(parts.length * 0.12)));
  const items: { title: string; page: number; ws: { w: string }[] }[] = [];
  let last = 0;
  parts.slice(0, early).forEach((p, k) => {
    let from = 0;
    for (const m of p.text.matchAll(/(?:[.…·‧_][ \t]?){4,}[ \t]*(\d{1,4})(?!\d)/g)) {
      // its title: from the entry before it, or from the beginning of the line
      const before = p.text.slice(Math.max(from, m.index - 170, p.text.lastIndexOf("\n", m.index - 1) + 1), m.index);
      from = m.index + m[0].length;
      // («SECOND DIVISION The Fundamentals of… Chapter 13 Pramāṇa»: from its own «Chapter»)
      const own = [...before.matchAll(new RegExp(`(?<![\\p{L}\\d])${LABEL}(?![\\p{L}\\d])`, "giu"))].pop()?.index ?? 0;
      const title = tidyTitle(before.slice(own).replace(/^[\s\d•·.]+(?=\D)/, "").replace(/^(?:[xvi]{1,6}\s+(?=\p{Lu}))/u, "").replace(/^(?:table of )?(?:contents|[ií]ndice|contenidos?)[\s.…:]*/i, ""));
      const page = Number(m[1]);
      const ws = words(title.replace(new RegExp(`^${LABEL}`, "i"), ""));
      if (!title || page < (items[items.length - 1]?.page ?? 0) || !ws.length) continue;
      items.push({ title, page, ws });
      last = k;
    }
  });
  if (items.length < 4) return [];
  // where each title comes in the book after its contents page (the page it is on, more or less)
  const rest: { p: Part; ws: { w: string; i: number }[]; g: [number, number] | null }[] = [];
  for (const p of parts.slice(last + 1)) {
    rest.push({ p, ws: words(p.text), g: pagesOf(p.heading) });
    await breathe();
  }
  const seen: { ord: number; at: number; page: number }[][] = [];
  for (const it of items) {
    seen.push(
      rest.flatMap(({ p, ws, g }) => {
        const i = g ? placeOf(ws, it.ws) : -1;
        return i < 0 ? [] : [{ ord: p.ordinal, at: i / p.text.length, page: g![0] + (i / p.text.length) * (g![1] - g![0] + 1) }];
      }),
    );
    await breathe();
  }
  // the pages printed on the paper and those of the PDF differ by a fixed number: the one most titles agree on
  const votes = new Map<number, number>();
  seen.forEach((l, k) => new Set(l.map((x) => Math.round(x.page) - items[k].page)).forEach((d) => [-1, 0, 1].forEach((e) => votes.set(d + e, (votes.get(d + e) ?? 0) + (e ? 0.5 : 1)))));
  const [shift, n] = [...votes].sort((a, b) => b[1] - a[1])[0] ?? [0, 0];
  if (n < Math.max(3, items.length * 0.35)) return [];
  const out: Chapter[] = [];
  items.forEach((it, k) => {
    const near = seen[k].filter((x) => Math.abs(x.page - it.page - shift) <= 3).sort((a, b) => Math.abs(a.page - it.page - shift) - Math.abs(b.page - it.page - shift))[0];
    if (near) return out.push({ title: it.title, ord: near.ord, at: near.at, level: 0 });
    // its title is written otherwise there: by its page
    const page = it.page + shift;
    const r = rest.find((x) => x.g && page >= x.g[0] && page <= x.g[1]);
    if (r) out.push({ title: it.title, ord: r.p.ordinal, at: (page - r.g![0]) / (r.g![1] - r.g![0] + 1), level: 0 });
  });
  return out.length >= 3 ? inOrder(out).slice(0, 400) : [];
}

/** From the «Chapter One» lines of the text itself (the running title of each page counts once). */
export function fromLines(parts: Part[]): Chapter[] {
  const re = new RegExp(`(?:^|\\n)[ \\t#*_>]*(${LABEL})\\b[ \\t]*([:.–—-]?[^\\n]{0,200})`, "gi");
  let last = 0;
  const out: Chapter[] = [];
  for (const p of parts) {
    const here = [...p.text.matchAll(re)];
    // a contents page, or an index
    if (new Set(here.map((m) => m[1].toLowerCase())).size > 3) continue;
    for (const m of here) {
      const n = numberOf(m[1].replace(/^\S+\s+/, ""));
      const tail = m[2].trim();
      // the running title of the page, or one that is only mentioned; a second volume begins again at 1
      const again = n === 1 && last > 2 && tail.length <= 70;
      if (!again && (n <= last || n > last + (last ? 4 : 3))) continue;
      last = n;
      const caps = /^[^\p{L}]*(?:\p{Lu}[\p{Lu}\p{M}'’-]*(?:[ ,&:–—-]+|$)){2,}/u.exec(tail)?.[0].replace(/\s+\p{Lu}$/u, "");
      const title = tail.length <= 70 && !/[.;,]\s*\p{Ll}/u.test(tail) ? tail : (caps ?? "");
      out.push({ title: tidyTitle(title.replace(/[*_#]/g, "").trim() ? `${tidyTitle(m[1])} — ${tidyTitle(title)}` : m[1]), ord: p.ordinal, at: m.index / Math.max(1, p.text.length), level: 0 });
    }
  }
  return out.length >= 3 ? out.slice(0, 400) : [];
}

/** The chapter being read at a place: its number in the list, or -1 before the first. */
export function chapterAt(list: Chapter[], ord: number, at: number): number {
  let k = -1;
  for (let i = 0; i < list.length; i++) if (list[i].ord < ord || (list[i].ord === ord && list[i].at <= at + 0.002)) k = i;
  return k;
}

/** What is kept in the database, read back (anything odd in it: none). */
export function readChapters(json: string | null): Chapter[] | null {
  if (json === null) return null;
  try {
    const l: unknown = JSON.parse(json);
    return Array.isArray(l) ? l.filter((x): x is Chapter => typeof x?.title === "string" && typeof x.ord === "number" && typeof x.at === "number") : [];
  } catch {
    return [];
  }
}
