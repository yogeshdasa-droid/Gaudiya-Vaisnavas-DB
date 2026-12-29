import { describe, expect, it } from "vitest";
import type { WordEntry } from "./api";
import { firstSenses, termOf } from "./dictionary";

const word = (...meanings: string[]): WordEntry => ({ word: "kṛṣṇaḥ", rank: 1, uses: meanings.length, more: 0, senses: meanings.map((meaning) => ({ meaning, uses: 1, places: [] })) });

describe("the dictionary", () => {
  it("a word in one line: three meanings that are not one inside another", () => {
    expect(firstSenses(word("Kṛṣṇa", "Lord Kṛṣṇa", "the Supreme Lord", "black", "dark"))).toBe("Kṛṣṇa · the Supreme Lord · black");
    expect(firstSenses(word("attachment"))).toBe("attachment");
  });
  it("the word of a glossary, to be found in its text with or without its marks", () => {
    expect(termOf("Adhirūḍha-bhāva, adhirūḍha-mahābhāva")).toEqual([{ words: ["adhirudha", "bhava"], prefix: false }]);
    expect(termOf("—")).toEqual([]);
  });
});
