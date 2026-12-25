import { describe, expect, it } from "vitest";
import { isWide, onPage, PanelState, showsResults } from "./sidePanel";

const open: PanelState = { side: true, results: true, sideFolded: false, resultsFolded: false };

describe("the list on the left", () => {
  it("gives way to a page that needs the room, and comes back", () => {
    const there = onPage(open, "home", "lineage", false, false);
    expect(there).toMatchObject({ side: false, sideFolded: true, results: true });
    const other = onPage(there, "lineage", "person", false, false);
    expect(other.side).toBe(false);
    expect(onPage(other, "person", "home", false, false)).toEqual(open);
  });
  it("stays when it is pinned, or has just been opened with the page (Tīrthas and its map)", () => {
    expect(onPage(open, "home", "panorama", true, false)).toEqual(open);
    expect(onPage(open, "home", "panorama", false, true)).toEqual(open);
  });
  it("closed by hand, it does not come back by itself", () => {
    const closed = { ...open, side: false };
    expect(onPage(onPage(closed, "home", "tree", false, false), "tree", "home", false, false)).toEqual(closed);
  });
  it("stays beside a tīrtha", () => {
    expect(isWide("place")).toBe(false);
    expect(onPage(open, "home", "place", false, false)).toEqual(open);
  });
});

describe("the results", () => {
  it("give way only to a text, and come back after it", () => {
    const text = onPage(open, "home", "doc", false, false);
    expect(text).toMatchObject({ results: false, resultsFolded: true });
    expect(onPage(text, "doc", "home", false, false)).toEqual(open);
  });
  it("opened by hand while a text is read, they stay", () => {
    const text = { ...onPage(open, "home", "doc", false, false), results: true };
    expect(onPage(text, "doc", "home", false, false).results).toBe(true);
  });
});

describe("a screen opened from the bar with words typed", () => {
  it("only «Versos» shows what was found", () => {
    expect(showsResults("verses", true)).toBe(true);
    expect(showsResults("verses", false)).toBe(false);
    expect(showsResults("timeline", true)).toBe(false);
  });
});
