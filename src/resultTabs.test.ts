import { describe, expect, it } from "vitest";
import { inTab, RESULT_TABS, tabCounts, tabScope } from "./resultTabs";

const facets = [
  { name: "Libros", count: 40 },
  { name: "Lectures Gurudeva", count: 12 },
  { name: "Anthology", count: 5 },
  { name: "Versos", count: 300 },
  { name: "Fichas", count: 3 },
];
const none = { persons: 0, verses: 0, versesByRef: false, places: 0, recordings: 0 };

describe("the tabs of the results", () => {
  it("puts each collection in one tab, and all but the verses in the first", () => {
    for (const { name } of facets) expect([name, RESULT_TABS.filter((t) => (t === "talks" || t === "texts") && inTab(t, name)).length]).toEqual([name, name === "Versos" ? 0 : 1]);
    expect(facets.filter((f) => inTab("all", f.name)).map((f) => f.name)).toEqual(["Libros", "Lectures Gurudeva", "Anthology", "Fichas"]);
  });
  it("lets the verses in when their collection is the one chosen", () => {
    expect(tabScope("all", ["Versos"]).skip).toEqual([]);
    expect(tabScope("all", []).skip).toEqual(["Versos"]);
  });
  it("counts the recordings with the lectures, and the verses of the books when there are more than are shown", () => {
    expect(tabCounts(facets, { ...none, persons: 2, verses: 80, recordings: 7 })).toEqual({ all: null, persons: 2, talks: 24, verses: 300, places: 0, texts: 43 });
    expect(tabCounts(facets, { ...none, verses: 1, versesByRef: true }).verses).toBe(1);
  });
});
