import { describe, expect, it } from "vitest";
import type { PersonListItem, TreeLinkItem } from "../api";
import { FOLD_FROM, LineageInput, lineageGraph, NOTHING_OPENED, W } from "./lineageGraph";

type Extra = { gurus?: number[]; family?: [number, string][]; disputed?: boolean; note?: string };
const person = (id: number, parent: number | null, { gurus = [], family = [], disputed = false, note = "" }: Extra = {}): PersonListItem => ({
  id,
  name: `P${id}`,
  aka: "",
  docs: 0,
  hasPhoto: false,
  tree: { parent, pos: id, kind: "diksa", group: "", note, disputed },
  tags: "",
  links: gurus.map((guru): TreeLinkItem => ({ guru, kind: "siksa", note: "", disputed: false })),
  family: family.map(([relative, note]) => ({ relative, note, disputed: false })),
});
const draw = (persons: PersonListItem[], center: number | null, more: Partial<LineageInput> = {}) =>
  lineageGraph({ persons, byId: new Map(persons.map((p) => [p.id, p])), center, up: 3, down: 3, line: "all", pp: null, ppSteps: 0, withFamily: false, ...more });
/** every line has its two ends in place, no box is on another, and no line passes behind a box */
const wellDrawn = (g: ReturnType<typeof draw>) => {
  const boxes = [...g!.nodes, ...g!.lists];
  for (const n of boxes) expect(Number.isFinite(n.x + n.y)).toBe(true);
  boxes.forEach((a, i) => {
    for (const b of boxes.slice(i + 1)) expect(a.x < b.x + W && b.x < a.x + W && a.y < b.y + b.h && b.y < a.y + a.h).toBe(false);
  });
  for (const l of g!.lines) {
    expect(l.d, l.key).not.toMatch(/NaN|undefined/);
    for (let i = 1; i < l.pts.length; i++) {
      const [x, y] = [0, 1].map((k) => [l.pts[i - 1][k], l.pts[i][k]].sort((a, b) => a - b));
      for (const b of boxes) expect(x[0] < b.x + W - 1 && x[1] > b.x + 1 && y[0] < b.y + b.h - 1 && y[1] > b.y + 1, l.key).toBe(false);
    }
  }
};

