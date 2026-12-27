// Śrīla Gurudeva's written lectures («Charlas escritas») one after another, by their date: the list beside the text, the
// one before and the one after (Whisper, 27-12-2026: «after I select a lecture it does not take me back… maybe the next or
// the previous… next to the kindle there is space for the list»).
import type { DocListItem } from "./api";
import { foldName } from "./fold";

/** their folder of the library, with one more inside per year */
export const LECTURES = "Lectures Gurudeva";

export interface Lecture {
  id: number;
  /** as the text is called: «2001-02-17 · On Renunciation» */
  title: string;
  /** without its date */
  name: string;
  /** «2001-02-17», «1999-08» or «1997» */
  date: string;
  /** its folder: «2001», or «1930–1977» */
  year: string;
}

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

/** the date and the name of a lecture, from its title; the month is sometimes in the name: «1992 · May-Nectar Of The Month» */
export function readTitle(title: string): { date: string; name: string } {
  const m = title.match(/^(\d{4}(?:-\d{2}){0,2})\s*·\s*(.+)$/);
  if (!m) return { date: "", name: title };
  const [, date, name] = m;
  const month = date.length === 4 ? name.match(/^([A-Z][a-z]+)-(?=\S)/) : null;
  const n = month ? MONTHS.indexOf(month[1].toLowerCase()) : -1;
  return n < 0 ? { date, name } : { date: `${date}-${String(n + 1).padStart(2, "0")}`, name: name.slice(month![0].length) };
}

/** the hour of the day it says («(Am)», «(Noon)», «(Pm)»), to put in order the ones of one day */
const hourOf = (name: string) => (/\((?:am|morning)\)|^am\b/i.test(name) ? 0 : /\(noon\)/i.test(name) ? 1 : /\((?:pm|evening)\)/i.test(name) ? 3 : 2);
const partOf = (name: string) => +(name.match(/\(part (\d+)\)/i)?.[1] ?? 99);

/** The lectures from the first to the last. The ones that only say their year go at its end, by their parts. */
export function lecturesOf(docs: DocListItem[]): Lecture[] {
  const all = docs.flatMap((d) => {
    const [root, year] = d.dir.split("/");
    if (root !== LECTURES || !year) return [];
    const { date, name } = readTitle(d.title);
    const sort = date.length === 4 ? `${date}-99` : date || `${year.slice(0, 4)}-99`;
    // (in a day, by the hour; without a day, by the part)
    return [{ l: { id: d.id, title: d.title, name, date: date || year.slice(0, 4), year }, sort, n: date.length === 10 ? hourOf(name) : partOf(name) }];
  });
  return all
    .sort((a, b) => a.l.year.localeCompare(b.l.year) || a.sort.localeCompare(b.sort) || a.n - b.n || a.l.name.localeCompare(b.l.name, undefined, { numeric: true, sensitivity: "base" }))
    .map((x) => x.l);
}

/** the texts of the collection that are of no year («Daily Quotes») */
export const looseTexts = (docs: DocListItem[]) => docs.filter((d) => d.dir === LECTURES);

/** the years there are, with how many lectures each has */
export function yearsOf(all: Lecture[]): { year: string; n: number }[] {
  const m = new Map<string, number>();
  for (const l of all) m.set(l.year, (m.get(l.year) ?? 0) + 1);
  return [...m].map(([year, n]) => ({ year, n }));
}

/** the one before and the one after, also from a year to another */
export function around(all: Lecture[], id: number): { prev?: Lecture; next?: Lecture } {
  const i = all.findIndex((l) => l.id === id);
  return i < 0 ? {} : { prev: all[i - 1], next: all[i + 1] };
}

/** the lectures in groups: of a year by its months («2001-02»; «» the ones without month), of several years by years */
export function groupsOf(list: Lecture[], by: "month" | "year"): { key: string; list: Lecture[] }[] {
  const out: { key: string; list: Lecture[] }[] = [];
  for (const l of list) {
    const key = by === "year" ? l.date.slice(0, 4) : l.date.slice(0, 7).length === 7 ? l.date.slice(0, 7) : "";
    const last = out[out.length - 1];
    if (last?.key === key) last.list.push(l);
    else out.push({ key, list: [l] });
  }
  return out;
}

/** the ones whose title or date has all these words, by their beginning: «radha 2001», «2001-02» */
export function findLectures(all: Lecture[], typed: string): Lecture[] {
  const words = foldName(typed).split(" ").filter(Boolean);
  if (!words.length) return [];
  return all.filter((l) => {
    const hay = ` ${foldName(`${l.title} ${l.year}`)}`;
    return words.every((w) => hay.includes(` ${w}`));
  });
}

/** the ones of these days of the year, the nearest first: `day` «12-27», and how many days away at most */
export function nearDay(all: Lecture[], day: string, most: number): { l: Lecture; off: number }[] {
  const at = (md: string) => Date.UTC(2001, +md.slice(0, 2) - 1, +md.slice(3)) / 86400000;
  const here = at(day);
  return all
    .flatMap((l) => {
      if (l.date.length !== 10) return [];
      let off = at(l.date.slice(5)) - here;
      if (off > 182) off -= 365;
      if (off < -182) off += 365;
      return Math.abs(off) <= most ? [{ l, off }] : [];
    })
    .sort((a, b) => Math.abs(a.off) - Math.abs(b.off) || a.off - b.off || a.l.date.localeCompare(b.l.date));
}

/** the lectures read to their end, and when (kept with the preferences, so it goes in the copies) */
export const READ_PREF = "lecturesRead";
export type ReadOnes = Record<string, number>;
