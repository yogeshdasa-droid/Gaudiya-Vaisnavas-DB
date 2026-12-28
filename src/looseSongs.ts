// The recordings that are of no song of the books (Whisper, 26-12-2026: «if they are not all of them, and some are without linked,
// can you make me a section in “Canciones” so I can listen to them and put them somewhere»). A third of them are the great mantra,
// and many others kīrtanas without a name: those are put in groups by themselves, by what their name says. Of the rest, the songs
// that sound the closest are said, and the user puts each one in its song or in a group, which may be one of his own.
import { foldName } from "./fold";
import { ANY, choose, fileName, Known, knownBy, MAHA, saidBy, SongChoices, sounds, toBeginning } from "./songAudio";

/** the groups there are always; those of the user are called as he typed them (without the «*» of these) */
export const GROUPS = ["*maha", "*kirtan", "*prayers", "*gita"] as const;
export type Group = (typeof GROUPS)[number];
export const isOurs = (group: string): group is Group => (GROUPS as readonly string[]).includes(group);

/** names of the Lord, and what is called out between them: a recording that says only this is a kīrtana of them */
const NAMES = new Set("bala balarama bhaja bhajan bol bolo caitanya chaitanya deva gaur gaura gauranga giridhari gopal gopala govinda gour gouranga hari haribol hare jai jay jaya kesava krishna krsna krisna madhava nama narayana nitai nitay nityananda radha radhe rama raman ramana ram shri shyam shyama sita sri syam syama vasudeva yugala".split(" "));
/** how the songs of the Gīta-govinda begin, or their refrain, when the file does not say the book (the first two are in the song
 *  books: «Pralaya-payodhi-jale», «Śrita-kamalā») */
const GITA = /^(lalitalabang|candancarcit|sancaradadar|raseharimiha|nibri?tnikunj|mamijamcalit|nindaticandan|stanbinihit|bahatimalaj|ratisukasar|kati?tasamaj|smarasamar|samuditmadan|aniltaral|rajanijanit|jahimadab|harirabisar|badasijadi|prijecarusil|biracitcatu|manjutarkunj|kurujadunandan)/;

/** The group of a recording by its name; null: its name does not say it. */
export function groupOf(rel: string): Group | null {
  const name = fileName(rel), said = saidBy(name).map((s) => sounds(s).replace(/^(sri)+/, ""));
  if (/gita[\s_-]*govinda/.test(foldName(rel)) || said.some((s) => GITA.test(s))) return "*gita";
  if (said.some((s) => MAHA.test(s) || /^mana?mantr/.test(s))) return "*maha";
  const words = foldName(name).split(/[^\p{L}]+/u).filter((w) => w.length > 2);
  if (words.some((w) => /^(prayers?|mantras?|stotras?|slokas?|pranamas?)$/.test(w))) return "*prayers";
  if (words.some((w) => /kirt+ana?s?$/.test(w)) || said.some((s) => ANY.test(s) && !/^(bajan|prartan|nibedan)/.test(s))) return "*kirtan";
  return words.length > 1 && words.every((w) => NAMES.has(w)) ? "*kirtan" : null;
}

/** the group it is in: what the user said, or what its name says («»: it is nowhere yet) */
export const placed = (choices: SongChoices, rel: string): string => choices.groups?.[rel] ?? groupOf(rel) ?? "";

