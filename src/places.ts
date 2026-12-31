// Holy places (format 7): finding them in the records' "Place" field.
import type { Place } from "./api";
import { foldName } from "./fold";

/** Words without their final "a" (Jājigrāma = Jajigram, Khaṇḍa = Khand). */
const strip = (w: string) => (w.length > 3 && w.endsWith("a") ? w.slice(0, -1) : w);

/** Matching key of a way of writing a place: folded, without final "a"s and
 *  without spaces ("Śrī Khaṇḍa" = "Srikhanda" = "srikhand"). */
export const placeKey = (s: string) => foldName(s).split(" ").filter(Boolean).map(strip).join("");

/** In brackets after a name, these say where the place is and are not another name of it: «Brahma-kuṇḍa (Vṛndāvana)»
 *  is not the place of everyone who lived in Vṛndāvana (25-12-2026). */
const IN_VRAJA = ["Vraja", "Vṛndāvana", "Mathurā", "Govardhana", "Mānasī-gaṅgā", "Rādhā-kuṇḍa", "Nandagrāma", "Varṣāṇā", "Kāmyavana", "Gokula", "Choṭī-baiṭhana"].map(placeKey);
/** (and those of Navadvīpa-dhāma, 30-12-2026: «Caitanya Gauḍīya Maṭha (Māyāpura)» is not the one of Calcutta) */
const AREAS = [...IN_VRAJA, ...["Navadvīpa", "Māyāpura", "Māmagāchi"].map(placeKey)];
const WHERE = new Set([...AREAS, ...["Nadīyā", "Bardhamān", "Vardhamāna", "Hugli", "Murshidabad", "Purī", "Orissa", "Bengal", "Bangladesh"].map(placeKey)]);

/** The keys of a place: its name, its other spellings and what is in brackets
 *  or after a slash ("Kālnā (Ambikā)", "Navadvīpa / Māyāpur"). */
export function placeKeys(p: { name: string; aka: string }): string[] {
  return keysOf.get(p) ?? keysOf.set(p, readKeys(p)).get(p)!;
}
/** Names of a tīrtha that are said much more of something else (31-12-2026, counted in the library): a part of a book, a goddess, a
 *  bracelet, the Lord Himself, a word of the verses. It is looked for by its others. */
const ELSE = new Set(["khaṇḍa", "Ambikā", "Kaṭaka", "Bandī", "Ānandī", "Purusottam", "Madura"].map(placeKey));
/** …and those that have no other: only where something of that place is said too. */
const FINDS: Record<string, string> = {
  Maheśa: "pippalai OR serampore OR srirampur OR hugli mahesa OR mahesh",
  Cātarā: "serampore OR srirampur OR kasisvara OR hugli catara OR catra OR chatra",
  Mekhalā: "catigrama OR chittagong OR vidyanidhi mekhala",
  Gambhīrā: 'puri OR nilacala OR "kasi misra" gambhira OR "radhakanta matha"',
  Kṛṣṇapura: 'saptagrama OR "raghunatha dasa" krsnapura OR krishnapur',
};
/** How a tīrtha is looked for inside the books and the talks, as «Advanced search» reads it: by its names, each as a phrase. The short ones
 *  («Purī», «Gayā») are also the beginning of other words. (The stops of «Parikramā» say their own.) */
export function placeFind(p: { name: string; aka: string }): string {
  if (FINDS[p.name]) return FINDS[p.name];
  const all = `${p.name},${p.aka}`;
  const inside = Array.from(all.matchAll(/\(([^)]*)\)/g), (m) => m[1].split(/[,/]/)).flat();
  const forms = new Map<string, string>();
  for (const s of [...all.replace(/\([^)]*\)/g, " ").split(/[,/]/), ...inside.filter((s) => !WHERE.has(placeKey(s)))]) {
    const f = foldName(s).trim();
    if (f && !ELSE.has(placeKey(f)) && !forms.has(f)) forms.set(f, f);
  }
  const long = [...forms.keys()].filter((f) => f.replace(/ /g, "").length > 4);
  const say = (l: string[]) => l.map((f) => `"${f}"`).join(" OR ");
  const area = Array.from(p.name.matchAll(/\(([^)]*)\)/g), (m) => m[1]).filter((s) => AREAS.includes(placeKey(s)));
  return [say(long.length ? long : [...forms.keys()]), say(area.map((s) => foldName(s)))].filter(Boolean).join(" ") || foldName(p.name);
}

