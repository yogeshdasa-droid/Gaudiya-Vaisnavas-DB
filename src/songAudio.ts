// The recordings of the songs (Whisper, 26-12-2026: «quizás te digo dónde tengo MP3 de los bhajans y kīrtanas y se pueden poner
// en cada canción… sometimes the same song is sung by different artists, would be nice to choose which one»). They are files of a
// folder of the PC, with a folder for each singer; which song each one is, its name says it, written in any way («Gourangera duti
// pada», «Kabe ha'be bolo»). What the name does not say (or says wrong) is what the user chose, kept with the library.
import type { LibEntry } from "./api";
import { foldName } from "./fold";

/** a song to look for: its key and the sounds of what it is known by */
export interface Known {
  key: string;
  sounds: string[];
}
/** what the user chose: of a recording, its songs (none: it is of no song), and how a singer's folder is shown */
export interface SongChoices {
  of?: Record<string, string[]>;
  singers?: Record<string, string>;
}
export interface Recording {
  rel: string;
  /** "": not known */
  singer: string;
  /** what tells it from another of the same singer: «2», «Navadvipa 2006» */
  note: string;
}

/** «Śrī Guru-caraṇa-padma» → «guru carana padma» */
export const songKey = (name: string) =>
  foldName(name.replace(/[’‘'´`]/g, "").replace(/[^\p{L}\p{M}\p{N}]+/gu, " "))
    .trim()
    .replace(/^(sri )+(?=.)/, "");

/** The sounds of some words, however they are written: «Kôri’» = «kari», «Gourangera» = «gaurāṅgera», «Jamuna» = «yamunā». */
export function sounds(s: string): string {
  return foldName(s.replace(/[’‘'´`]/g, "").replace(/[^\p{L}\p{M}]+/gu, " "))
    .replace(/ee/g, "i")
    .replace(/oo/g, "u")
    .replace(/o/g, "a")
    .replace(/y/g, "j")
    .replace(/v/g, "b")
    .replace(/([kgcjtdpb])h/g, "$1")
    .split(" ")
    .filter(Boolean)
    .map((w) => (w.length > 2 ? w.replace(/a+$/, "") : w))
    .join("")
    .replace(/(.)\1+/g, "$1");
}

/** What a song is known by: its name, without «Śrī», without what is called out before it («Hari he! Prapañce poḓiyā») or is in
 *  brackets, and how it begins. */
export function knownBy(name: string, first: string): string[] {
  const all = [name, first].flatMap((s) => {
    const bare = s.replace(/\([^)]*\)/g, " ").trim();
    return [s, bare, bare.replace(/^[^!]{2,14}!\s*/, "")];
  });
  return [...new Set(all.map((s) => sounds(s).replace(/^(sri)+/, "")))].filter((s) => s.length > 5 && !MAHA.test(s));
}
/** the great mantra by itself is no song of the book, and many recordings are of it */
const MAHA = /^(mah?a?mantr|harekrsn|hareram)/;

/** the letters that change from `a` to some beginning of `b`; Infinity: more than `most` */
function toBeginning(a: string, b: string, most: number): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1), row[j] + 1, next[j - 1] + 1);
    row = next;
    if (Math.min(...row) > most) return Infinity;
  }
  const least = Math.min(...row);
  return least > most ? Infinity : least;
}

/** what the name of a file says, without what is not of the song: its number, the disc, how long it is, the extension */
export function saidBy(name: string): string[] {
  const s = name
    .replace(/(\.(mp3|m4a|wav|wma|ogg|flac))+$/i, "")
    .replace(/_/g, " ")
    .replace(/^(\s*(cd|sp|track|gita-govinda)(?=[\s\d]))?[\s\d.-]*(song\s*\d+)?\s*/i, "")
    .replace(/^krishnadas(\s*\d+)*(\s*braja ras dhara)?[\s\d]*/i, "")
    .replace(/^mumbai[\s\d]*/i, "")
    .replace(/(\s+(\d+|i{1,3}|iv|[a-z]{2,3}\d?|short|high|explanation|live|partial|single))+\s*$/i, (x) => (/^\s+(\d+|i{1,3}|iv|short|high|explanation|live|partial|single|pp|hk|hkd|hkp2?|tkd|km|wg)(\s|$)/i.test(x) ? "" : x));
  const inside = [...s.matchAll(/\(([^)]{5,})\)/g)].map((m) => m[1]);
  const plain = s.replace(/\([^)]*\)/g, " ");
  const pieces = plain.includes(",") ? plain.split(",").map((p) => p.trim()).filter((p) => p.length > 6) : [];
  return [plain, ...inside, ...pieces].map((x) => x.trim()).filter((x) => x.length > 3);
}

