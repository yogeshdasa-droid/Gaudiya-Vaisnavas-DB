// The recordings of the songs (Whisper, 26-12-2026: «quizás te digo dónde tengo MP3 de los bhajans y kīrtanas y se pueden poner
// en cada canción… sometimes the same song is sung by different artists, would be nice to choose which one»). They are files of a
// folder of the PC, with a folder for each singer; which song each one is, its name says it, written in any way («Gourangera duti
// pada», «Kabe ha'be bolo»). What the name does not say (or says wrong) is what the user chose, kept with the library.
import type { LibEntry } from "./api";
import { foldName } from "./fold";
import { linkLabel } from "./notesLinks";
import { written } from "./verseSets";

/** what the player can play */
export const AUDIO = ["mp3", "m4a", "ogg", "opus", "flac", "wav", "aac"];
export const isAudio = (path: string) => AUDIO.some((x) => path.toLowerCase().endsWith(`.${x}`));

/** a song to look for: its key and the sounds of what it is known by */
export interface Known {
  key: string;
  sounds: string[];
  /** the place of its book: of two songs that begin the same, the one of the book that is before */
  rank?: number;
}
/** a web page where a song is heard (YouTube, SoundCloud…); `singer` "": not said */
export interface SongLink {
  url: string;
  singer: string;
}
/** what the user chose: of a recording, its songs (none: it is of no song); how a singer's folder is shown; and the pages where a
 *  song is heard */
/** how the user calls a recording, and who he says that sings it («»: it is not known), when its file or its folder say it wrong */
export interface Called {
  title?: string;
  singer?: string;
}
export interface SongChoices {
  of?: Record<string, string[]>;
  singers?: Record<string, string>;
  links?: Record<string, SongLink[]>;
  /** of a recording of no song, its group (looseSongs.ts); "": it is in none */
  groups?: Record<string, string>;
  called?: Record<string, Called>;
}
export interface Recording {
  rel: string;
  /** "": not known */
  singer: string;
  /** what the user calls it, if it is not as its song */
  title?: string;
  /** what tells it from another of the same singer: «2», «Navadvipa 2006» */
  note: string;
  /** it is no file, but a page of the web */
  url?: string;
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
  return [...new Set([...new Set(all)].map((s) => sounds(s).replace(/^(sri)+/, "")))].filter((s) => s.length > 5 && !MAHA.test(s));
}
/** the great mantra by itself is no song of the book, and many recordings are of it */
export const MAHA = /^(mah?a?mantr|harekrsn|hareram)/;
/** nor do these say which song it is («Kirtan 3», «Krishna krishna», «Radha govinda») */
export const ANY = /^(kirtana?s?|bajana?s?|sankirtan|krsnkirtan|krsnkrsn|radgabind|radkrsn|raderade|gabindgabind|nitaigaur|prartan|nibedan)$/;

