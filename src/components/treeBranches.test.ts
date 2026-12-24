import { describe, expect, it } from "vitest";
import type { PersonListItem, TreeKind, TreeLinkItem } from "../api";
import { branches, drawTree, startOpen, TreeDir, wayTo } from "./treeBranches";

const person = (id: number, parent: number | null, more: { group?: string; kind?: TreeKind; gurus?: number[] } = {}): PersonListItem => ({
  id,
  name: `P${id}`,
  aka: "",
  docs: 0,
  coverDoc: null,
  hasPhoto: false,
  tree: { parent, pos: id, kind: more.kind ?? "diksa", group: more.group ?? "", note: "", disputed: false },
  tags: "",
  links: (more.gurus ?? []).map((guru): TreeLinkItem => ({ guru, kind: "siksa", note: "", disputed: false })),
  family: [],
});
// 1 → 2 → 3 → 4, who has 5 (with 100 disciples) and 6…9 without any
const people = [person(1, null), person(2, 1), person(3, 2), person(4, 3), ...[5, 6, 7, 8, 9].map((i) => person(i, 4))];
for (let i = 100; i < 200; i++) people.push(person(i, 5));
const names = (d: ReturnType<typeof drawTree>) => d.boxes.map((b) => `${b.sort}:${b.names.map((n) => n.id).join(",")}`);
const apart = (d: ReturnType<typeof drawTree>) =>
  d.boxes.forEach((a, i) => {
    for (const b of d.boxes.slice(i + 1)) expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h, `${a.key} ${b.key}`).toBe(false);
  });

describe("Paramparā Tree", () => {
  it("starts folded: down the main line, until there would be too many people", () => {
    const b = branches(people, "all");
    const open = startOpen(b);
    expect([...open]).toEqual([1, 2, 3, 4]);
    expect(b.size.get(1)).toBe(people.length - 1);
    const d = drawTree(b, { open, dir: "tb" });
    // one guru – one disciple several times: a chain; the disciples with nobody open below: a list
    expect(names(d)).toEqual(["chain:1,2,3,4", "list:6,7,8,9,5"]);
    expect(d.count).toBe(9);
    expect([...d.hidden]).toEqual([[5, 100]]);
  });
  it("opens one branch, in both ways of drawing, and always as wide as the window from top to bottom", () => {
    const b = branches(people, "all");
    const open = new Set([1, 2, 3, 4, 5]);
    for (const dir of ["tb", "lr"] as TreeDir[]) {
      const d = drawTree(b, { open, dir, width: 900 });
      expect(d.count).toBe(people.length);
      expect(d.hidden.size).toBe(0);
      expect(d.at.size).toBe(people.length);
      for (const l of d.lines) expect(l.d).not.toMatch(/NaN|undefined/);
      if (dir === "tb") expect(d.width).toBeLessThanOrEqual(900);
      apart(d);
    }
  });
  it("to see someone, the gurus above have to be open", () => {
    const b = branches(people, "all");
    expect(wayTo(b, 150)).toEqual([5, 4, 3, 2, 1]);
    expect(wayTo(b, 1)).toEqual([]);
    expect(drawTree(b, { open: new Set(wayTo(b, 150)), dir: "tb" }).at.has(150)).toBe(true);
    // or only the way down to him, with the rest in the «+» of each guru
    const d = drawTree(b, { open: new Set(), way: new Set([150, ...wayTo(b, 150)]), dir: "tb" });
    expect(names(d)).toEqual(["chain:1,2,3,4,5,150"]);
    expect([...d.hidden]).toEqual([[4, 4], [5, 99]]);
  });
  it("the other gurus of those in view have their line, and a box of their own to draw it from", () => {
    const all = [...people, person(300, 4, { gurus: [6] })];
    const d = drawTree(branches(all, "all"), { open: new Set([1, 2, 3, 4]), dir: "tb" });
    expect(names(d)).toEqual(["chain:1,2,3,4", "list:7,8,9,5", "one:6", "one:300"]);
    expect(d.lines.filter((l) => l.extra).map((l) => [l.from, l.to])).toEqual([[6, 300]]);
  });
  it("the groups: a list with its name, or a frame round those with a box of their own", () => {
    const all = [person(1, null), ...[2, 3, 4].map((i) => person(i, 1, { group: "Doce gopālas" })), ...[5, 6].map((i) => person(i, 1, { group: "Pañca-tattva" })), person(7, 5)];
    const d = drawTree(branches(all, "all"), { open: new Set([1, 5]), dir: "tb" });
    expect(d.boxes.find((x) => x.sort === "list")).toMatchObject({ group: "Doce gopālas", names: [{ id: 2 }, { id: 3 }, { id: 4 }] });
    expect(d.groups.map((g) => g.name)).toEqual(["Pañca-tattva"]);
    apart(d);
  });
  it("a loop of gurus (a mistake in the data) still shows, on its own", () => {
    const all = [person(1, null), person(2, 3), person(3, 2)];
    const b = branches(all, "all");
    const d = drawTree(b, { open: new Set([1, 2, 3]), dir: "lr" });
    expect([...d.at.keys()].sort()).toEqual([1, 2, 3]);
    expect(startOpen(b).size).toBeGreaterThan(0);
  });
});
