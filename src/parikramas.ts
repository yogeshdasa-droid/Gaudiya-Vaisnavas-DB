// «Parikramā» (29-12-2026, Whisper: «go well under the section Dhama»): the round of a holy place, stop by stop. What there is
// here is the order of the stops and the path; where each one is, what it is and its pictures are those of its tīrtha, in the
// library. Nothing is made up: the order is that of the book, the path that of the map, and a stop whose place is not
// known has no point.
import type { Place } from "./api";
import { bare, type Item } from "./catalog";
import { placeCalled, placeKeys, textKeys } from "./places";

export type Point = [lat: number, lon: number];

export interface StopRule {
  /** its tīrtha, by its name */
  place: string;
  /** how it is looked for in the library, as «Advanced search» reads it (its spellings) */
  find: string;
  /** it is not on the path: one goes there from it */
  off?: true;
}
export interface ParikramaRule {
  key: string;
  /** what the book says it measures */
  miles: number;
  /** where the order is told, and the path taken from */
  source: string;
  credit: string;
  /** the names of the things that are about it, and how the rest is looked for */
  says: RegExp;
  words: string;
  /** the first one is where it begins and ends: it has no number */
  stops: StopRule[];
  path: string;
}

const at = (place: string, find: string, off?: true): StopRule => ({ place, find, ...(off ? { off } : {}) });
/** (a name that is also of a place somewhere else: only where Govardhana is said too) */
const HERE = ' govardhana OR giriraja OR "manasi ganga"';