/** the letters that change from `a` to some beginning of `b`; Infinity: more than `most` */
export function toBeginning(a: string, b: string, most: number): number {
  // (only the places at `most` letters of each other: the rest are further. The songs of all the books are half a million pairs)
  const far = most + 1, end = b.length;
  let row: number[] = new Array(end + 2).fill(far), next = [...row], least = 0;
  for (let j = 0; j <= Math.min(end, most); j++) row[j] = j;
  for (let i = 1; i <= a.length; i++) {
    const from = Math.max(1, i - most), to = Math.min(end, i + most), c = a[i - 1];
    least = next[from - 1] = from === 1 ? Math.min(i, far) : far;
    for (let j = from; j <= to; j++) {
      const v = Math.min(row[j - 1] + (c === b[j - 1] ? 0 : 1), row[j] + 1, next[j - 1] + 1);
      next[j] = v;
      if (v < least) least = v;
    }
    next[to + 1] = far;
    if (least > most) return Infinity;
    [row, next] = [next, row];
  }
  return least;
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
    if (f.length < 6 || MAHA.test(f) || ANY.test(f)) continue;
    const most = Math.floor(f.length / 7);
    let best: { d: number; rank: number; keys: Set<string> } | null = null;
    for (const s of songs)
      for (const n of s.sounds) {
        // (one that begins with another letter is another one: «Gadādharāṣṭaka», «Dāmodarāṣṭaka»)
        if (n[0] !== f[0]) continue;
        // (the name of the file is some beginning of the song's, or the other way round: «… doya koro more nitai»)
        let d = toBeginning(f, n, most);
        if (d === Infinity && n.length >= 9 && f.length > n.length) d = toBeginning(n, f, n.length < 12 ? 0 : Math.floor(n.length / 8)) + 0.5;
        if (d === Infinity) continue;
        // (of two that begin the same, the one that is called just so: «Gurvāṣṭakam», and not its Bengali rendition)
        if (Math.abs(n.length - f.length) > 2) d += 0.2;
        const rank = s.rank ?? 0;
        if (!best || d < best.d || (d === best.d && rank < best.rank)) best = { d, rank, keys: new Set([s.key]) };
        else if (d === best.d && rank === best.rank) best.keys.add(s.key);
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

/** who sings it: who the user says, and if he says nobody, its folder */
export const whoIn = (rel: string, choices: SongChoices): string => choices.called?.[rel]?.singer ?? singerOf(rel, choices.singers);
/** what it is called if the user says nothing: by its songs, or by its file, without the number of the disc */
export const plainTitle = (rel: string, keys: string[], names: Map<string, string>): string => keys.map((k) => names.get(k)).filter(Boolean).join(" · ") || fileName(rel).replace(/^\d{1,3}(\s*[-.]\s*|\s+)(?=\p{L})/u, "");
/** The choices with a recording in these songs, whatever it was in before. */
export function ofSongs(choices: SongChoices, auto: Map<string, string[]>, rel: string, keys: string[]): SongChoices {
  let next = choices;
  for (const k of choices.of?.[rel] ?? auto.get(rel) ?? []) if (!keys.includes(k)) next = choose(next, auto, rel, k, false);
  for (const k of keys) next = choose(next, auto, rel, k, true);
  if (!keys.length || next.groups?.[rel] === undefined) return next;
  // (one that is in a song is in no group)
  const { [rel]: _was, ...groups } = next.groups;
  return { ...next, groups };
}
/** The title once its songs change: the one that said what it was (its song's, or its file's) goes with them; one the user made up, not. */
export const titleAfter = (title: string, rel: string, was: string[], keys: string[], names: Map<string, string>): string =>
  [plainTitle(rel, was, names), plainTitle(rel, [], names)].some((x) => foldName(x) === foldName(title.trim())) || !title.trim() ? plainTitle(rel, keys, names) : title;
/** The choices with the title and the singer that the user typed. What it would be called anyway is not written down (nor a title
 *  that is left empty); a singer there is already is that one, however he types it. */
export function callIt(choices: SongChoices, rel: string, plain: string, title: string, singer: string, singers: string[]): SongChoices {
  const [name, typed] = [title, singer].map((s) => s.replace(/\s+/g, " ").trim());
  const who = singers.find((s) => s === typed) ?? singers.find((s) => foldName(s) === foldName(typed)) ?? typed;
  const one: Called = { ...(name && name !== plain && { title: name }), ...(who !== singerOf(rel, choices.singers) && { singer: who }) };
  const next = asItIs(choices, rel);
  return Object.keys(one).length ? { ...next, called: { ...next.called, [rel]: one } } : next;
}
/** the choices with a recording called again as its song or its file */
export function asItIs(choices: SongChoices, rel: string): SongChoices {
  const { [rel]: _was, ...called } = choices.called ?? {};
  return { ...choices, called };
}

/** The song or songs of each recording by what its name says (done once: it is nine hundred names by all the songs). */
export function bySound(entries: Pick<LibEntry, "rel" | "kind">[], songs: Known[]): Map<string, string[]> {
  return new Map(entries.filter((e) => e.kind === "audio").map((e) => [e.rel, songsOf(base(e.rel), songs)]));
}

/** Who sings each song: by what the names say, and what the user chose. By singer; those not known, the last; the pages of the
 *  web after the files. */
export function whoSings(auto: Map<string, string[]>, choices: SongChoices): Map<string, Recording[]> {
  const out = new Map<string, Recording[]>();
  for (const [rel, said] of auto)
    for (const key of choices.of?.[rel] ?? said) {
      const title = choices.called?.[rel]?.title;
      const r: Recording = { rel, singer: whoIn(rel, choices), note: "", ...(title && { title }) };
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
  for (const [key, links] of Object.entries(choices.links ?? {})) {
    if (!links.length) continue;
    const pages = links.map(({ url, singer }) => ({ rel: url, singer: singer || siteOf(url), note: singer ? siteOf(url) : "", url }));
    out.set(key, [...(out.get(key) ?? []), ...pages]);
  }
  return out;
}

const siteOf = (url: string) => linkLabel({ label: "", target: url });
/** the address of a page as it was typed («youtu.be/abc»), whole; null: it is none */
export function pageOf(typed: string): string | null {
  const s = typed.trim();
  if (!s || /\s/.test(s)) return null;
  try {
    const u = new URL(/^[a-z]+:/i.test(s) ? s : `https://${s}`);
    return /^https?:$/.test(u.protocol) && /[^.]\.[^.]/.test(u.hostname) ? u.href : null;
  } catch {
    return null;
  }
}
/** the choices with a page more (or without it) where a song is heard; the same page again changes who sings */
export function withLink(choices: SongChoices, key: string, link: SongLink): SongChoices {
  const had = choices.links?.[key] ?? [];
  const same = had.some((l) => l.url === link.url);
  return { ...choices, links: { ...choices.links, [key]: same ? had.map((l) => (l.url === link.url ? link : l)) : [...had, link] } };
}
export function withoutLink(choices: SongChoices, key: string, url: string): SongChoices {
  const { [key]: had = [], ...rest } = choices.links ?? {};
  const left = had.filter((l) => l.url !== url);
  return { ...choices, links: left.length ? { ...rest, [key]: left } : rest };
}
/** The folder of a singer, by how it is shown («Kṛṣṇa Dāsa» → «Krishna das»); a new one is called as it was typed. Nobody: the one
 *  that is shown as nobody's, or none. */
export function folderOf(singer: string, rels: Iterable<string>, singers: SongChoices["singers"] = {}): string {
  const who = foldName(singer);
  for (const rel of rels) {
    const top = rel.includes("/") ? rel.slice(0, rel.indexOf("/")) : null;
    if (top !== null && (foldName(singerOf(rel, singers)) === who || (who && foldName(top) === who))) return top;
  }
  return singer.trim();
}

/** A recording among all those of its singer. */
export interface Sung {
  rel: string;
  singer: string;
  /** its songs of the book; none, and it is called as its file */
  keys: string[];
  title: string;
  /** its disc; and its file, if the disc has another one called the same */
  note: string;
  /** what it is found by */
  words: string;
}
/** All the recordings by who sings them, those of no song of the book too (the great mantra, kīrtanas); in the order of their
 *  files, which is that of the disc. Those of nobody known, the last. */
export function bySinger(auto: Map<string, string[]>, choices: SongChoices, names: Map<string, string>): { singer: string; list: Sung[] }[] {
  const out = new Map<string, Sung[]>();
  for (const [rel, said] of auto) {
    const singer = whoIn(rel, choices);
    const keys = (choices.of?.[rel] ?? said).filter((k) => names.has(k));
    const plain = plainTitle(rel, keys, names), title = choices.called?.[rel]?.title ?? plain;
    const one = { rel, singer, keys, title, note: rel.split("/").slice(1, -1).join(" · "), words: ` ${written(`${singer} ${title} ${title === plain ? "" : plain} ${rel}`)}` };
    const l = out.get(singer);
    if (l) l.push(one);
    else out.set(singer, [one]);
  }
  // (without the extension: «Jaya radhe» before «Jaya radhe 2»)
  const inOrder = (rel: string) => rel.replace(/(\.\w{2,4})+$/, "");
  for (const l of out.values()) {
    l.sort((a, b) => inOrder(a.rel).localeCompare(inOrder(b.rel), undefined, { numeric: true }));
    const same = new Map<string, number>();
    const called = l.map((r) => `${r.title}|${r.note}`);
    for (const c of called) same.set(c, (same.get(c) ?? 0) + 1);
    for (const [i, r] of l.entries()) if (r.keys.length && same.get(called[i])! > 1) r.note = [r.note, fileName(r.rel)].filter(Boolean).join(" · ");
  }
  return [...out].map(([singer, list]) => ({ singer, list })).sort((a, b) => Number(!a.singer) - Number(!b.singer) || foldName(a.singer).localeCompare(foldName(b.singer)));
}
const typedWords = (typed: string) => foldName(typed.replace(/[’‘'´`]/g, "").replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")).split(" ").filter(Boolean);
/** it has the words typed, whole; the last one may be half typed («maha man» is not of a «Mahārāja») */
export function hasWhole(words: string, typed: string): boolean {
  const all = typedWords(typed);
  return all.every((w, i) => `${words} `.includes(i < all.length - 1 ? ` ${w} ` : ` ${w}`));
}
/** those that have all the words typed; those that have them whole, before */
export function findSung(list: Sung[], typed: string): Sung[] {
  const all = typedWords(typed);
  if (!all.length) return list;
  const has = list.filter((r) => all.every((w) => r.words.includes(` ${w}`)));
  const whole = new Set(has.filter((r) => hasWhole(r.words, typed)));
  return [...whole, ...has.filter((r) => !whole.has(r))];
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
