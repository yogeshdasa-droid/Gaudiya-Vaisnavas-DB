import { describe, expect, it } from "vitest";
import type { PersonListItem } from "../api";
import { changed, groupsOf, linesOf } from "./treeLines";

const person = (p: Partial<PersonListItem>): PersonListItem => ({ id: 1, name: "Raghunātha Dāsa Gosvāmī", aka: "", docs: 0, hasPhoto: false, tree: null, tags: "", links: [], family: [], ...p }) as PersonListItem;
const place = (parent: number | null, group = "") => ({ parent, pos: 0, kind: "diksa" as const, group, note: "Śāntipura", disputed: false });

describe("the lines of a person in the tree", () => {
  it("that of its place, its other gurus and its relatives", () => {
    const p = person({
      tree: place(5),
      // (a guru it is already placed under: that line is drawn once)
      links: [{ guru: 5, kind: "siksa", note: "", disputed: false }, { guru: 7, kind: "siksa", note: "Purī", disputed: true }],
      family: [{ relative: 9, note: "son", disputed: false }],
    });
    expect(linesOf(p)).toEqual([
      { guru: 5, own: true, kind: "diksa", note: "Śāntipura", disputed: false },
      { guru: 7, own: false, kind: "siksa", note: "Purī", disputed: true },
      { guru: 9, own: false, kind: "family", note: "son", disputed: false },
    ]);
    // the first of the tree, and one that is in none
    expect(linesOf(person({ tree: place(null) }))).toEqual([]);
    expect(linesOf(person({}))).toEqual([]);
  });
  it("only what is changed is written", () => {
    const was = linesOf(person({ tree: place(5), family: [{ relative: 9, note: "son", disputed: false }] }));
    expect(changed(was, was)).toEqual([]);
    expect(changed(was, [{ ...was[0], note: "Śāntipura " }, { ...was[1], disputed: true }])).toEqual([{ ...was[1], disputed: true }]);
  });
  it("the groups there are, once each and in order", () => {
    expect(groupsOf([person({ tree: place(5, "Pañca-tattva") }), person({ tree: place(5, "Aṣṭa-sakhī") }), person({ tree: place(6, "Pañca-tattva") }), person({ tree: place(6) }), person({})])).toEqual(["Aṣṭa-sakhī", "Pañca-tattva"]);
  });
});