export const GOVARDHANA: ParikramaRule = {
  key: "govardhana",
  miles: 14,
  source: "Śrī Vraja-maṇḍala Parikramā, p. 193–244",
  credit: "© OpenStreetMap contributors",
  says: /go[vb][ae]?r+dh?[ae]?n|giri ?raj/,
  words: "govardhana OR goverdhan OR giriraja",
  stops: [
    at("Rādhā-kuṇḍa", '"radha kunda" OR radhakund OR "syama kunda"'),
    at("Mukharāī", "mukharai", true),
    at("Kusuma-sarovara", '"kusuma sarovara" OR "kusum sarovar" OR "kusum sarovara"'),
    at("Nārada-kuṇḍa", '"narada kunda" OR "narad kund"', true),
    at("Ratna-siṁhāsana", '"ratna simhasana" OR "ratna vedi" OR sankhacuda' + HERE),
    at("Śyāma-kuṭī", '"syama kuti" OR "syama talaiya" OR "shyam kuti"'),
    at("Gvāla-pokharā", '"gvala pokhara" OR "gwal pokhara" OR "bala pokhara"'),
    at("Killola-kuṇḍa", '"killola kunda" OR "kilola kunda" OR "kilol kund"', true),
    at("Pālei", 'palei "kumbhana dasa"', true),
    at("Mānasī-gaṅgā", '"manasi ganga" OR "manasa ganga"'),
    at("Harideva", '"harideva"' + HERE),
    at("Brahma-kuṇḍa (Govardhana)", '"brahma kunda"' + HERE),
    at("Manasā-devī", '"manasa devi"' + HERE),
    at("Go-ghāṭa (Govardhana)", '"go ghata" OR "gau ghat"' + HERE),
    at("Cakleśvara", 'cakalesvara OR caklesvara OR cakresvara OR "cakra tirtha"' + HERE),
    at("Sanātana Gosvāmī’s bhajana-kuṭī (Govardhana)", '"sanatana gosvami" cakalesvara OR caklesvara OR cakresvara OR "cakra tirtha" OR "manasi ganga"'),
    at("Mukhāravinda (Mānasī-gaṅgā)", "mukharavinda" + HERE),
    at("Indradhvaja-vedī", '"indradhvaja" OR "indra dhvaja"'),
    at("Ṛṇa-mocana and Pāpa-mocana-kuṇḍa", '"rna mocana" OR "papa mocana"'),
    at("Dāna-ghāṭī", '"dana ghati" OR "dan ghati" OR danghati'),
    at("Dāna-nivartana-kuṇḍa", '"dana nivartana" OR "dan nivartan"'),
    at("Candra-sarovara (Paraśaulī)", '"candra sarovara" OR parasauli OR "chandra sarovar"', true),
    at("Paiṭhā-grāma", '"paitha" OR "paitha grama"', true),
    at("Bachagāon (Vatsavana)", '"bacha gaon" OR bachagaon OR "bachavana"', true),
    at("Ānyora", "anyora OR anyor"),
    at("The appearance place of Śrī Nāthajī", '"madhavendra puri" gopala OR nathaji "govinda kunda"'),
    at("Gaurī-tīrtha", '"gauri tirtha" OR "gauri kunda"'),
    at("Govinda-kuṇḍa", '"govinda kunda" OR "govind kund"'),
    at("Puñchari", "punchari OR pucchari OR puchari"),
    at("Apsarā-kuṇḍa and Navala-kuṇḍa", '"apsara kunda" OR "navala kunda" OR "naval kund"'),
    at("Rāghava Paṇḍita’s cave", '"raghava pandita" OR "raghava gosvami"' + HERE),
    at("Śyāma-ḍhāka", '"syama dhaka" OR "shyam dhak"', true),
    at("Surabhi-kuṇḍa", '"surabhi kunda" OR "surabhi kund"'),
    at("Airāvata-kuṇḍa", '"airavata kunda" OR "airavat kund"'),
    at("Rudra-kuṇḍa", '"rudra kunda" OR "rudana kunda" OR "haraji kunda"'),
    at("Mukhāravinda (Jatipura)", "jatipura OR gopalapura"),
    at("Annakūṭa-sthalī", '"annakuta sthali" OR annakuta jatipura OR anyora'),
    at("Bilachū-kuṇḍa", '"bilachu kunda" OR "vilasa vadana" OR "bilchhu kund"', true),
    at("Sakhī-sthalī", '"sakhi sthali" OR sakhisthali OR "sakhi thara" OR sakhithara', true),
    at("Sauṅkarāī", "saunkarai OR sakrava OR sakarwa", true),
    at("Uddhava-kuṇḍa", '"uddhava kunda" OR "uddhav kund"'),
  ],
  // (relation 4745103 of OpenStreetMap, «Govardhan Parikrama», with the bends of less than five metres left out)
  path:
    "27.52455,77.49202 27.52448,77.49174 27.52451,77.49121 27.52404,77.49115 27.52351,77.49094 27.52322,77.49078 " +
    "27.52261,77.49023 27.52184,77.48932 27.52069,77.48837 27.52015,77.48770 27.51782,77.48556 27.51186,77.47921 " +
    "27.51151,77.47896 27.50966,77.47800 27.50814,77.47675 27.50779,77.47625 27.50705,77.47464 27.50648,77.47366 " +
    "27.50572,77.47259 27.50509,77.47193 27.50248,77.46961 27.50128,77.46886 27.50049,77.46816 27.49974,77.46728 " +
    "27.49849,77.46617 27.49714,77.46568 27.49590,77.46540 27.49423,77.46588 27.49416,77.46521 27.49420,77.46545 " +
    "27.49405,77.46507 27.49493,77.46308 27.49222,77.46088 27.49067,77.45976 27.48801,77.45822 27.48794,77.45794 " +
    "27.48653,77.45683 27.47733,77.44865 27.47709,77.44859 27.47675,77.44868 27.47517,77.44699 27.47432,77.44622 " +
    "27.47380,77.44599 27.47203,77.44592 27.47043,77.44549 27.47026,77.44524 27.46981,77.44407 27.46908,77.44348 " +
    "27.46989,77.44240 27.46983,77.44226 27.46888,77.44147 27.46912,77.44091 27.46924,77.44037 27.46828,77.43956 " +
    "27.46763,77.43925 27.46191,77.43446 27.46126,77.43366 27.46085,77.43300 27.46007,77.43226 27.45957,77.43166 " +
    "27.45936,77.43101 27.45995,77.43109 27.46156,77.43217 27.46250,77.43271 27.46347,77.43364 27.46365,77.43410 " +
    "27.46575,77.43623 27.46867,77.43850 27.46903,77.43899 27.47275,77.44195 27.47351,77.44264 27.47432,77.44354 " +
    "27.47524,77.44416 27.47624,77.44480 27.47668,77.44517 27.47699,77.44521 27.47735,77.44513 27.47773,77.44525 " +
    "27.48521,77.45297 27.48830,77.45566 27.49000,77.45733 27.49030,77.45758 27.49078,77.45773 27.49095,77.45768 " +
    "27.49289,77.45948 27.49430,77.46046 27.49474,77.45990 27.49502,77.46003 27.49502,77.46016 27.49502,77.46003 " +
    "27.49502,77.46016 27.49600,77.46090 27.49673,77.46097 27.49818,77.46143 27.49922,77.46188 27.49934,77.46187 " +
    "27.49981,77.46145 27.50030,77.46125 27.50067,77.46243 27.50072,77.46322 27.50085,77.46350 27.50209,77.46465 " +
    "27.50276,77.46544 27.50314,77.46576 27.50358,77.46656 27.50453,77.46763 27.50721,77.47022 27.50851,77.47107 " +
    "27.51128,77.47339 27.51215,77.47454 27.51316,77.47571 27.51409,77.47649 27.51567,77.47802 27.51958,77.48101 " +
    "27.52051,77.48181 27.52415,77.48601 27.52436,77.48634 27.52462,77.48723 27.52491,77.48789 27.52466,77.48846 " +
    "27.52533,77.48931 27.52516,77.49017 27.52530,77.49062 27.52572,77.49091 27.52593,77.49154 27.52625,77.49177 " +
    "27.52626,77.49266 27.52595,77.49347 27.52522,77.49351 27.52473,77.49329 27.52471,77.49265 27.52456,77.49228 " +
    "27.52455,77.49202",
};

