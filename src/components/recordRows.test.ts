import { describe, expect, it } from "vitest";
import type { OverviewPerson, PersonListItem, TreeKind } from "../api";
import { byLetter, centuriesOf, fewBeside, fewDetails, letterOf, TreeOf, treeRows, wayDown } from "./recordRows";

const person = (id: number, parent: number | null | undefined, kind: TreeKind = "diksa", name = `P${id}`): PersonListItem => ({
  id,
  name,
  aka: "",
  docs: 0,
  coverDoc: null,
  hasPhoto: false,
  tree: parent === undefined ? null : { parent, pos: id, kind, group: "", note: "", disputed: false },
  tags: "",
  links: [],
  family: [],
});
const tree = (people: PersonListItem[], more: Partial<TreeOf> = {}): TreeOf => {
  const kids: TreeOf["kids"] = new Map(), parentOf: TreeOf["parentOf"] = new Map(), kindOf: TreeOf["kindOf"] = new Map(), under: TreeOf["under"] = new Map();
  for (const p of people) {
    parentOf.set(p.id, p.tree!.parent);
    kindOf.set(p.id, p.tree!.kind);
    kids.set(p.tree!.parent, [...(kids.get(p.tree!.parent) ?? []), p]);
  }
  const count = (id: number): number => (kids.get(id) ?? []).reduce((n, k) => n + 1 + count(k.id), 0);
  for (const p of people) under.set(p.id, count(p.id));
  return { kids, parentOf, kindOf, under, closed: new Set(), openFolders: new Set(), line: "all", back: null, straight: [], beside: new Set(more.straight), ...more };
};
const seen = (o: TreeOf) => treeRows(o).map((r) => (r.type === "person" ? `${"·".repeat(r.depth)}${r.step ? `${r.step}) ` : ""}${r.p.id}${r.folded ? ` +${r.folded}` : ""}` : r.type === "folder" ? `${"·".repeat(r.depth)}[${r.fk} ${r.n}]` : `skip ${r.n}`));
// 1 → 2 → 3 → 4 → 5; 2 has also 20 (with 21) before 3, and 30 after; 5 has 50 and 51
const people = [person(1, null), person(20, 2), person(2, 1), person(3, 2), person(30, 2), person(21, 20), person(4, 3), person(5, 4), person(50, 5), person(51, 5)];

