import { describe, expect, it } from "vitest";
import records from "../data/vamsa-records.json";
import verses from "../data/vamsa-sb.json";
import { build, DYNASTIES, genealogies, generation, hangsFrom, keyOf, lineRows, named, twins, VNode, wholeLine } from "./vamsaData";
import { drawVamsa } from "./vamsaDraw";

const data = build();
const from = hangsFrom(data);
const chart = (key: string) => data.charts.find((c) => c.key === key)!;
const lineOf = (key: string, name: string) => wholeLine(named(chart(key), name)!, chart(key), from);
const inside = (v: VNode): VNode[] => [v, ...v.children.flatMap(inside)];

describe("Vaṁśa", () => {
  it("each tree is in one dynasty, and the names on the first page are in their tree", () => {
    expect(DYNASTIES.flatMap((d) => d.charts.map(([k]) => k)).sort()).toEqual(data.charts.map((c) => c.key).sort());
    for (const d of DYNASTIES) for (const [k, ...names] of d.charts) for (const n of names) expect(named(chart(k), n), `${k}: ${n}`).toBeDefined();
  });
  it("every tree hangs from another one, up to Mahāviṣṇu and Brahmā", () => {
    for (const c of data.charts) expect(wholeLine(c.root, c, from).slice(0, 2).map((s) => s.v.name), c.key).toEqual(c.key === "ROOT" ? ["Mahāviṣṇu"] : ["Mahāviṣṇu", "Brahmā"]);
  });
  it("the whole line of a name, from tree to tree, without repeating the one that joins them", () => {
    const names = (l: ReturnType<typeof lineOf>) => l.map((s) => s.v.name);
    const rama = names(lineOf("F", "Rāma"));
    expect(rama.slice(0, 8)).toEqual(["Mahāviṣṇu", "Brahmā", "Marīci", "═", "Kaśyapa", "Aditi", "Vivasvān", "Śraddhā (Saṁjñā)"].flatMap((n) => (n === "═" ? ["Sambhūti"] : [n])));
    expect(rama.slice(-4)).toEqual(["Aja", "Daśaratha", "Kausalyā", "Rāma"]);
    expect(rama.filter((n) => n === "Bharuka" || n === "Ikṣvāku")).toHaveLength(2);
    expect(names(lineOf("Z", "Mahābali"))).toEqual(["Mahāviṣṇu", "Brahmā", "Marīci", "Sambhūti", "Kaśyapa", "Diti", "Hiraṇyakaśipu", "Prahlāda", "Virocana", "Mahābali"]);
    expect(generation(lineOf("Z", "Mahābali"))).toBe(6);
    expect(names(lineOf("H", "Kṛṣṇa")).slice(0, 8)).toEqual(["Mahāviṣṇu", "Brahmā", "Atri", "Anasūyā", "Candra", "Budha", "Purūravas", "Āyus"]);
  });
  it("the line in rows: one per generation, with the wife it goes on by", () => {
    const rows = lineRows(lineOf("Z", "Mahābali"));
    expect(rows.map((r) => [r.gen, r.who.v.name, ...r.by.map((b) => b.v.name)].join(" "))).toEqual(["0 Mahāviṣṇu", "0 Brahmā", "1 Marīci Sambhūti", "2 Kaśyapa Diti", "3 Hiraṇyakaśipu", "4 Prahlāda", "5 Virocana", "6 Mahābali"]);
    for (const c of data.charts) {
      const l = wholeLine(c.root, c, from);
      expect(lineRows(l)[lineRows(l).length - 1].gen, c.key).toBe(generation(l) ?? 0);
    }
  });
  it("a name that goes on in another tree is found once, and is the same person in both", () => {
    const g = genealogies();
    expect(g.names.filter((s) => s.v.name === "Prahlāda").map((s) => s.chart.key)).toEqual(["Z"]);
    expect(twins({ v: g.byKey.get("Z")!.root, chart: g.byKey.get("Z")! }, g).map((s) => s.chart.key)).toEqual(["Z", "X"]);
    expect(twins({ v: named(g.byKey.get("X")!, "Prahlāda")!, chart: g.byKey.get("X")! }, g).map((s) => s.chart.key)).toEqual(["X", "Z"]);
  });
  it("the names of the records and of the verses are still found", () => {
    const keys = new Set(data.charts.flatMap((c) => inside(c.root).map((v) => keyOf(c.key, v))));
    for (const k of [...Object.keys(records), ...Object.keys(verses)]) expect(keys.has(k), k).toBe(true);
  });
  it("every drawing fits in the width, with all its names and no box on another", () => {
    for (const c of data.charts)
      for (const width of [780, 1040]) {
        const g = drawVamsa(c.root, { width });
        expect(g.width, c.key).toBeLessThanOrEqual(width);
        expect(g.boxes.flatMap((b) => b.names).length).toBe(inside(c.root).length);
        for (const l of g.lines) {
          expect(l.d).not.toMatch(/NaN|undefined/);
          // no line goes behind a box
          for (let i = 1; i < l.pts.length; i++) {
            const [[x1, y1], [x2, y2]] = [l.pts[i - 1], l.pts[i]];
            const over = g.boxes.find((b) => Math.min(x1, x2) < b.x + b.w - 1 && Math.max(x1, x2) > b.x + 1 && Math.min(y1, y2) < b.y + b.h - 1 && Math.max(y1, y2) > b.y + 1);
            expect(over?.key, `${c.key} ${l.key}`).toBeUndefined();
          }
        }
        g.boxes.forEach((a, i) => {
          for (const b of g.boxes.slice(i + 1)) expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h, `${c.key} ${a.key} ${b.key}`).toBe(false);
        });
      }
  });
});
