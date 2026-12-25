// The sums of the reader by pages (24-12-2026): on which screen a letter is, how much of the text is read, which page of
// the paper book it is and how long there is left.
import type { TocEntry } from "./api";
import { pagesOf } from "./chapters";

/** the screen something is on: `x` from the beginning of the text, `step` the width of a screen */
export const pageOf = (x: number, step: number) => Math.max(0, Math.floor((x + 1) / Math.max(1, step)));

/** how much of the whole text is before a place: the part, and how far into it (0–1) */
export function readUpTo(toc: Pick<TocEntry, "size">[], ord: number, frac: number): number {
  const total = toc.reduce((n, e) => n + (e.size || 1), 0);
  if (!total) return 0;
  let before = 0;
  for (let i = 0; i < Math.min(ord, toc.length); i++) before += toc[i].size || 1;
  return Math.min(1, (before + Math.min(1, Math.max(0, frac)) * (toc[ord]?.size || 0)) / total);
}

/** the page of the paper book: of a part «pp. 73–78», by how far into it; and the last page of the book */
export function paperPage(toc: Pick<TocEntry, "heading">[], ord: number, frac: number): { page: number; of: number } | null {
  const g = pagesOf(toc[ord]?.heading);
  if (!g) return null;
  const last = toc.reduce((n, e) => Math.max(n, pagesOf(e.heading)?.[1] ?? 0), 0);
  return { page: Math.min(g[1], g[0] + Math.floor(Math.min(0.999, Math.max(0, frac)) * (g[1] - g[0] + 1))), of: last };
}

/** The part a page of the paper book is in, and how far into it; null in the books that are not kept by pages. */
export function placeOfPage(toc: Pick<TocEntry, "heading">[], page: number): { ord: number; frac: number } | null {
  for (let ord = 0; ord < toc.length; ord++) {
    const g = pagesOf(toc[ord].heading);
    if (g && page >= g[0] && page <= g[1]) return { ord, frac: (page - g[0]) / (g[1] - g[0] + 1) };
  }
  return null;
}

/** the minutes to read so many letters (about 200 words a minute; the letters with signs count for more than one) */
export const minutesFor = (bytes: number) => Math.round(bytes / 1250);

/** Parts that are only so many pages, or very short ones, go on one after the other; true chapters begin on a new page. */
export function flows(toc: Pick<TocEntry, "heading" | "size">[]): boolean {
  if (toc.length < 2) return true;
  if (toc.filter((e) => pagesOf(e.heading)).length > toc.length / 2) return true;
  return toc.reduce((n, e) => n + e.size, 0) / toc.length < 2500;
}

/** Is a part only the next piece of the one before: «Rg Veda (2)», or the running title of the page once more? */
export function goesOn(heading: string | null | undefined, before: string | null | undefined): boolean {
  const own = (s: string | null | undefined) => (s ?? "").replace(/\s*\(\d{1,3}\)$/, "").trim();
  return !own(heading) || own(heading) === own(before);
}
/** Does a part begin a page, after the one before it? Not if it goes on, nor if a sentence was cut in two there. */
export function beginsPage(s: { heading: string | null; text: string }, before: { heading: string | null; text: string }): boolean {
  if (goesOn(s.heading, before.heading)) return false;
  const end = before.text.slice(-90).replace(/<[^>]*>/g, "").replace(/[\s*_>#]+$/, "");
  const start = s.text.slice(0, 400).replace(/^\s*#[^\n]*/, "").replace(/<[^>]*>/g, "").replace(/^[\s*_>#]+/, "");
  return !(/[\p{Ll},]$/u.test(end) && /^\p{Ll}/u.test(start));
}

/** Which way a click on the page goes: at the sides, it turns it. */
export const sideOf = (x: number, width: number): "back" | "on" | null => (x < width * 0.18 ? "back" : x > width * 0.82 ? "on" : null);
