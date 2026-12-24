import { describe, expect, it } from "vitest";
import { beginsPage, flows, goesOn, minutesFor, pageOf, paperPage, readUpTo, sideOf } from "./pages";

const part = (heading: string | null, size = 100) => ({ heading, size });
const BOOK = [part("pp. 1–6"), part("pp. 7–12"), part("pp. 13–18", 200)];

describe("the reader by pages", () => {
  it("on which screen something is", () => {
    expect(pageOf(46, 800)).toBe(0);
    expect(pageOf(799.6, 800)).toBe(1); // (a rounding of the browser)
    expect(pageOf(1646, 800)).toBe(2);
    expect(pageOf(-3, 800)).toBe(0);
  });
  it("how much is read: by the size of the parts", () => {
    expect(readUpTo(BOOK, 0, 0)).toBe(0);
    expect(readUpTo(BOOK, 1, 0.5)).toBeCloseTo(0.375);
    expect(readUpTo(BOOK, 2, 1)).toBe(1);
    expect(readUpTo([], 0, 0)).toBe(0);
  });
  it("the page of the paper book", () => {
    expect(paperPage(BOOK, 1, 0)).toEqual({ page: 7, of: 18 });
    expect(paperPage(BOOK, 1, 0.99)).toEqual({ page: 12, of: 18 });
    expect(paperPage([part("Chapter 1")], 0, 0)).toBeNull();
  });
  it("parts that go on one after the other, and true chapters", () => {
    expect(flows(BOOK)).toBe(true);
    expect(flows([part("One", 9000), part("Two", 9000)])).toBe(false);
    expect(flows([part("One", 300), part("Two", 300)])).toBe(true);
    expect(flows([part(null, 90000)])).toBe(true);
  });
  it("a part that is only a piece of the one before does not begin a page", () => {
    expect([goesOn("Rg Veda (2)", "Rg Veda"), goesOn("Rg Veda (3)", "Rg Veda (2)"), goesOn(null, "x"), goesOn("Yajur Veda", "Rg Veda (9)"), goesOn("One", null)]).toEqual([true, true, true, false, false]);
    const p = (heading: string, text: string) => ({ heading, text });
    expect(beginsPage(p("KARNA PARVA", "## KARNA PARVA\n\n> **with hymns about"), p("SECTION I", "and panegyrists to adore them**\n"))).toBe(false);
    expect(beginsPage(p("Two", "## Two\n\nThe king"), p("One", "to adore them"))).toBe(true);
    expect(beginsPage(p("Two", "## Two\n\nthe king"), p("One", "to adore them."))).toBe(true);
  });
  it("the sides of the page turn it", () => {
    expect(sideOf(10, 700)).toBe("back");
    expect(sideOf(350, 700)).toBeNull();
    expect(sideOf(690, 700)).toBe("on");
  });
  it("the time that is left", () => expect(minutesFor(12500)).toBe(10));
});
