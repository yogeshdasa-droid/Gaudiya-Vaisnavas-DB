import { describe, expect, it } from "vitest";
import type { Place } from "./api";
import { nameMatcher, type Item } from "./catalog";
import { GOVARDHANA, isAbout, kmAlong, kmBetween, kmOf, marksIt, Point, pointsOf, stopsOf } from "./parikramas";

const place = (name: string, more: Partial<Place> = {}): Place => ({ id: 1, name, aka: "", region: "Govardhana, Vraja", location: "", about: "", source: "", lat: null, lon: null, people: [], texts: [], modified: "", hasPhoto: false, images: [], ...more });

describe("the path of a parikramā", () => {
  it("that of Govardhana is a round of some twenty kilometres that ends where it begins", () => {
    const path = pointsOf(GOVARDHANA.path);
    expect(path.every((p) => p.length === 2 && p[0] > 27.4 && p[0] < 27.6 && p[1] > 77.4 && p[1] < 77.5)).toBe(true);
    expect(path[0]).toEqual(path[path.length - 1]);
    expect(kmOf(path)).toBeGreaterThan(20);
    expect(kmOf(path)).toBeLessThan(21.5);
    // (no piece is a jump)
    expect(Math.max(...path.slice(1).map((p, i) => kmBetween(path[i], p)))).toBeLessThan(1.5);
  });
  it("measures how far along it each place is, one after another", () => {
    // a square of about 11 km each side, walked to the east first
    const square: Point[] = [[0, 0], [0, 0.1], [0.1, 0.1], [0.1, 0], [0, 0]];
    const [a, b, c] = kmAlong(square, [[0.001, 0.05], [0.05, 0.099], [0.05, 0.001]]);
    expect(a).toBeCloseTo(5.6, 0);
    expect(b).toBeCloseTo(16.7, 0);
    expect(c).toBeCloseTo(38.9, 0);
  });
  it("where the path passes twice, the time that comes after the place before", () => {
    // it goes along a street and comes back along the one beside it
    const street: Point[] = [[0, 0], [0, 0.1], [0.002, 0.1], [0.002, 0]];
    const [a, b, c] = kmAlong(street, [[0.001, 0.02], [0.001, 0.08], [0.0021, 0.03]]);
    expect(a).toBeLessThan(3);
    expect(b).toBeLessThan(10);
    expect(c).toBeGreaterThan(15);
  });
});

describe("the stops", () => {
  it("the forty of the book, and where it begins", () => {
    expect(GOVARDHANA.stops.length).toBe(41);
    expect(new Set(GOVARDHANA.stops.map((s) => s.place)).size).toBe(41);
    // each one can be looked for
    expect(GOVARDHANA.stops.every((s) => nameMatcher(s.find))).toBe(true);
  });
  it("take their point and their name from their tīrtha; one that is not in the library is still there, without a point", () => {
    const stops = stopsOf(GOVARDHANA, [
      place("Brahma-kuṇḍa (Vṛndāvana)", { lat: 27.58, lon: 77.69 }),
      place("Kusuma-sarovara", { lat: 27.512, lon: 77.4784, location: "On the path" }),
      place("Gvāla-pokharā", { lat: 27.5079, lon: 77.4737, location: "In the wood (coordinates approximate)" }),
      place("Mukhāravinda (Jatipura)", { lat: 27.4734, lon: 77.4426 }),
      place("Uddhava-kuṇḍa", { lat: 27.5139, lon: 77.4766 }),
    ]);
    const of = (name: string) => stops.find((s) => s.name === name)!;
    expect(of("Kusuma-sarovara")).toMatchObject({ n: 2, about: false });
    expect(of("Kusuma-sarovara").km).toBeCloseTo(2.1, 0);
    expect(of("Gvāla-pokharā").about).toBe(true);
    expect(of("Uddhava-kuṇḍa").km).toBeGreaterThan(16);
    // (the one of Vṛndāvana is not this one)
    expect(of("Brahma-kuṇḍa").at).toBeUndefined();
    expect(of("Brahma-kuṇḍa").point).toBeUndefined();
  });
});

describe("what is about it", () => {
  const item = (title: string, more: Partial<Item> = {}) => ({ key: title, kind: "audio", title, type: "lecture", open: { rec: "audio", rel: `${title}.mp3`, playable: true }, ...more }) as Item;
  it("what says it in its name or in its folder, however it is written", () => {
    for (const s of ["Goverdhan Parikrama 3", "Govardhana-līlā", "Sri Govardhan puja", "Girirāja Govardhana", "Giriraj ki jay", "Gobardhan 1998"]) expect(isAbout(GOVARDHANA, item(s)), s).toBe(true);
    for (const s of ["Govinda-kuṇḍa", "Giridhārī", "Vṛndāvana parikramā", "Goloka"]) expect(isAbout(GOVARDHANA, item(s)), s).toBe(false);
    expect(isAbout(GOVARDHANA, item("Track 04", { open: { rec: "audio", rel: "1996/Goverdhan/Track 04.mp3", playable: true } }))).toBe(true);
    expect(isAbout(GOVARDHANA, item("Govardhana-vāsa-prārthanā", { type: "song" }))).toBe(false);
  });
  it("a minute marked in a recording is of the stop that its note names", () => {
    const [stop] = stopsOf(GOVARDHANA, [place("Kusuma-sarovara", { aka: "Kusum Sarovar" })]).filter((s) => s.at);
    expect(marksIt(stop, "aquí llegan a Kusum Sarovar")).toBe(true);
    expect(marksIt(stop, "Govinda-kuṇḍa")).toBe(false);
  });
});