/** (once for each place: every record is compared with all of them) */
const keysOf = new WeakMap<object, string[]>();
function readKeys(p: { name: string; aka: string }): string[] {
  const all = `${p.name},${p.aka}`;
  const inside = Array.from(all.matchAll(/\(([^)]*)\)/g), (m) => m[1].split(/[,/]/)).flat();
  const parts = [p.name, ...p.aka.split(","), ...all.replace(/\([^)]*\)/g, " ").split(/[,/]/), ...inside.filter((s) => !WHERE.has(placeKey(s)))];
  return [...new Set(parts.map(placeKey).filter((k) => k.length >= 3))];
}

/** The saved place a point of the map stands for («Vṛndāvana», «Rādhā-kuṇḍa / Govardhana»): the one called just that, or
 *  else the one with that among its other names; never one that only has the word somewhere in it. */
export function placeCalled<P extends { name: string; aka: string }>(label: string, places: P[]): P | undefined {
  const key = placeKey(label.split(/[/(]/)[0]);
  return places.find((p) => placeKey(p.name.replace(/\([^)]*\)/g, " ")) === key) ?? places.find((p) => placeKeys(p).includes(key));
}

/** All the keys a text could hold: each run of one to three words joined. */
export function textKeys(text: string): Set<string> {
  const words = foldName(text).split(" ").filter(Boolean).map(strip);
  const out = new Set<string>();
  for (let i = 0; i < words.length; i++) {
    let k = "";
    for (let j = i; j < Math.min(words.length, i + 3); j++) out.add((k += words[j]));
  }
  return out;
}

export const namesPlace = (keys: Set<string>, place: string[]) => place.some((k) => keys.has(k));

/** Whether a record's "Place" says this one. In Vraja and in Navadvīpa a name with its area in brackets has others called the same: «Vṛndāvana
 *  (Brahma-kuṇḍa); Govardhana» is not the «Brahma-kuṇḍa (Govardhana)», so the area has to be said in the same part of the
 *  field (29-12-2026; the records of Bengal say «Jhāmaṭapura» alone). `said`: the textKeys of the whole field. */
export function saysPlace(field: string, said: Set<string>, place: { name: string; aka: string }): boolean {
  const mine = placeKeys(place);
  if (!namesPlace(said, mine)) return false;
  const area = Array.from(place.name.matchAll(/\(([^)]*)\)/g), (m) => placeKey(m[1])).filter((k) => AREAS.includes(k));
  return !area.length || field.split(";").some((part) => ((keys) => namesPlace(keys, mine) && namesPlace(keys, area))(textKeys(part)));
}

/** The places of a record: those that list it, and those named in its "Place". */
export function placesOfPerson(id: number, placeField: string, places: Place[]) {
  const keys = textKeys(placeField);
  return places
    .map((pl) => ({ place: pl, roles: pl.people.filter((x) => x.personId === id).map((x) => x.role) }))
    .filter(({ place, roles }) => roles.length > 0 || (placeField.trim() && saysPlace(placeField, keys, place)));
}

