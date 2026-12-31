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
  /** the first words that are read there: the place is only more or less, and these find it on the page */
  said?: string;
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
/** Is this book kept by pages, with no chapters of its own? (Until 31-12-2026, only those of more than ten parts: in the 200 short ones, the
 *  titles that Whisper wrote with the pencil were not seen.) */
export const byPages = (toc: Pick<TocEntry, "heading">[]) => toc.length > 0 && toc.filter((e) => /^pp?\.\s*\d/.test(e.heading ?? "")).length > toc.length * 0.8;

const WORD = /[\p{L}\p{N}\p{M}]+/gu;
/** the words of a text, plain and in small letters, and where each one is */
export const words = (s: string) => Array.from(s.matchAll(WORD), (m) => ({ w: foldWord(m[0]), i: m.index }));
const SKIP = /^(?:toc|front|back|title|half.?title|copyright|dedication|cover|tapa|portada|contraportada|index of|contents?|table of contents|[ií]ndice|contenidos?|blank)(?:\s+(?:page|cover))?$/i;
const NUM = "one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|primer[oa]?|segund[oa]|tercer[oa]?|cuart[oa]|quint[oa]";
const LABEL = `(?:chapter|cap[ií]tulo|canto|wave|ray)[ \\t]+(?:\\d{1,3}|[ivxl]{1,7}|(?:${NUM})(?:[ -](?:${NUM}))?)`;

const UNITS = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const NAMES: Record<string, number> = {};
Object.assign(NAMES, { ninteenth: 19, nineth: 9, thirtieth: 30, fortieth: 40, fiftieth: 50 });
UNITS.forEach((w, i) => (NAMES[w] = i));
"zeroth first second third fourth fifth sixth seventh eighth ninth tenth".split(" ").forEach((w, i) => (NAMES[w] = i));
"eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth".split(" ").forEach((w, i) => (NAMES[w] = i + 11));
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

