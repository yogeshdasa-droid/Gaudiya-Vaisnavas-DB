import { describe, expect, it } from "vitest";
import type { PersonListItem, TreeLinkItem } from "../api";
import { LineageInput, lineageGraph, W } from "./lineageGraph";

type Extra = { gurus?: number[]; family?: [number, string][]; disputed?: boolean; note?: string };
const person = (id: number, parent: number | null, { gurus = [], family = [], disputed = false, note = "" }: Extra = {}): PersonListItem => ({
  id,
  name: `P${id}`,
  aka: "",
  docs: 0,
  coverDoc: null,
  hasPhoto: false,
  tree: { parent, pos: id, kind: "diksa", group: "", note, disputed },
  tags: "",
  links: gurus.map((guru): TreeLinkItem => ({ guru, kind: "siksa", note: "", disputed: false })),
  family: family.map(([relative, note]) => ({ relative, note, disputed: false })),
});
const draw = (persons: PersonListItem[], center: number | null, more: Partial<LineageInput> = {}) =>
  lineageGraph({ persons, byId: new Map(persons.map((p) => [p.id, p])), center, up: 3, down: 3, line: "all", pp: null, ppSteps: 0, withFamily: false, ...more });
/** every line has its two ends in place */
const wellDrawn = (g: ReturnType<typeof draw>) => {
  for (const l of g!.lines) expect(l.d, l.key).not.toMatch(/NaN|undefined/);
  for (const n of [...g!.nodes, ...g!.lists]) expect(Number.isFinite(n.x + n.y)).toBe(true);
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
    expect([g.moreUp, g.moreDown]).toEqual([true, true]);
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
    wellDrawn(g);
  });
});
