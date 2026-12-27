import { describe, expect, it } from "vitest";
import { findQuote, linesAt, nthOf, underlineOver, type Underlined } from "./quotes";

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

describe("underlining over what is underlined", () => {
  const T = "kurvan mañju latā-bharasya ca sadā rāmāvalī-maṇḍanam";
  const at = (s: string): [number, number] => [T.indexOf(s), T.indexOf(s) + s.length];
  const line = (id: number, quote: string, colour: string, note = ""): Underlined => ({ id, quote, nth: 0, colour, note });

  it("nothing there: a new line", () => {
    expect(underlineOver(T, at("mañju latā"), [line(1, "maṇḍanam", "pink")], "pink")).toEqual({ quote: "mañju latā", nth: 0, id: null, note: "", gone: [] });
  });
  it("the same words again: the same line, and those that were repeated go", () => {
    const three = [1, 2, 3].map((i) => line(i, "kurvan mañju latā", "pink", i === 2 ? "nota" : ""));
    expect(underlineOver(T, at("kurvan mañju latā"), three, "pink")).toEqual({ quote: "kurvan mañju latā", nth: 0, id: 2, note: "nota", gone: [1, 3] });
  });
  it("the same words in another colour: it changes", () => {
    expect(underlineOver(T, at("mañju latā"), [line(1, "mañju latā", "pink", "nota")], "blue")).toMatchObject({ id: 1, note: "nota", gone: [] });
  });
  it("a piece of a line of the same colour: it is there already", () => {
    expect(underlineOver(T, at("mañju"), [line(1, "kurvan mañju latā", "pink")], "pink")).toMatchObject({ quote: "kurvan mañju latā", id: 1, gone: [] });
  });
  it("a longer piece, or one that goes on: one line, with the notes of both", () => {
    const two = [line(1, "kurvan mañju", "pink", "una"), line(2, "sadā rāmāvalī", "pink", "otra")];
    expect(underlineOver(T, at("mañju latā-bharasya ca sadā"), two, "pink")).toEqual({ quote: "kurvan mañju latā-bharasya ca sadā rāmāvalī", nth: 0, id: null, note: "una\n\notra", gone: [1, 2] });
  });
  it("a word inside a line of another colour: one more line; and a line whole inside: it goes", () => {
    expect(underlineOver(T, at("mañju"), [line(1, "kurvan mañju latā", "yellow")], "pink")).toMatchObject({ quote: "mañju", id: null, gone: [] });
    expect(underlineOver(T, at("kurvan mañju latā"), [line(1, "mañju", "yellow", "nota")], "pink")).toMatchObject({ id: null, note: "nota", gone: [1] });
  });
  it("those of another colour that are in the line that grows stay", () => {
    const l = [line(1, "kurvan mañju latā-bharasya", "pink"), line(2, "kurvan", "yellow")];
    expect(underlineOver(T, at("latā-bharasya ca"), l, "pink")).toMatchObject({ quote: "kurvan mañju latā-bharasya ca", gone: [1] });
  });
  it("the ones that a piece touches, to take them away", () => {
    const l = [line(1, "kurvan mañju", "pink"), line(2, "sadā", "blue"), line(3, "no está", "blue")];
    expect(linesAt(T, at("mañju latā"), l).map((x) => x.id)).toEqual([1]);
    expect(linesAt(T, at("latā-bharasya"), l)).toEqual([]);
    expect(linesAt(T, [0, T.length], l).map((x) => x.id)).toEqual([1, 2]);
  });
});
