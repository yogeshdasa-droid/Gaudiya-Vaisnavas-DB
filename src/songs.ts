// The songs of all the song books that are song by song, each one once (Whisper, 26-12-2026: «sí, pon las canciones de esos
// cancioneros una a una»). A song that several books have is that of the first one (verse_sets.rs has them in order, the
// Gauḍīya-gīti-guccha before the others), so that its recordings and links are of all of them.
import type { VerseSet } from "./api";
import { Known, knownBy, songKey, sounds, toBeginning } from "./songAudio";
import { inOrder, placeOf, SetAt, Song, songsAZ } from "./verseSets";

export interface SongPlace {
  at: SetAt;
  /** the book */
  title: string;
}
export interface AllSongs {
  /** by the alphabet, each one where its first book has it */
  songs: (Song & { key: string })[];
  /** the books that have each song, by its key */
  places: Map<string, SongPlace[]>;
  names: Map<string, string>;
  /** what the recordings are looked for by */
  known: Known[];
  /** the song that is in a place of any of the books («»: none) */
  keyAt: (at: SetAt) => string;
}

const placeKey = (at: SetAt) => `${at.set}|${at.part ?? ""}|${at.section ?? ""}`;

const LONG = 48;
/** The sounds of the first lines of a song; and without what is called out before it («Hari he!», «(prabhu he!)»), that a book
 *  may write or not; and with what is in brackets («jaya rādhā-mādhava (jaya) kuñja-bihārī»). */
export function beginning(lines: string): string[] {
  const s = lines.replace(/\([^)]*\)|\[[^\]]*\]/g, " ").trim();
  const all = lines.replace(/[()[\]]/g, " ").trim();
  const ways = new Set([s, s.replace(/^[^!\n]{2,14}!\s*/, "").trim(), all].map((x) => x.replace(/\s+/g, " ")));
  return [...new Set([...ways].map((x) => sounds(x).slice(0, LONG + 12)))].filter((x) => x.length >= 16);
}
/** How far two songs are from beginning so (0: letter by letter; Infinity: they are not the same one). */
export function apart(a: string[], b: string[]): number {
  let least = Infinity;
  for (const x of a)
    for (const y of b) {
      if (x.slice(0, 2) !== y.slice(0, 2)) continue;
      const [less, more] = x.length < y.length ? [x, y] : [y, x];
      const some = less.slice(0, LONG);
      least = Math.min(least, toBeginning(some, more, Math.floor(some.length / 5)) / some.length);
    }
  return least;
}

/** the other name that a song has in brackets in the books that came after: «Kabe Gaura-vane (Siddhi-lālasā)», «… (Vāsantī-rāsa)» */
const alsoCalled = (name: string) =>
  [...name.matchAll(/\(([^)]+)\)/g)]
    .map((m) => m[1].normalize("NFC").replace(/^(śrī\s+)+/i, ""))
    .flatMap((s) => [s, s.replace(/[\s-]+/g, "")]) // («Radhikastava»)
    .map(sounds)
    .filter((s) => s.length >= 9 && !s.includes("kirtan"));

export function allSongs(sets: VerseSet[]): AllSongs {
  const keys = new Map<string, string>();
  const places: AllSongs["places"] = new Map();
  const names: AllSongs["names"] = new Map();
  const known = new Map<string, Known>();
  /** the songs that each name is of, and how sure it is: the book that says it, and whether it is its whole name (the least, the surest) */
  const named = new Map<string, Map<string, number>>();
  const name_ = (sound: string, key: string, sure: number) => {
    const of = named.get(sound) ?? named.set(sound, new Map()).get(sound)!;
    of.set(key, Math.min(of.get(key) ?? Infinity, sure));
  };
  const songs: AllSongs["songs"] = [];
  const before: { key: string; begins: string[]; song: Song }[] = [];
  for (const [rank, set] of sets.filter((s) => s.songs).entries()) {
    const here = new Map(songsAZ(set).map((s) => [placeKey(s.at), s]));
    const own: typeof before = [];
    for (const part of set.parts)
      for (const s of part.sections) {
        const at = placeOf(set, part, s), name = s.name || part.name, song = here.get(placeKey(at))!, begins = beginning(s.begins);
        let same: { d: number; one: (typeof before)[number] } | null = null;
        for (const one of before) {
          const d = apart(one.begins, begins);
          if (d < (same?.d ?? Infinity)) same = { d, one };
        }
        let key = same?.one.key ?? songKey(name);
        if (same) same.one.song.words += song.words;
        else {
          // (two that are called the same, in two books or in one of those that came after)
          if (rank > 0 && names.has(key)) key = songKey(`${name} ${s.first}`);
          const one = { ...song, key };
          songs.push(one);
          own.push({ key, begins, song: one });
          names.set(key, name);
        }
        keys.set(placeKey(at), key);
        places.set(key, [...(places.get(key) ?? []), { at, title: set.title }]);
        if (!known.has(key)) known.set(key, { key, rank, sounds: [] });
        const whole = sounds(name).replace(/^(sri)+/, "");
        // (what the books that came after say in brackets is another name, and not the end of this one)
        for (const x of rank > 0 ? [...knownBy(name.replace(/\([^)]*\)/g, " "), s.first), ...alsoCalled(name)] : knownBy(name, s.first)) name_(x, key, rank * 2 + (x === whole ? 0 : 1));
      }
    before.push(...own);
  }
  // A name is of the song that the best book calls so: «Śrī Gurvāṣṭakam» is that one, and not «Śrī Gurvāṣṭakam (Bengali
  // Rendition)», nor the «Śrī Guruvāṣṭakam (versión en bengalí)» of another book, that is a letter away.
  const surest = [...named].map(([sound, of]) => ({ sound, of, sure: Math.min(...of.values()) }));
  const near = new Map<string, typeof surest>();
  for (const x of surest) near.set(x.sound.slice(0, 2), [...(near.get(x.sound.slice(0, 2)) ?? []), x]);
  for (const { sound, of, sure } of surest)
    for (const [key, n] of of) {
      const book = Math.floor(n / 2);
      const others = n > sure || (book > 0 && sound.length >= 9 && near.get(sound.slice(0, 2))!.some((y) => y.sound !== sound && Math.abs(y.sound.length - sound.length) < 2 && Math.floor(y.sure / 2) < book && y.of.get(key) !== y.sure && toBeginning(sound, y.sound, 1) <= 1));
      if (!others) known.get(key)!.sounds.push(sound);
    }
  return { songs: inOrder(songs), places, names, known: [...known.values()], keyAt: (at) => keys.get(placeKey(at)) ?? "" };
}
