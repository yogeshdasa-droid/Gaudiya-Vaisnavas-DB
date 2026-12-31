import { describe, expect, it } from "vitest";
import { bones, mapNamesThatFit } from "./fit";
import { readTile, trace } from "./mvt";
import { type MapName, namesOf } from "./names";
import { partOf } from "./paint";

// ---- a piece of a map, written by hand
const varint = (v: number): number[] => (v < 128 ? [v] : [(v % 128) + 128, ...varint(Math.floor(v / 128))]);
const block = (n: number, b: number[]) => [...varint(n * 8 + 2), ...varint(b.length), ...b];
const text = (s: string) => [...new TextEncoder().encode(s)];
const zigzag = (v: number) => (v < 0 ? -2 * v - 1 : 2 * v);
function tile(name: string, shapes: { type: number; props: Record<string, string>; geometry: number[] }[]) {
  const keys = [...new Set(shapes.flatMap((s) => Object.keys(s.props)))], values = [...new Set(shapes.flatMap((s) => Object.values(s.props)))];
  return new Uint8Array(
    block(3, [
      ...block(1, text(name)),
      ...shapes.flatMap((s) => block(2, [...block(2, Object.entries(s.props).flatMap(([k, v]) => [keys.indexOf(k), values.indexOf(v)])), 3 * 8, s.type, ...block(4, s.geometry.flatMap(varint))])),
      ...keys.flatMap((k) => block(3, text(k))),
      ...values.flatMap((v) => block(4, block(1, text(v)))),
      5 * 8, ...varint(4096),
    ]),
  );
}
const point = (x: number, y: number) => [9, zigzag(x), zigzag(y)];

describe("the shapes of the map", () => {
  it("reads the layers with their properties, and draws their lines", () => {
    // a square: move, three lines, close
    const square = [9, zigzag(100), zigzag(200), 26, zigzag(300), 0, 0, zigzag(300), zigzag(-300), 0, 15];
    const { water } = readTile(tile("water", [{ type: 3, props: { kind: "lake", name: "Rādhā-kuṇḍa" }, geometry: square }]));
    expect(water.extent).toBe(4096);
    expect(water.shapes[0]).toMatchObject({ type: 3, props: { kind: "lake", name: "Rādhā-kuṇḍa" } });
    const said: string[] = [];
    trace(water.shapes[0].geometry, { moveTo: (x, y) => said.push(`M${x},${y}`), lineTo: (x, y) => said.push(`L${x},${y}`), closePath: () => said.push("Z") });
    expect(said.join(" ")).toBe("M100,200 L400,200 L400,500 L100,500 Z");
  });
  it("knows what part of a bigger piece a smaller one is", () => {
    expect(partOf({ z: 17, x: 4 * 10 + 3, y: 4 * 7 + 1 }, 15)).toEqual({ k: 4, x: 0.75, y: 0.25 });
    expect(partOf({ z: 15, x: 9, y: 9 }, 15)).toEqual({ k: 1, x: 0, y: 0 });
  });
});

describe("the names of the map", () => {
  it("in our letters, from their own zoom, and once at the rim", () => {
    const layers = readTile(
      tile("pois", [
        { type: 1, props: { kind: "place_of_worship", name: "निधिवन", "name:en": "Nidhivan" }, geometry: point(2048, 2048) },
        { type: 1, props: { kind: "place_of_worship", name: "मंदिर" }, geometry: point(10, 10) },
        { type: 1, props: { kind: "place_of_worship", name: "Next piece" }, geometry: point(4200, 10) },
        { type: 1, props: { kind: "atm", name: "Bank" }, geometry: point(20, 20) },
      ]),
    );
    const at = namesOf(layers, "15/23456/13770", 17);
    expect(at.map((n) => n.text)).toEqual(["Nidhivan"]);
    expect(at[0].lat).toBeCloseTo(27.58, 1);
    expect(at[0].lon).toBeCloseTo(77.7, 1);
    expect(namesOf(layers, "15/23456/13770", 13)).toEqual([]);
    expect(namesOf(null, "15/1/1", 17)).toEqual([]);
  });
  it("are not said twice, nor over those of the library", () => {
    expect(bones("Rādhā-kuṇḍa")).toBe(bones("Radha Kund"));
    expect(bones("Varṣāṇā")).toBe(bones("Barsana"));
    expect(bones("Vṛndāvana")).toBe(bones("Vrindavan"));
    expect(bones("Govardhana")).not.toBe(bones("Gokula"));
    const n = (name: string, lon: number, lat: number): MapName => ({ text: name, lon, lat, kind: "village", rank: 1 });
    const fit = mapNamesThatFit(
      [n("Barsana", 210, 100), n("Chiksauli", 60, 200), n("Unchagaon", 65, 203), n("Karahla", 300, 50), n("Beyond", 900, 50)],
      (m) => [m.lon, m.lat],
      [400, 300],
      [[270, 40, 330, 60]],
      [{ text: "Varṣāṇā", x: 200, y: 90 }],
    );
    // Barsana is said already, Unchagaon falls over Chiksauli, Karahla over a name of the library, and the last is out of sight
    expect(fit.map((m) => m.text)).toEqual(["Chiksauli"]);
  });
});