// ------------------------------------------------------------------ the path

/** the points of a path as it is kept: «27.52,77.49 27.51,77.48» */
export const pointsOf = (path: string): Point[] => path.split(" ").map((p) => p.split(",").map(Number) as Point);

/** kilometres from one point to another (near ones: as on a flat map) */
export const kmBetween = (a: Point, b: Point) => Math.hypot((a[0] - b[0]) * 111.2, (a[1] - b[1]) * 111.2 * Math.cos((((a[0] + b[0]) / 2) * Math.PI) / 180));
export const kmOf = (path: Point[]) => path.reduce((km, p, i) => (i ? km + kmBetween(path[i - 1], p) : 0), 0);

/** How far along the path each of these points is (km), one after another: where the path passes twice near one, the time that comes
 *  sooner after the one before it. (`BACK`: two places on both sides of the path may be told the other way round.) */
const BACK = 0.6;
export function kmAlong(path: Point[], points: Point[]): number[] {
  const at: number[] = [0];
  for (let i = 1; i < path.length; i++) at.push(at[i - 1] + kmBetween(path[i - 1], path[i]));
  let far = 0;
  return points.map((p) => {
    const k = Math.cos((p[0] * Math.PI) / 180);
    let best = Infinity, km = far;
    for (let i = 1; i < path.length; i++) {
      if (at[i] < far - BACK) continue;
      const [a, b] = [path[i - 1], path[i]];
      const [bx, by, px, py] = [(b[1] - a[1]) * k, b[0] - a[0], (p[1] - a[1]) * k, p[0] - a[0]];
      const part = Math.min(1, Math.max(0, (px * bx + py * by) / (bx * bx + by * by || 1)));
      const here = at[i - 1] + part * (at[i] - at[i - 1]);
      const cost = Math.hypot(px - part * bx, py - part * by) * 111.2 + Math.abs(here - far) * 0.04;
      if (cost < best) [best, km] = [cost, here];
    }
    far = Math.max(far, km);
    return km;
  });
}

// ------------------------------------------------------------------ its stops

export interface Stop extends StopRule {
  /** its number (0: where it begins) */
  n: number;
  name: string;
  /** its tīrtha, if the library has it */
  at?: Place;
  point?: Point;
  /** its point is not sure: its tīrtha says «coordinates approximate» */
  about: boolean;
  /** how far along the path */
  km?: number;
}

/** a name without what is said in brackets to tell it from others («Brahma-kuṇḍa (Govardhana)») */
const short = (name: string) => name.replace(/\s*\([^)]*\)/g, "").trim();

export function stopsOf(rule: ParikramaRule, places: Place[]): Stop[] {
  const byName = new Map(places.map((p) => [p.name, p]));
  const stops = rule.stops.map((s, n): Stop => {
    // (a name with brackets is one of several that are called the same: that one or none)
    const at = byName.get(s.place) ?? (s.place.includes("(") ? undefined : placeCalled(s.place, places));
    return { ...s, n, at, name: short(at?.name ?? s.place), about: !!at && /approximate/i.test(at.location), point: at?.lat != null && at.lon != null ? [at.lat, at.lon] : undefined };
  });
  const on = stops.filter((s) => s.point && !s.off);
  kmAlong(pointsOf(rule.path), on.map((s) => s.point!)).forEach((km, i) => (on[i].km = km));
  return stops;
}

// ------------------------------------------------------------------ what the library has about it

/** the recordings whose folder or file says it, and what says it in its title */
export const isAbout = (rule: ParikramaRule, x: Item) => x.type !== "song" && x.type !== "life" && x.kind !== "person" && x.kind !== "place" && rule.says.test(bare(`${x.title} ${"rel" in x.open ? x.open.rel : ""}`).replace(/[_-]/g, " "));

/** a note written on a minute of a recording («Mark here») that names the stop */
export const marksIt = (stop: Stop, note: string) => {
  const said = textKeys(note);
  return !!stop.at && placeKeys(stop.at).some((k) => said.has(k));
};
