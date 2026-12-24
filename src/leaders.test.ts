import { describe, expect, it } from "vitest";
import { entriesOf, hasLeaders } from "./leaders";

const cut = (text: string, breaks?: number[]) => entriesOf(text, breaks).map((e) => [text.slice(e.a, e.dots).trim(), text.slice(e.page, e.b)]);

describe("the contents pages printed in the books", () => {
  it("one entry after another in the same paragraph", () => {
    expect(cut("July 11 - before the walk............269 July 11 - morning walk . . . . . . 270 Preface ........ xxiii")).toEqual([
      ["July 11 - before the walk", "269"],
      ["July 11 - morning walk", "270"],
      ["Preface", "xxiii"],
    ]);
  });
  it("the lines before the title stay as they are", () => {
    const text = "Part OneThe Killing of Sankhacuda.......10";
    expect(cut(text, [8])).toEqual([["The Killing of Sankhacuda", "10"]]);
    // (the dots alone in the next line are still those of that title)
    expect(cut("The Glories.......10", [11])).toEqual([["The Glories", "10"]]);
  });
  it("an index, with several pages", () => {
    expect(cut("Agradvīpa ........ 12, 45, 101-103 Ambikā ........ 7")).toEqual([
      ["Agradvīpa", "12, 45, 101-103"],
      ["Ambikā", "7"],
    ]);
  });
  it("a sentence that trails off is not a contents page", () => {
    expect(hasLeaders("He waited..... 5 days. And then..... I went.")).toBe(false);
    expect(hasLeaders("One ..... 1 Two ..... 2 Three ..... 3")).toBe(true);
  });
});