describe("Linaje", () => {
  it("nobody chosen, or a record that is no longer there: nothing to draw", () => {
    expect(draw([person(1, null)], null)).toBeNull();
    expect(draw([person(1, null)], 99)).toBeNull();
  });
  it("disciples with no disciples go together in a box", () => {
    const g = draw([person(1, null), person(2, 1), person(3, 1), person(4, 1)], 1)!;
    expect(g.lists.map((l) => l.items)).toEqual([[2, 3, 4]]);
    expect(g.nodes.map((n) => n.id)).toEqual([1]);
    wellDrawn(g);
  });
  // «Linaje» gave only an error (24-12-2026): «Cannot read properties of undefined (reading 'x')»
  it("whoever is guru of someone on the same row keeps a box of his own", () => {
    const g = draw([person(1, null), person(2, 1), person(3, 1), person(4, 1), person(5, 1), person(6, 1, { gurus: [5] })], 1)!;
    expect(g.lists.map((l) => l.items)).toEqual([[2, 3, 4]]);
    expect(g.nodes.map((n) => n.id)).toContain(5);
    expect(g.lines.map((l) => l.key)).toContain("5-6");
    wellDrawn(g);
  });
  it("and whoever is guru of someone above", () => {
    // 5, disciple of 1, is also the śikṣā guru of 1
    const g = draw([person(1, null, { gurus: [5] }), person(2, 1), person(3, 1), person(4, 1), person(5, 1)], 1)!;
    expect(g.nodes.map((n) => n.id)).toContain(5);
    wellDrawn(g);
  });
  it("gurus above and disciples below, as many generations as asked for", () => {
    const line = [person(1, null), person(2, 1), person(3, 2), person(4, 3), person(5, 4)];
    const g = draw(line, 3, { up: 1, down: 1 })!;
    expect(g.nodes.map((n) => [n.id, n.gen])).toEqual([[2, -1], [3, 0], [4, 1]]);
    // and the «+» of the ones at both ends
    expect([[...g.hiddenUp], [...g.hiddenDown]]).toEqual([[[2, 1]], [[4, 1]]]);
    expect(draw(line, 3)!.count).toBe(5);
  });
  it("only one line: dīkṣā or śikṣā", () => {
    const all = [person(1, null), person(2, null), person(3, 1, { gurus: [2] })];
    expect(draw(all, 3)!.count).toBe(3);
    expect(draw(all, 3, { line: "diksa" })!.nodes.map((n) => n.id).sort()).toEqual([1, 3]);
    expect(draw(all, 3, { line: "siksa" })!.nodes.map((n) => n.id).sort()).toEqual([2, 3]);
  });
  it("the notes and doubts have their number", () => {
    const g = draw([person(1, null), person(2, 1, { disputed: true }), person(3, 1, { note: "in Vraja" })], 1)!;
    expect(g.notes.map((x) => [x.n, x.rel.to])).toEqual([[1, 2], [2, 3]]);
    expect(g.lines.filter((l) => l.n).length).toBe(2);
  });
  it("husband and wife on the same row, side by side", () => {
    const g = draw([person(1, null), person(2, null, { family: [[1, "wife"]] }), person(3, null, { family: [[1, "son"], [2, "son"]] })], 3, { withFamily: true })!;
    const [a, b] = [1, 2].map((id) => g.nodes.find((n) => n.id === id)!);
    expect(a.y).toBe(b.y);
    expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(W);
    // and their child with one line, from between the two
    expect(g.lines.map((l) => [l.key, l.also])).toEqual([["1-3", 2], ["1-2", undefined]]);
    expect(g.lines[0].pts[0][0]).toBe((a.x + b.x + W) / 2);
    wellDrawn(g);
  });
  // 27-12-2026: Śrīnivāsa's daughters and wives are his disciples too, and it was not seen anywhere
  it("a guru who is of the family too: one line, the guru's, with the word of the family", () => {
    const people = [person(1, null), person(2, 1, { family: [[1, "daughter"]] }), person(3, null, { gurus: [1], family: [[1, "second wife"]] })];
    for (const withFamily of [true, false]) {
      const g = draw(people, 1, { withFamily })!;
      expect(g.lines.map((l) => [l.key, l.rel.kind, l.rel.kin])).toEqual([["1-2", "diksa", "daughter"], ["1-3", "siksa", "second wife"]]);
      expect(g.relOf.get(2)!.kin).toBe("daughter");
    }
  });
  it("brothers with their father there: from the father, and no line between them", () => {
    const sons = (note: string) => [person(1, null), person(2, null, { family: [[1, note]] }), person(3, null, { family: [[2, "younger brother"], [1, "youngest son"]] })];
    expect(draw(sons("eldest son"), 1, { withFamily: true })!.lines.map((l) => l.key).sort()).toEqual(["1-2", "1-3"]);
    // without the father of the two, the line of the brothers stays
    expect(draw(sons("nephew"), 1, { withFamily: true })!.lines.map((l) => l.key).sort()).toEqual(["1-2", "1-3", "2-3"]);
  });
  it("a mother who is «associate» of her own son: only the line of the family", () => {
    const people = [person(1, null, { family: [[2, "son"]] }), person(2, 1)];
    people[1].tree!.kind = "associate";
    expect(draw(people, 1, { withFamily: true })!.lines.map((l) => [l.key, l.rel.kind])).toEqual([["2-1", "family"]]);
    expect(draw(people, 1)!.lines.map((l) => [l.key, l.rel.kind])).toEqual([["1-2", "associate"]]);
  });
  it("«second wife», «younger wife»: beside her husband; «son-in-law», below", () => {
    const g = draw([person(1, null), person(2, null, { family: [[1, "second wife"]] }), person(3, null, { family: [[1, "son-in-law"]] })], 1, { withFamily: true })!;
    const y = (id: number) => g.nodes.find((n) => n.id === id)!.y;
    expect([y(2) === y(1), y(3) > y(1)]).toEqual([true, true]);
  });
  // 24-12-2026: #124, 73 people, was a drawing seven screens wide with lines behind other boxes
  it("fits in the width, in several rows, and the lines go round the boxes", () => {
    const people = [person(1, null), person(2, 1)];
    for (let i = 10; i < 40; i++) people.push(person(i, 1, { gurus: i % 3 ? [2] : [] }), person(i + 100, i), person(i + 200, i % 2 ? i : i + 100));
    for (const width of [700, 1000, 1400]) {
      const g = draw(people, 1, { width })!;
      expect(g.width).toBeLessThanOrEqual(width);
      expect(g.count).toBe(people.length);
      wellDrawn(g);
    }
  });
  it("the same two gurus: together in a box, with a line from each one", () => {
    const g = draw([person(1, null), person(2, 1), ...[3, 4, 5].map((i) => person(i, 2, { gurus: [1] }))], 1)!;
    // disciples of 1 and of 2, who is below 1: they go under 2, on his row or below
    const box = g.lists.find((l) => l.items.includes(4));
    if (box) expect(g.lines.filter((l) => l.to === box.key).map((l) => l.rel.from).sort()).toEqual([1, 2]);
    wellDrawn(g);
  });
  it("«+»: the disciples of one person, or his gurus, and «−» folds them", () => {
    const line = [person(1, null), person(2, 1), person(3, 2), person(4, 3), person(5, 2), person(6, 5)];
    const at = (o: Partial<typeof NOTHING_OPENED>) => draw(line, 3, { up: 1, down: 1, opened: { ...NOTHING_OPENED, ...o } })!;
    expect(at({}).nodes.map((n) => n.id).sort()).toEqual([2, 3, 4]);
    expect(at({}).hiddenDown.get(2)).toBe(1);
    // the other disciples of the guru come in on the row of the one in the middle
    const g = at({ down: new Set([2]) });
    expect(g.nodes.map((n) => [n.id, n.gen]).sort()).toEqual([[2, -1], [3, 0], [4, 1], [5, 0]]);
    expect(g.canShut.has(2)).toBe(true);
    // and theirs in turn, and the gurus of whoever is wanted
    expect(at({ down: new Set([2, 5]), up: new Set([2]) }).nodes.map((n) => n.id).sort()).toEqual([1, 2, 3, 4, 5, 6]);
    const folded = draw(line, 2, { opened: { ...NOTHING_OPENED, shut: new Set([5]) } })!;
    expect(folded.nodes.map((n) => n.id).sort()).toEqual([1, 2, 3, 4, 5]);
    expect(folded.hiddenDown.get(5)).toBe(1);
  });
  it("many people: the generations that follow wait folded, unless all are asked for", () => {
    const people = [person(1, null)];
    for (let i = 2; i < 102; i++) people.push(person(i, 1), person(i + 1000, i));
    expect(people.length).toBeGreaterThan(FOLD_FROM);
    const g = draw(people, 1)!;
    expect([g.count, g.folded, g.hiddenDown.size]).toEqual([101, true, 100]);
    // only the one with very many, when the rest fit
    const one = [person(1, null), person(2, 1), person(3, 1), person(4, 3)];
    for (let i = 10; i < 210; i++) one.push(person(i, 2));
    const g2 = draw(one, 1)!;
    expect([g2.count, g2.folded, g2.hiddenDown.get(2)]).toEqual([4, true, 200]);
    const all = draw(people, 1, { opened: { ...NOTHING_OPENED, all: true } })!;
    expect([all.count, all.folded, all.hiddenDown.size]).toEqual([201, false, 0]);
  });
});
