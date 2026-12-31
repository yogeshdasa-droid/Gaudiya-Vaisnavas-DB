import { describe, expect, it } from "vitest";
import type { WordEntry } from "./api";
import { firstSenses, termOf, wordIn } from "./dictionary";

const word = (...meanings: string[]): WordEntry => ({ word: "kṛṣṇaḥ", rank: 1, uses: meanings.length, more: 0, senses: meanings.map((meaning) => ({ meaning, uses: 1, places: [] })) });

describe("the dictionary", () => {
  it("a word in one line: three meanings that are not one inside another", () => {
    expect(firstSenses(word("Kṛṣṇa", "Lord Kṛṣṇa", "the Supreme Lord", "black", "dark"))).toBe("Kṛṣṇa · the Supreme Lord · black");
    expect(firstSenses(word("attachment"))).toBe("attachment");
  });
  it("the word that was looked up, where it is in the verse", () => {
    const seen = (line: string, word: string) => wordIn(line, word).map(([a, b]) => line.slice(a, b));
    expect(seen("dadarśa talpe 'gnim ivāhitaṁ bhasi", "bhasi")).toEqual(["bhasi"]);
    // (joined to another; a word of several; a short one is not looked for inside the others)
    expect(seen("dadarśa talpe 'gnim ivāhitaṁ bhasi", "āhitam")).toEqual(["ivāhitaṁ"]);
    expect(seen("nija-uru-tejasam", "uru-tejasam")).toEqual(["uru-tejasam"]);
    expect(seen("bāla-grahas tatra", "ta")).toEqual([]);
    expect(seen("bāla-grahas tatra", "")).toEqual([]);
  });
  it("the word of a glossary, to be found in its text with or without its marks", () => {
    expect(termOf("Adhirūḍha-bhāva, adhirūḍha-mahābhāva")).toEqual([{ words: ["adhirudha", "bhava"], prefix: false }]);
    expect(termOf("—")).toEqual([]);
  });
});