/** The areas the Tīrthas list is grouped in (12-11-2026, Whisper: «organizarlos para que no quede un pedazo de lista»). */
export const ZONES = ["navadvipa", "gauda", "ksetra", "vraja", "other"] as const;
export type Zone = (typeof ZONES)[number];
/** Vraja is large: its places go by the area of the parikramā they belong to. */
export const VRAJA_AREAS = ["vrndavana", "mathura", "radhakunda", "govardhana", "varsana", "kamyavana", "gokula", "rest"] as const;
export type VrajaArea = (typeof VRAJA_AREAS)[number];
/** Gauḍa-maṇḍala is large too: by district (Bangladesh together). */
export const GAUDA_AREAS = ["nadia", "bardhaman", "hugli", "parganas", "murshidabad", "birbhum", "medinipur", "bangladesh", "rest"] as const;
export type GaudaArea = (typeof GAUDA_AREAS)[number];
const GAUDA_WORDS: [GaudaArea, RegExp][] = [
  ["bangladesh", /bangladesh|jessore|yasohar|dhaka|chittagong|cattagram|srihatt|sylhet|rajsah|rajshah|khuln|barisal|mymens|faridpur/],
  ["nadia", /nadiy|nadia/],
  ["bardhaman", /bardham|vardham|burdwan/],
  ["hugli", /hugl|hooghl|saptagram/],
  ["parganas", /parga|caubis|kolkat|calcutt/],
  ["murshidabad", /murs|malda|gauda|rajmahal/],
  ["birbhum", /birbhum|virabhum|bankur|bankud/],
  ["medinipur", /medin|midnap|jharkhand|singhbh/],
];
const GAUDA_CENTRES: [GaudaArea, number, number][] = [
  ["nadia", 23.3, 88.5],
  ["bardhaman", 23.45, 87.95],
  ["hugli", 22.9, 88.3],
  ["parganas", 22.6, 88.4],
  ["murshidabad", 24.3, 88.2],
  ["birbhum", 23.6, 87.3],
  ["medinipur", 22.3, 87.3],
];
function gaudaArea(p: { lat: number | null; lon: number | null; region: string; location: string }): GaudaArea {
  const f = foldName(`${p.region} ${p.location}`);
  for (const [a, rx] of GAUDA_WORDS) if (rx.test(f)) return a;
  if (p.lat == null || p.lon == null) return "rest";
  if (p.lon > 88.95 || p.lat > 24.6) return "bangladesh";
  let best: GaudaArea = "rest", d = 0.6;
  for (const [a, la, lo] of GAUDA_CENTRES) {
    const e = Math.hypot(p.lat - la, p.lon - lo);
    if (e < d) [best, d] = [a, e];
  }
  return best;
}
const VRAJA_CENTRES: [VrajaArea, number, number][] = [
  ["vrndavana", 27.58, 77.7],
  ["mathura", 27.49, 77.67],
  ["govardhana", 27.5, 77.47],
  ["varsana", 27.68, 77.38],
  ["kamyavana", 27.65, 77.27],
  ["gokula", 27.44, 77.72],
];

/** (Rādhā-kuṇḍa is beside Govardhana and has some thirty places of its own: they go by what their "region" says) */
const ofKunda = (region: string) => /^radha ?kund/.test(foldName(region));

/** The area of a holy place: by its coordinates, or else by the district written in it. */
export function placeZone(p: { lat: number | null; lon: number | null; region: string; location: string; name: string }): { zone: Zone; area?: VrajaArea | GaudaArea } {
  const { lat, lon } = p;
  if (lat != null && lon != null) {
    if (lat >= 27.2 && lat <= 28 && lon >= 77.1 && lon <= 78) {
      // the nearest centre within about 7 km; the forests and villages farther away go together
      let best: VrajaArea = "rest", d = 0.065;
      for (const [a, la, lo] of VRAJA_CENTRES) {
        const e = Math.hypot(lat - la, (lon - lo) * 0.89);
        if (e < d) [best, d] = [a, e];
      }
      return { zone: "vraja", area: best === "govardhana" && ofKunda(p.region) ? "radhakunda" : best };
    }
    if (lat >= 23.33 && lat <= 23.52 && lon >= 88.26 && lon <= 88.5) return { zone: "navadvipa" };
    if (lat >= 18 && lat < 21.7 && lon >= 83.5 && lon <= 87.6) return { zone: "ksetra" };
    if (lat >= 21.4 && lat <= 27 && lon >= 85.8 && lon <= 92.6) return { zone: "gauda", area: gaudaArea(p) };
    return { zone: "other" };
  }
  const f = foldName(`${p.region} ${p.location} ${p.name}`);
  if (/navadvip/.test(f)) return { zone: "navadvipa" };
  if (/vraja|braj|mathur|vrndavan|govardhan|nandagram|varsan/.test(f)) return { zone: "vraja", area: ofKunda(p.region) ? "radhakunda" : /govardhan/.test(foldName(p.region)) ? "govardhana" : "rest" };
  if (/orissa|odisha|utkal|puri\b|nilacal/.test(f)) return { zone: "ksetra" };
  if (/nadiy|nadia|bardham|vardham|burdwan|murs[hi]*d|hugl|hooghl|birbhum|virabhum|bankur|bankud|medin|midnap|parga|caubis|bengal|bangladesh|jessore|yasohar|dhaka|chittagong|cattagram|srihatt|sylhet|rajsah|rajshah|malda|khuln|barisal|mymens/.test(f)) return { zone: "gauda", area: gaudaArea(p) };
  return { zone: "other" };
}
