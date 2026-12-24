import { describe, expect, it } from "vitest";
import type { Hit, SearchResult } from "./api";
import { enterGoes } from "./enter";

const person = (id: number, exact = false): SearchResult["persons"][number] => ({ id, name: `P${id}`, snippet: "", tree: false, exact });
const hit = {} as Hit;

describe("Enter in the search box", () => {
  it("«#1139» or a whole name: that record, even with texts", () => {
    expect(enterGoes({ persons: [person(1139, true), person(7)], hits: [hit] })).toEqual({ person: 1139 });
  });
  it("other words: the first text", () => {
    expect(enterGoes({ persons: [person(7)], hits: [hit] })).toEqual({ hit: 0 });
  });
  it("no texts: the first record; nothing: nowhere", () => {
    expect(enterGoes({ persons: [person(7), person(8)], hits: [] })).toEqual({ person: 7 });
    expect(enterGoes({ persons: [], hits: [] })).toBeNull();
  });
});