/** The songs that a file says it is: the closest one; none if it does not say it clearly (two songs begin so). */
export function songsOf(name: string, songs: Known[]): string[] {
  const found = new Set<string>();
  for (const said of saidBy(name)) {
    const f = sounds(said).replace(/^(sri)+/, "");
    if (f.length < 6 || MAHA.test(f)) continue;
    const most = Math.floor(f.length / 7);
    let best: { d: number; keys: Set<string> } | null = null;
    for (const s of songs)
      for (const n of s.sounds) {
        // (one that begins with another letter is another one: «Gadādharāṣṭaka», «Dāmodarāṣṭaka»)
        if (n[0] !== f[0]) continue;
        // (the name of the file is some beginning of the song's, or the other way round: «… doya koro more nitai»)
        let d = toBeginning(f, n, most);
        if (d === Infinity && n.length >= 9 && f.length > n.length) d = toBeginning(n, f, Math.floor(n.length / 8)) + 0.5;
        if (d === Infinity) continue;
        // (of two that begin the same, the one that is called just so: «Gurvāṣṭakam», and not its Bengali rendition)
        if (Math.abs(n.length - f.length) > 2) d += 0.2;
        if (!best || d < best.d) best = { d, keys: new Set([s.key]) };
        else if (d === best.d) best.keys.add(s.key);
      }
    if (best?.keys.size === 1) found.add([...best.keys][0]);
  }
  return [...found];
}

const base = (rel: string) => rel.slice(rel.lastIndexOf("/") + 1);
/** the name of a file as it is shown: without its folders, nor its extension */
export const fileName = (rel: string) => base(rel).replace(/(\.(mp3|m4a|wav|wma|ogg|flac|opus|aac))+$/i, "").replace(/_/g, " ").trim();
/** who sings: the first folder, as the user calls it */
export function singerOf(rel: string, singers: SongChoices["singers"] = {}): string {
  const i = rel.indexOf("/");
  return i < 0 ? "" : (singers[rel.slice(0, i)] ?? rel.slice(0, i));
}

/** The song or songs of each recording by what its name says (done once: it is nine hundred names by all the songs). */
export function bySound(entries: Pick<LibEntry, "rel" | "kind">[], songs: Known[]): Map<string, string[]> {
  return new Map(entries.filter((e) => e.kind === "audio").map((e) => [e.rel, songsOf(base(e.rel), songs)]));
}

/** Who sings each song: by what the names say, and what the user chose. By singer; those not known, the last. */
export function whoSings(auto: Map<string, string[]>, choices: SongChoices): Map<string, Recording[]> {
  const out = new Map<string, Recording[]>();
  for (const [rel, said] of auto)
    for (const key of choices.of?.[rel] ?? said) {
      const r: Recording = { rel, singer: singerOf(rel, choices.singers), note: "" };
      const l = out.get(key);
      if (l) l.push(r);
      else out.set(key, [r]);
    }
  for (const l of out.values()) {
    l.sort((a, b) => Number(!a.singer) - Number(!b.singer) || foldName(a.singer).localeCompare(foldName(b.singer)) || a.rel.localeCompare(b.rel, undefined, { numeric: true }));
    for (const singer of new Set(l.map((r) => r.singer))) {
      const his = l.filter((r) => r.singer === singer);
      if (his.length < 2) continue;
      // («Krishna das/Navadvipa 2006/Jaya radhe», and «Krishna das/Jaya radhe 2»)
      const places = his.map((r) => r.rel.split("/").slice(1, -1).join(" · "));
      his.forEach((r, i) => {
        const same = places.filter((p) => p === places[i]).length > 1;
        r.note = [places[i], same ? String(places.slice(0, i + 1).filter((p) => p === places[i]).length) : ""].filter(Boolean).join(" · ");
      });
    }
  }
  return out;
}

/** The choices once a recording is said to be (or not to be) of a song; what its name says is not written down. */
export function choose(choices: SongChoices, auto: Map<string, string[]>, rel: string, key: string, on: boolean): SongChoices {
  const said = auto.get(rel) ?? [];
  const now = (choices.of?.[rel] ?? said).filter((k) => k !== key);
  if (on) now.push(key);
  const { [rel]: _was, ...rest } = choices.of ?? {};
  const same = now.length === said.length && now.every((k) => said.includes(k));
  return { ...choices, of: same ? rest : { ...rest, [rel]: now } };
}