/** The songs that sound the closest to a name that does not say it clearly: up to `most`, the closest first. */
export function nearSongs(rel: string, songs: Known[], most = 3, not: string[] = []): string[] {
  const found = new Map<string, number>();
  for (const said of saidBy(fileName(rel))) {
    const f = sounds(said).replace(/^(sri)+/, "");
    if (f.length < 5 || MAHA.test(f) || ANY.test(f)) continue;
    // (a letter in four; and in a short name, none)
    const far = f.length < 7 ? 0 : Math.floor(f.length / 4);
    for (const s of songs) {
      if (not.includes(s.key)) continue;
      let least = found.get(s.key) ?? Infinity;
      for (const n of s.sounds) {
        let d = toBeginning(f, n, far) / f.length;
        // (one that begins with another letter is seldom the same: «Kaha mora» and «Hā hā mora», but not «Gadādharāṣṭaka»)
        if (n[0] !== f[0] && d > 0.14) d = Infinity;
        // (called by some words of its middle; or its file says more than the book)
        if (f.length >= 8 && n.includes(f)) d = Math.min(d, 0.12);
        if (n.length >= 8 && f.length > n.length && n[0] === f[0]) d = Math.min(d, toBeginning(n, f, Math.floor(n.length / 5)) / n.length + 0.05);
        if (d < least) least = d;
      }
      if (least < Infinity) found.set(s.key, least);
    }
  }
  const rank = new Map(songs.map((s) => [s.key, s.rank ?? 0]));
  return [...found].sort((a, b) => a[1] - b[1] || rank.get(a[0])! - rank.get(b[0])!).slice(0, most).map(([k]) => k);
}
/** a recording as the user calls it, to look for what sounds like it: «Unknown bhajan», once it has a title, is like that song */
export const heardAs = (choices: SongChoices, rel: string): string => choices.called?.[rel]?.title?.replace(/\//g, " ") ?? rel;
/** the user's own groups, to look for them by how they sound: «Krsna jinka nama hai» is said of «Krishna jin ka naam hai» too */
export const ownGroups = (choices: SongChoices): string[] => [...new Set(Object.values(choices.groups ?? {}))].filter((g) => g && !isOurs(g)).sort((a, b) => foldName(a).localeCompare(foldName(b)));
export const nearGroups = (rel: string, own: string[]): string[] => nearSongs(rel, own.map((g) => ({ key: g, sounds: knownBy(g, "") })), 1);

const without = <V>(all: Record<string, V> | undefined, rel: string): Record<string, V> => {
  const { [rel]: _was, ...rest } = all ?? {};
  return rest;
};
/** It is of this song (and in no group). */
export const putInSong = (choices: SongChoices, auto: Map<string, string[]>, rel: string, key: string): SongChoices => ({ ...choose(choices, auto, rel, key, true), groups: without(choices.groups, rel) });
/** They are in this group («»: nowhere), and of no song; what their name says is not written down. */
export function putInGroup(choices: SongChoices, auto: Map<string, string[]>, rels: string[], group: string): SongChoices {
  const own = group.trim().replace(/^\*+/, "");
  const g = isOurs(group) ? group : (ownGroups(choices).find((x) => foldName(x) === foldName(own)) ?? own);
  let { of, groups } = choices;
  for (const rel of rels) {
    if ((of?.[rel] ?? auto.get(rel) ?? []).length) of = { ...of, [rel]: [] };
    groups = without(groups, rel);
    if (g !== (groupOf(rel) ?? "")) groups[rel] = g;
  }
  return { ...choices, of, groups };
}
/** as they were before being put */
export function putBack(choices: SongChoices, was: SongChoices, rels: string[]): SongChoices {
  const of = { ...choices.of }, groups = { ...choices.groups };
  for (const rel of rels) {
    if (was.of?.[rel]) of[rel] = was.of[rel];
    else delete of[rel];
    if (was.groups?.[rel] !== undefined) groups[rel] = was.groups[rel];
    else delete groups[rel];
  }
  return { ...choices, of, groups };
}
/** one of his groups, by another name (that of another one: they are one) */
export const renameGroup = (choices: SongChoices, from: string, to: string): SongChoices => {
  const name = to.trim().replace(/^\*+/, "");
  return name ? { ...choices, groups: Object.fromEntries(Object.entries(choices.groups ?? {}).map(([rel, g]) => [rel, g === from ? name : g])) } : choices;
};