describe("the tree of the records", () => {
  it("without a line of one's own, each disciple one step to the right, as always", () => {
    expect(seen(tree(people))).toEqual(["1", "·2", "··20", "···21", "··3", "···4", "····5", "·····50", "·····51", "··30"]);
    expect(treeRows(tree(people)).every((r) => r.type !== "person" || (!r.beside && !r.step))).toBe(true);
  });
  it("«my paramparā» goes straight down, numbered, and the other disciples under each one", () => {
    const straight = wayDown(tree(people).parentOf, 5);
    expect(straight).toEqual([1, 2, 3, 4, 5]);
    const rows = treeRows(tree(people, { straight }));
    expect(seen(tree(people, { straight }))).toEqual(["1) 1", "2) 2", "·20", "··21", "·30", "3) 3", "4) 4", "5) 5", "·50", "·51"]);
    // the line passes beside those of 2, and not beside the disciples of the last one
    expect(rows.filter((r) => r.type === "person" && r.beside).map((r) => r.type === "person" && r.p.id)).toEqual([20, 21, 30]);
    // with nobody else under him there is nothing to fold
    expect(rows.filter((r) => r.type === "person" && r.step && r.hasKids).map((r) => r.type === "person" && r.p.id)).toEqual([2, 5]);
  });
  it("folding one of the line folds only his other disciples: the line is always whole", () => {
    const straight = [1, 2, 3, 4, 5], closed = new Set(people.map((p) => p.id));
    expect(seen(tree(people, { straight, closed, beside: new Set() }))).toEqual(["1) 1", "2) 2 +3", "3) 3", "4) 4", "5) 5 +2"]);
    expect(seen(tree(people, { closed }))).toEqual(["1 +9"]);
  });
  it("the big branches of the line begin folded, the small ones open", () => {
    const { under } = tree([...people, ...[60, 61, 62, 63, 64, 65].map((i) => person(i, 3))]);
    // (2 has three beside the line, 3 six, 1 and 4 nobody; the last one goes by itself)
    expect([...fewBeside([1, 2, 3, 4, 5], under)]).toEqual([1, 2, 4]);
  });
  it("nobody of the line is hidden in a folder of his guru", () => {
    // 1 has six dīkṣā disciples with disciples of their own (they go in the folder «Dīkṣā», closed), and one śikṣā
    const many = [person(1, null), ...[2, 3, 4, 5, 6, 7].flatMap((i) => [person(i, 1), person(i * 10, i)]), person(8, 1, "siksa")];
    expect(seen(tree(many))).toEqual(["1", "·[siksa 1]", "·[diksa 6]"]);
    expect(seen(tree(many, { straight: [1, 4, 40] }))).toEqual(["1) 1", "·[siksa 1]", "·[diksa 5]", "2) 4", "3) 40"]);
    expect(seen(tree(many, { straight: [1, 8] })).pop()).toBe("2) 8");
  });
  it("shows everyone once, straight or not, with everything open", () => {
    const ids = (o: TreeOf) => treeRows(o).flatMap((r) => (r.type === "person" ? [r.p.id] : [])).sort((a, b) => a - b);
    const all = people.map((p) => p.id).sort((a, b) => a - b);
    for (const straight of [[], [1], [1, 2, 20], [1, 2, 3, 4, 5, 51]]) expect(ids(tree(people, { straight }))).toEqual(all);
  });
  it("«collapse back» has its own way: the first one, those between in one row, and he with his disciples", () => {
    expect(seen(tree(people, { straight: [1, 2, 3, 4, 5], back: 4 }))).toEqual(["1", "skip 2", "·4", "··5", "···50", "···51"]);
  });
});

describe("the names by letter", () => {
  it("does not count the titles", () => {
    expect(["Śrī Jīva Gosvāmī", "Ṭhākura Haridāsa", "Śrīla Ṭhākura", "Āmoghavarṣa"].map(letterOf)).toEqual(["J", "H", "S", "A"]);
    expect(byLetter([person(1, undefined, "diksa", "Śrī Rūpa"), person(2, undefined, "diksa", "Ānanda"), person(3, undefined, "diksa", "Śrīla Raghunātha"), person(4, undefined, "diksa", "Acyuta")]).map((p) => p.id)).toEqual([4, 2, 3, 1]);
  });
});

describe("the filters of one click", () => {
  it("the centuries someone lived in", () => {
    expect(centuriesOf({ born: 1486, died: 1533 })).toEqual([15, 16]);
    expect(centuriesOf({ born: null, died: 1500 })).toEqual([15]);
    expect(centuriesOf({ born: 1501, died: null })).toEqual([16]);
    expect(centuriesOf({ born: null, died: null })).toEqual([]);
    expect(centuriesOf(undefined)).toEqual([]);
  });
  it("few details: at most one of a date, a place, a guru and works", () => {
    const o = (x: Partial<OverviewPerson>) => ({ hasAppearance: false, hasDisappearance: false, hasPlace: false, hasGuru: false, hasWorks: false, ...x }) as OverviewPerson;
    expect(fewDetails(o({}), person(1, undefined))).toBe(true);
    expect(fewDetails(o({ hasAppearance: true, hasDisappearance: true }), person(1, undefined))).toBe(true);
    expect(fewDetails(o({ hasPlace: true, hasWorks: true }), person(1, undefined))).toBe(false);
    // (his guru is in the tree, not written in the record)
    expect(fewDetails(o({ hasPlace: true }), person(1, 7))).toBe(false);
  });
});
