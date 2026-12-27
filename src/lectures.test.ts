import { describe, expect, it } from "vitest";
import type { DocListItem } from "./api";
import { around, findLectures, groupsOf, lecturesOf, looseTexts, nearDay, readTitle, yearsOf } from "./lectures";

const doc = (id: number, year: string, title: string) => ({ id, title, dir: year ? `Lectures Gurudeva/${year}` : "Lectures Gurudeva" }) as DocListItem;
const docs = [
  doc(1, "2001", "2001-02-17 · On Renunciation"),
  doc(2, "2001", "2001-02-06 · Nityānanda Trayodaśī- (Pm)"),
  doc(3, "2001", "2001-02-06 · Nityānanda Trayodaśī- (Am)"),
  doc(4, "2001", "2001-02-06 · Nityānanda Trayodaśī- (Noon)"),
  doc(5, "2002", "2002-01-03 · Śrī Rādhā"),
  doc(6, "", "Source of Inspiration — Daily Quotes"),
  doc(7, "1992", "1992 · May-How To Be Kṛṣṇa Conscious While Sick (part 2)"),
  doc(8, "1992", "1992 · May-Nectar Of The Month (part 1)"),
  doc(9, "1992", "1992 · Unconventional Teachers"),
  doc(10, "1992", "1992-09-02 · Śrī Guru"),
  doc(11, "1930–1977", "1966-07-05 · A Letter"),
  { id: 12, title: "2001-02-17 · A book", dir: "Libros/X" } as DocListItem,
];
const all = lecturesOf(docs);
const ids = (l: { id: number }[]) => l.map((x) => x.id);

describe("the written lectures", () => {
  it("the date and the name, also when the month is in the name", () => {
    expect(readTitle("2001-02-17 · On Renunciation")).toEqual({ date: "2001-02-17", name: "On Renunciation" });
    expect(readTitle("1992 · May-Nectar Of The Month (part 1)")).toEqual({ date: "1992-05", name: "Nectar Of The Month (part 1)" });
    expect(readTitle("1992 · Self-Surrender")).toEqual({ date: "1992", name: "Self-Surrender" });
    expect(readTitle("Daily Quotes")).toEqual({ date: "", name: "Daily Quotes" });
  });
  it("go by their date; in a day by the hour, without a day by the part, without a month at the end of the year", () => {
    expect(ids(all)).toEqual([11, 8, 7, 10, 9, 3, 4, 2, 1, 5]);
    expect(looseTexts(docs).map((d) => d.id)).toEqual([6]);
    expect(yearsOf(all)).toEqual([{ year: "1930–1977", n: 1 }, { year: "1992", n: 4 }, { year: "2001", n: 4 }, { year: "2002", n: 1 }]);
  });
  it("the one before and the one after, from a year to another; none at the ends, nor for a text that is not one", () => {
    const at = (id: number) => { const x = around(all, id); return [x.prev?.id, x.next?.id]; };
    expect(at(1)).toEqual([2, 5]);
    expect(at(11)).toEqual([undefined, 8]);
    expect(at(5)).toEqual([1, undefined]);
    expect(at(6)).toEqual([undefined, undefined]);
  });
  it("in groups by month or by year", () => {
    expect(groupsOf(all.filter((l) => l.year === "1992"), "month").map((g) => [g.key, ids(g.list)])).toEqual([["1992-05", [8, 7]], ["1992-09", [10]], ["", [9]]]);
    expect(groupsOf(all, "year").map((g) => g.key)).toEqual(["1966", "1992", "2001", "2002"]);
  });
  it("found by the beginning of the words, without their accents, and by the date", () => {
    expect(ids(findLectures(all, "nityananda pm"))).toEqual([2]);
    expect(ids(findLectures(all, "radha"))).toEqual([5]);
    expect(ids(findLectures(all, "2001 renun"))).toEqual([1]);
    expect(findLectures(all, "  ")).toEqual([]);
  });
  it("of these days in other years, the nearest first, also from December to January", () => {
    expect(nearDay(all, "02-07", 3).map((x) => [x.l.id, x.off])).toEqual([[3, -1], [4, -1], [2, -1]]);
    expect(nearDay(all, "12-31", 3).map((x) => [x.l.id, x.off])).toEqual([[5, 3]]);
  });
});
