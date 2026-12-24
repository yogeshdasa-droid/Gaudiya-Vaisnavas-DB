import { describe, expect, it } from "vitest";
import { inLines, lineWords, Measure } from "./boxText";

const ten: Measure = (s) => s.length * 10;
describe("words on the lines", () => {
  it("a narrow drawing grows for its words; in a full one, the last word is cut where it ends", () => {
    const narrow = lineWords([{ x: 100, text: "according to" }], 150, 1000, ten);
    expect(narrow.width).toBe(238);
    expect(narrow.cut(100, "according to")).toBe("according to");
    const full = lineWords([{ x: 100, text: "according to" }], 150, 180, ten);
    expect(full.width).toBe(180);
    expect(full.cut(100, "according to")).toBe("accor…");
    expect(lineWords([], 150, 1000, ten).width).toBe(150);
  });
});
describe("names in boxes", () => {
  it("a short name in one line, a long one whole in two or three", () => {
    expect(inLines("Lokanātha", 200, 13, ten)).toEqual(["Lokanātha"]);
    expect(inLines("Śrīla Bhaktivedānta Nārāyaṇa Gosvāmī Mahārāja", 200, 13, ten)).toEqual(["Śrīla Bhaktivedānta", "Nārāyaṇa Gosvāmī", "Mahārāja"]);
  });
  it("breaks after a hyphen, without a space there", () => {
    expect(inLines("Kṛṣṇa-dvaipāyana Vyāsa", 120, 13, ten)).toEqual(["Kṛṣṇa-", "dvaipāyana", "Vyāsa"]);
    expect(inLines("Rādhā-kānta", 200, 13, ten)).toEqual(["Rādhā-kānta"]);
  });
  it("only what does not fit in the last line is cut, and a word wider than the box is broken", () => {
    const cut = inLines("uno dos tres cuatro cinco", 60, 13, ten, 2);
    expect(cut).toHaveLength(2);
    expect(cut[1].endsWith("…")).toBe(true);
    for (const l of inLines("abcdefghijklmnop", 50, 13, ten, 9)) expect(l.length).toBeLessThanOrEqual(5);
  });
});
