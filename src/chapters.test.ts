import { describe, expect, it } from "vitest";
import { byPages, chapterAt, findChapters, fromEnds, fromLines, fromOutline, fromPrinted, keepChapters, numberOf, pagesOf, Part, readChapters, tidyTitle } from "./chapters";

const part = (ordinal: number, a: number, b: number, text: string): Part => ({ ordinal, heading: `pp. ${a}–${b}`, text });
const FILL = "words of the book that say one thing and another ".repeat(12);

describe("the chapters of a book kept by pages", () => {
  it("its parts are only pages", () => {
    expect(pagesOf("pp. 73–78")).toEqual([73, 78]);
    expect(pagesOf("p. 4")).toEqual([4, 4]);
    expect(pagesOf("Chapter 1")).toBeNull();
    expect(byPages(Array.from({ length: 12 }, (_, i) => ({ heading: `pp. ${i}–${i}` })))).toBe(true);
    expect(byPages([{ heading: "pp. 1–2" }])).toBe(false);
  });
  it("numbers, in figures and in words", () => {
    expect(["7", "XIV", "twenty-one", "tercero", "nothing"].map(numberOf)).toEqual([7, 14, 21, 3, 0]);
  });
  it("titles in capitals are put in small letters", () => {
    expect(tidyTitle("**THE NATURE OF BHAKTI** . . . . . 12")).toBe("The nature of bhakti");
    expect(tidyTitle("Śrī Guru")).toBe("Śrī Guru");
    expect(tidyTitle("1 Nāyaka-bheda_Different Types\rof\u0003He\u00adroes")).toBe("1 Nāyaka-bheda: Different Types of Heroes");
  });
  it("from the list inside the PDF: where the title is on its page", () => {
    const parts = [part(0, 1, 6, FILL), part(1, 7, 12, `${FILL}The Way of Bhakti ${FILL}`), part(2, 13, 18, FILL)];
    const l = fromOutline([["Cover", 1, 0], ["First Steps", 2, 0], ["The Way of Bhakti", 10, 0], ["The End", 13, 0]], parts);
    expect(l.map((c) => [c.title, c.ord])).toEqual([["First Steps", 0], ["The Way of Bhakti", 1], ["The End", 2]]);
    expect(l[1].at).toBeGreaterThan(0.45);
    expect(l[1].at).toBeLessThan(0.52);
  });
  it("a list of files, or with its letters broken, is not a contents list", () => {
    const parts = [part(0, 1, 6, FILL), part(1, 7, 12, FILL)];
    expect(fromOutline(["TLC-01", "TLC-02 fix", "p0003.tif", "a", "b, c"].map((t, i) => [t, i + 1, 0]), parts)).toEqual([]);
    expect(fromOutline(["El origen del Ratha-y€tr€", "La danza", "El propio Señor", "Las glorias"].map((t, i) => [t, i + 1, 0]), parts)).toEqual([]);
    expect(fromOutline(["Verse One", "The Holy Name", "Canto 2", "ISKCON"].map((t, i) => [t, i + 1, 0]), parts)).toHaveLength(4);
  });
  it("from the contents page printed in the book, whose pages are not those of the PDF", async () => {
    const names = ["Holy Name", "Pure Devotion", "Eternal Service", "Final Mercy"];
    const contents = names.map((n, i) => `${n} . . . . . . ${1 + i * 6}`).join("\n");
    const parts = [part(0, 1, 6, contents), ...names.map((n, i) => part(i + 1, 7 + i * 6, 12 + i * 6, `${n}\n${FILL}`))];
    const l = await fromPrinted(parts);
    expect(l.map((c) => [c.title, c.ord, c.at])).toEqual(names.map((n, i) => [n, i + 1, 0]));
  });
  it("an entry that drags the name of a division: from its own «Chapter»", async () => {
    const names = ["Holy Name", "Pure Devotion", "Eternal Service", "Final Mercy"];
    const contents = names.map((n, i) => `${i === 2 ? "SECOND DIVISION The Fundamentals " : ""}Chapter ${i + 1} ${n} . . . . . . ${1 + i * 6}`).join(" ");
    const parts = [part(0, 1, 6, contents), ...names.map((n, i) => part(i + 1, 7 + i * 6, 12 + i * 6, `${n}\n${FILL}`))];
    expect((await fromPrinted(parts)).map((c) => c.title)).toEqual(names.map((n, i) => `Chapter ${i + 1} ${n}`));
  });
  it("from its «Chapter One» lines, once for each", () => {
    const parts = ["One", "Two", "Three"].map((n, i) => part(i, i * 6 + 1, i * 6 + 6, `CHAPTER ${n.toUpperCase()} THE GREAT JOURNEY\n${FILL}\nChapter ${n}\n${FILL}`));
    expect(fromLines(parts).map((c) => c.title)).toEqual(["Chapter one — The great journey", "Chapter two — The great journey", "Chapter three — The great journey"]);
  });
  it("from the lines that end them, when there is nothing else", async () => {
    const end = (n: string, title: string) => `THUS ENDS THE ${n} CHAPTER OF JAIVA-DHARMA, ENTITLED "${title.toUpperCase()}"`;
    const parts = [
      part(0, 1, 6, `Preface\n\n${FILL}`),
      part(1, 7, 12, `The Eternal & Temporary Dharmas\n\n${FILL}\n\n${FILL}`),
      part(2, 13, 18, `${FILL}\n\n${end("FIRST", "The Eternal and Temporary Dharmas")}\n\nThe Holy Name\n\n${FILL}`),
      part(3, 19, 24, `${FILL}\n\n${end("SECOND", "The Holy Name")}`),
      part(4, 25, 30, `Race & Caste\n\n${FILL} ${end("THIRD", "Race & Caste")}\n\nGlossary of Terms\n\n${FILL}`),
    ];
    const l = fromEnds(parts);
    expect(l.map((c) => [c.title, c.ord])).toEqual([
      ["Chapter 1 — The Eternal & Temporary Dharmas", 1],
      ["Chapter 2 — The Holy Name", 2],
      ["Chapter 3 — Race & Caste", 4],
      ["Glossary of Terms", 4],
    ]);
    expect([l[0].at, l[2].at]).toEqual([0, 0]);
    expect(await findChapters([], parts)).toEqual(l);
    expect(fromEnds(parts.slice(0, 3))).toEqual([]);
  });
  it("a chapter that ends twice (the text and its commentary), and one whose end is not found", () => {
    const parts = ["first", "second", "fourth", "fifth"].map((n, i) =>
      part(i, i * 6 + 1, i * 6 + 6, `${n[0].toUpperCase() + n.slice(1)} chapter\n\n${FILL}\n\nThus ends the bhāvānuvāda of the ${n} chapter.\n\n${FILL}\n\nThus ends the commentary on the ${n} chapter of the Tenth Canto.`),
    );
    expect(fromEnds(parts).map((c) => [c.title, c.ord, Math.round(c.at)])).toEqual([["Chapter 1", 0, 0], ["Chapter 2", 1, 0], ["Chapter 4", 2, 0], ["Chapter 5", 3, 0]]);
  });
  it("the one being read", () => {
    const l = [
      { title: "a", ord: 0, at: 0.5, level: 0 },
      { title: "b", ord: 3, at: 0, level: 0 },
    ];
    expect([chapterAt(l, 0, 0.1), chapterAt(l, 0, 0.5), chapterAt(l, 2, 0.9), chapterAt(l, 3, 0)]).toEqual([-1, 0, 0, 1]);
  });
  it("what was written down; anything odd: none", () => {
    expect(readChapters(null)).toBeNull();
    expect(readChapters("{")).toBeNull();
    const kept = [{ title: "a", ord: 1, at: 0, level: 0 }];
    expect(readChapters(keepChapters(kept))).toEqual(kept);
    expect(readChapters(keepChapters([...kept, { x: 1 } as never]))).toEqual(kept);
    // (found in an older way: they are looked for again)
    expect(readChapters(JSON.stringify(kept))).toBeNull();
  });
});