const SMALL = new Set("a an and as at but by for from in into is nor of on or the to with de del el la las los y en un una con por para que".split(" "));
/** «THE HARE KRISHNA MANTRA» → «The Hare Krishna Mantra» (what is in capitals and small letters stays) */
export function calm(s: string): string {
  const all = s.split(" ");
  const loud = (w: string) => /\p{Lu}.*\p{Lu}/u.test(w) && !/\p{Ll}/u.test(w) && !/^\P{L}*(?:[IVXLC]+|ISKCON|BBT|SB|BG|CC|(?:\p{Lu}\.)+)\P{L}*$/u.test(w);
  return all
    .map((w, i) => {
      if (!loud(w) && !(/^\p{Lu}$/u.test(w) && all.some(loud) && i)) return w;
      const low = w.toLowerCase();
      return i && SMALL.has(low.replace(/\P{L}/gu, "")) && !/[:.—–]$/.test(all[i - 1]) ? low : low.replace(/(?<![\p{L}\p{M}’'])\p{Ll}/gu, (c) => c.toUpperCase());
    })
    .join(" ");
}

/** «CHAPTER ONE - THE NATURE OF BHAKTI» → «Chapter One - The Nature of Bhakti»: all in capitals (or all small) reads badly */
export function tidyTitle(s: string): string {
  // (in a PDF's list the lines of a title come with a sign of their own between them)
  let x = s.replace(/\p{Cc}+/gu, " ").replace(/\u00ad/g, "").replace(/(?<=[\p{L}\p{N}])_(?=[\p{L}\p{N}])/gu, ": ").replace(/[*_#`]+/g, "").replace(/(?:[.…·‧][ \t]?){4,}.*$/s, "").replace(/\s+/g, " ").replace(/^[\s.,:;–—-]+|[\s.,:;–—-]+$/g, "");
  const letters = x.replace(/[^\p{L}]/gu, "");
  if (letters.length > 3 && letters === letters.toUpperCase()) x = calm(x);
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
export async function breathe() {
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

// «Thus ends the Fifth Chapter of…», «…commentary on Act One…», «…Ādi-khaṇḍa, Chapter Nine, entitled…»
const ORDINAL = "(?:twenty|thirty|forty|fifty)[ -]?(?:first|second|third|fourth|fifth|sixth|seventh|eighth|nine?th)|first|second|third|fourth|fifth|sixth|seventh|eighth|nine?th|tenth|eleventh|twelfth|(?:thir|four|fif|six|seven|eigh|nine?)teenth|(?:twen|thir|for|fif)tieth|\\d{1,3}(?:st|nd|rd|th)";
const CARDINAL = "(?:twenty|thirty|forty|fifty)(?:[ -]?(?:one|two|three|four|five|six|seven|eight|nine))?|ten|eleven|twelve|(?:thir|four|fif|six|seven|eigh|nine)teen|one|two|three|four|five|six|seven|eight|nine|\\d{1,3}(?!\\w)|[ivxl]{1,7}(?!\\w)";
const UNIT = "chapter|act|shower|wave";
const ENDED = new RegExp(`(${ORDINAL})\\s+(${UNIT})\\b|\\b(${UNIT})\\s+(${CARDINAL})(?!\\p{L})`, "iu");
const ordinalOf = (e: RegExpExecArray) => numberOf((e[1] ?? e[4]).toLowerCase().replace(/(?<=\d)(?:st|nd|rd|th)$/, ""));
// «CHAPTER FOUR Padmavati Receives a Benediction Text 1»
const HEADED = new RegExp(`^\\W{0,6}(?:(?:${UNIT})\\s+(?:${CARDINAL}|\\p{Lu}{3,})|(?:${ORDINAL})\\s+(?:${UNIT}))[\\s.:–—-]+(\\p{Lu}[^\\n]{3,150}?)[\\s.]*(?:\\n|Texts?\\b)`, "iu");
const NAMED = /(?:\b(?:entitled|named|called|describing|in the matter of)\b[\s,:]*|^\s*[-–—:]\s*)([\s\S]*)/i;

/** The title in the line that ends a chapter: «…, entitled "The Eternal Dharma"». */
function endTitle(tail: string): string {
  const x = NAMED.exec(tail)?.[1] ?? "";
  const quoted = /^[“"‘«]\s*([^”"»\n]+?)(?:[”"»]|''|\/'|\n|$)/.exec(x)?.[1];
  const t = tidyTitle(quoted ?? /^[^\n]*?(?=[.”"]?(?:\n|$)|\.["”]?\s|\s(?:Chapter|with the comment)\b|[,”"]\s*(?:which|describing)\b)/.exec(x)?.[0] ?? "");
  return /\p{L}{3}/u.test(t) ? tidyTitle(t.replace(/["“”]+|^['’‘]+|['’‘]+$/g, "").replace(/([:&])(?=\p{L})/gu, "$1 ")) : "";
}

/** the words of a text: «&» is «and», and the entries of a contents page do not count (each letter keeps its place) */
const DOTS = /(?:[.…·‧_][ \t]?){5}/;
const plain = (s: string) => words(!DOTS.test(s) ? s : s.replace(/[^\n.…·‧_]{0,160}(?:[.…·‧_][ \t]?){5,}/g, (x) => " ".repeat(x.length))).filter((x) => x.w !== "and");
/** where a title is, or all of it but its last word (one letter badly read is enough to miss it) */
const near = (text: { w: string; i: number }[], title: { w: string }[]) => {
  const c = title.length > 1 ? placeOf(text, title) : -1;
  return c < 0 && title.length > 3 ? placeOf(text, title.slice(0, -1)) : c;
};

/** A title as it is written where the chapter begins («Nitya-Dharma, Race & Caste», and not all in capitals), if it is there. */
function asWritten(text: string, title: string): string | null {
  const own = plain(title);
  const there = plain(text.slice(0, title.length + 30));
  const end = there[own.length - 1];
  // («Madhurya-Rasa» there and «MADHURA-RASA» at the end: a word may be another)
  const same = own.filter((x, i) => x.w === there[i]?.w).length;
  if (!end || end.w !== own[own.length - 1].w || same < own.length * 0.65) return null;
  const s = text.slice(there[0].i, end.i + (/^[\p{L}\p{N}\p{M}]+/u.exec(text.slice(end.i))?.[0].length ?? 0));
  return s === s.toUpperCase() || !/^\p{Lu}/u.test(s) ? null : tidyTitle(s);
}
const AFTER = /(?:^|\n)[ \t]*((?:general |verse |subject )?(?:glossary|index|bibliography|appendix)(?:[ \t]+(?:of|to)(?:[ \t]+the)?(?:[ \t]+\p{L}{3,}){1,2}|[ \t]+(?:\d{1,2}|[ivx]{1,4}|one|two|three|four))?)(?![\p{L}\d])/giu;

/** From the lines that end the chapters, in the books that only say that: «THUS ENDS THE FIRST CHAPTER OF…» (24-12-2026). */
export function fromEnds(parts: Part[]): Chapter[] {
  // where each one ends: the part, and the letter after that line
  const ends: { n: number; unit: string; title: string; k: number; to: number; first: { k: number; from: number } }[] = [];
  parts.forEach((p, k) => {
    for (const m of p.text.matchAll(/\bthus\s+ends?\b/gi)) {
      const line = p.text.slice(m.index + m[0].length, m.index + 480).split(/\bthus\s+ends?\b/i)[0].split(/\n\s*\n/)[0];
      const e = ENDED.exec(line);
      if (!e || e.index > 260) continue;
      const n = ordinalOf(e);
      const last = ends[ends.length - 1];
      if (!n || (last && !(n >= last.n && n <= last.n + 4) && !(n === 1 && last.n > 2))) continue;
      const title = endTitle(line.slice(e.index + e[0].length));
      const past = e.index + e[0].length + title.length;
      const stop = /[.!][.”"’']*(?=\s|$)/.exec(line.slice(past));
      const to = m.index + m[0].length + (stop ? past + stop.index + stop[0].length : line.length);
      const it = { n, unit: (e[2] ?? e[3]).toLowerCase(), title, k, to, first: { k, from: m.index } };
      // (the text, and then its commentary, end the same chapter)
      if (last?.n === n) ends[ends.length - 1] = { ...it, title: last.title || title, first: last.first };
      else ends.push(it);
    }
  });
  if (ends.length < 3) return [];
  // how many parts a chapter has, more or less
  const usual = (ends[ends.length - 1].k - ends[0].k) / (ends.length - 1);
  const out: Chapter[] = [];
  ends.forEach((e, i) => {
    const title = plain(e.title);
    const put = (k: number, c: number) => {
      const own = e.title ? (asWritten(parts[k].text.slice(c), e.title) ?? e.title) : tidyTitle(HEADED.exec(parts[k].text.slice(c, c + 260))?.[1] ?? "");
      out.push({ title: tidyTitle(`${e.unit} ${e.n}`) + (own ? ` — ${own}` : ""), ord: parts[k].ordinal, at: c / Math.max(1, parts[k].text.length), level: 0 });
    };
    const before = ends[i - 1];
    if (before && e.n === before.n + 1) {
      // it begins after the one before it: at its title, if it is near, or right there
      const rest = parts[before.k].text.slice(before.to);
      const c = near(plain(rest), title);
      if (c >= 0) return put(before.k, before.to + c);
      const next = before.k + 1;
      const bare = before.to + (/^[\s”"'’.,)]*/.exec(rest)?.[0].length ?? 0);
      if (next >= parts.length || next > e.first.k) return put(before.k, bare);
      if (e.title && asWritten(rest.slice(bare - before.to), e.title)) return put(before.k, bare);
      const there = parts[next].text;
      const c2 = near(plain(there), title);
      // (further on, only if it is a line of its own: notes come before it sometimes)
      if (c2 >= 0 && (c2 < 2500 || (/\n\s*$/.test(there.slice(0, c2)) && asWritten(there.slice(c2), e.title)))) return put(next, c2);
      const label = ENDED.exec(rest.slice(0, 200));
      const few = rest.replace(/[^\p{L}]/gu, "").length < 120;
      return few && !(label && ordinalOf(label) === e.n) ? put(next, 0) : put(before.k, bare);
    }
    // the first one (or one after a line that was not found): where its title, or its «Chapter One», begins to be seen
    const lo = before ? before.k : 0;
    const pages = parts.slice(lo, e.first.k + 1).map((p, j) => {
      const text = p.text.slice(0, lo + j === e.first.k ? e.first.from : undefined);
      return before && !j ? " ".repeat(before.to) + text.slice(before.to) : text;
    });
    const seen = (at: (text: string) => number) => {
      const l = pages.map((x, j) => ({ k: lo + j, c: at(x) })).filter((x) => x.c >= 0);
      const wanted = e.first.k - usual;
      return l.filter((x, j) => !j || x.k > l[j - 1].k + 3).sort((x, y) => Math.abs(x.k - wanted) - Math.abs(y.k - wanted))[0];
    };
    const own = seen((x) => near(plain(x), title)) ?? seen((x) => [...x.matchAll(new RegExp(ENDED.source, "giu"))].find((m) => ordinalOf(m) === e.n && /^\W*$/.test(x.slice(Math.max(0, x.lastIndexOf("\n", m.index)), m.index)))?.index ?? -1);
    if (own) return put(own.k, own.c);
    // …or after the pages with Roman numbers
    if (!before) for (let j = Math.min(e.first.k, 30); j > 0; j--) if (/^\W{0,6}[xvi]{2,7}\b|(?:^|\n)[xvi]{2,7}[ \t]*(?:\n|$)/.test(parts[j - 1].text)) return put(j, 0);
  });
  if (out.length < 3) return [];
  // what comes after the last one: «Glossary of Terms», «Index»
  const last = ends[ends.length - 1];
  const got = new Set<string>();
  parts.slice(last.k).forEach((p, j) => {
    for (const m of p.text.matchAll(AFTER)) {
      const title = tidyTitle(m[1]);
      if ((!j && m.index < last.to) || got.has(title.toLowerCase())) continue;
      got.add(title.toLowerCase());
      if (got.size <= 12) out.push({ title, ord: p.ordinal, at: m.index / p.text.length, level: 0 });
    }
  });
  return inOrder(out).slice(0, 400);
}

/** The chapters of a book: from the list in its PDF, from its contents page or from its own lines. */
export async function findChapters(outline: [string, number, number][], parts: Part[]): Promise<Chapter[]> {
  const inPdf = fromOutline(outline, parts);
  if (inPdf.length) return inPdf;
  const printed = await fromPrinted(parts);
  const found = printed.length ? printed : fromLines(parts);
  const ended = fromEnds(parts);
  return ended.length > found.length * 1.3 ? ended : found;
}

/** The chapter being read at a place: its number in the list, or -1 before the first. */
export function chapterAt(list: Chapter[], ord: number, at: number): number {
  let k = -1;
  for (let i = 0; i < list.length; i++) if (list[i].ord < ord || (list[i].ord === ord && list[i].at <= at + 0.002)) k = i;
  return k;
}

/** the text without the marks of the markdown, as long as it is on the page, more or less */
const drawn = (s: string) => s.replace(/^:::.*\n?/gm, "").replace(/^\s*(?:#{1,6}|>)\s+/gm, "").replace(/<[^>\n]*>|\*+/g, "").replace(/\n{2,}/g, "\n");
/** Chapters found in the text as it is written → where they are in the text as it is drawn, with their first words. */
export function settle(list: Chapter[], parts: Part[]): Chapter[] {
  const by = new Map(parts.map((p) => [p.ordinal, p.text]));
  return list.map((c) => {
    const text = by.get(c.ord) ?? "";
    // (half a letter more: the division and the multiplication may leave it one short)
    const i = Math.floor(c.at * text.length + 0.5);
    const said = drawn(text.slice(i, i + 160)).trim().split("\n")[0].slice(0, 48).trim();
    return { ...c, at: drawn(text.slice(0, i)).length / Math.max(1, drawn(text).length), ...(said.length > 3 ? { said } : {}) };
  });
}
/** Where those first words are in the text of a part, the nearest to where they should be; -1 if they are not near. */
export function saidNear(text: string, said: string, about: number): number {
  let best = -1;
  for (let i = text.indexOf(said); i >= 0; i = text.indexOf(said, i + 1)) if (best < 0 || Math.abs(i - about) < Math.abs(best - about)) best = i;
  return best >= 0 && Math.abs(best - about) <= Math.max(400, text.length * 0.08) ? best : -1;
}

/** The letters of the page that are the title of a chapter, the nearest to where it begins, to mark them there (31-12-2026, Whisper: «no deja claro
 *  dónde»): in many books it is in the middle of a paragraph. Its words may be written otherwise («CHAPTER THREE», «Chapter 3»), and one or two
 *  may be missing. Null: they are not there. */
export function titleNear(text: string, title: string, about: number): [number, number] | null {
  const from = Math.max(0, about - 300);
  const there = words(text.slice(from, about + 900));
  const own = words(title);
  const same = (a: string, b: string) => a === b || (numberOf(a) > 0 && numberOf(a) === numberOf(b));
  let best: { score: number; a: number; b: number } | null = null;
  for (let k = 0; k < there.length; k++) {
    let got = 0, last = -1, t = k;
    for (let j = 0; j < own.length; j++) {
      // (a word more in the text is passed over)
      const n = [t, t + 1].find((x) => there[x] && same(there[x].w, own[j].w));
      if (n === undefined || (!got && n !== k)) continue;
      got++;
      last = n;
      t = n + 1;
    }
    if (last < 0 || got < Math.max(1, own.length * 0.6)) continue;
    const a = from + there[k].i, end = from + there[last].i;
    const score = got / own.length - Math.abs(a - about) / 3000;
    if (!best || score > best.score) best = { score, a, b: end + (/^[\p{L}\p{N}\p{M}]+/u.exec(text.slice(end))?.[0].length ?? 0) };
  }
  return best && [best.a, best.b];
}

/** Goes up when they are looked for in a better way: what was kept before is looked for again. */
const FINDER = 3;
export const keepChapters = (list: Chapter[]) => JSON.stringify({ v: FINDER, list });
/** What is kept in the database, read back (null: there is none, or it was found in an older way). */
export function readChapters(json: string | null): Chapter[] | null {
  try {
    const x = JSON.parse(json ?? "null") as { v?: number; list?: unknown } | null;
    if (x?.v !== FINDER || !Array.isArray(x.list)) return null;
    return x.list.filter((c): c is Chapter => typeof c?.title === "string" && typeof c.ord === "number" && typeof c.at === "number");
  } catch {
    return null;
  }
}
