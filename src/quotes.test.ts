import { describe, expect, it } from "vitest";
import { findQuote, nthOf } from "./quotes";

const TEXT = "Hare Kṛṣṇa, said he. Hare Kṛṣṇa, said she.\nAnd they went home.";

describe("what was underlined, found again", () => {
  it("the same words, the first time or the second", () => {
    const second = TEXT.lastIndexOf("Hare");
    expect(nthOf(TEXT, "Hare Kṛṣṇa", second)).toBe(1);
    expect(findQuote(TEXT, "Hare Kṛṣṇa", 0)).toEqual([0, 10]);
    expect(findQuote(TEXT, "Hare Kṛṣṇa", 1)).toEqual([second, second + 10]);
  });
  it("one of them has been taken away: the last there is", () => {
    expect(findQuote("Hare Kṛṣṇa.", "Hare Kṛṣṇa", 3)).toEqual([0, 10]);
  });
  it("written otherwise since (signs, line breaks, commas): by its words", () => {
    const t = "**Hare** Kṛṣṇa — said\nhe";
    const at = findQuote(t, "Hare Kṛṣṇa, said he")!;
    expect(t.slice(...at)).toBe("Hare** Kṛṣṇa — said\nhe");
  });
  it("not there", () => {
    expect(findQuote(TEXT, "Rādhārāṇī")).toBeNull();
    expect(findQuote(TEXT, "  ")).toBeNull();
    expect(findQuote(TEXT, "—")).toBeNull();
  });
});
