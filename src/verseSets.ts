// The books made of verses that are not one work (verse_sets.rs): the Śrī Ślokāmṛtam by its chapters and topics, and the Śrī
// Gauḍīya-gīti-guccha and the other song books by their songs (Whisper, 26-12-2026: «también deberían estar en Versos»).
import type { SetPart, SetSection, VerseSet } from "./api";
import { foldName } from "./fold";

/** one of these books, one of its chapters, one of its sections («Versos» opens them) */
export interface SetAt {
  set: number;
  part?: string;
  section?: number;
  /** all its songs, by the alphabet */
  az?: true;
}

/** «Chapter 5 – Nityānanda, Advaita…» → 5 and its name; «1) Nityānanda-tattva» → 1 and its name; a song has no number */
export function numbered(name: string): { n: string; name: string } {
  const m = /^(?:Chapter (\d+\w?) – |(\d+(?:\.\d+)?)\) )(.+)$/.exec(name);
  return m ? { n: m[1] ?? m[2], name: m[3] } : { n: "", name };
}

/** where a section is: a chapter that is not divided is its only section */
export const placeOf = (set: VerseSet, part: SetPart, section: SetSection): SetAt => (part.sections.length === 1 ? { set: set.doc, part: part.name } : { set: set.doc, part: part.name, section: section.ordinal });

/** what is being read: the book, the chapter, and the section if it is one */
export function readSet(sets: VerseSet[], at: SetAt): { set?: VerseSet; part?: SetPart; section?: SetSection } {
  const set = sets.find((s) => s.doc === at.set);
  // (a book that is not divided is its only part)
  const part = set?.parts.length === 1 && !at.az ? set.parts[0] : set?.parts.find((p) => p.name === at.part);
  const section = part && (part.sections.length === 1 ? part.sections[0] : part.sections.find((s) => s.ordinal === at.section));
  return { set, part, section };
}

export interface SetStep {
  at: SetAt;
  name: string;
}
/** the sections before and after one, from a chapter to the next */
export function setSteps(set: VerseSet, section: SetSection): [SetStep | null, SetStep | null] {
  const all = set.parts.flatMap((part) => part.sections.map((s) => ({ part, s })));
  const i = all.findIndex((x) => x.s.ordinal === section.ordinal);
  const step = (x?: (typeof all)[number]): SetStep | null => x ? { at: placeOf(set, x.part, x.s), name: numbered(x.s.name || x.part.name).name } : null;
  return i < 0 ? [null, null] : [step(all[i - 1]), step(all[i + 1])];
}

/** the sections of a chapter, with the name of each group before the first one of it */
export function grouped(sections: SetSection[]): { group: string; sections: SetSection[] }[] {
  const out: { group: string; sections: SetSection[] }[] = [];
  for (const s of sections) {
    const last = out[out.length - 1];
    if (last && last.group === s.group) last.sections.push(s);
    else out.push({ group: s.group, sections: [s] });
  }
  return out;
}

/** A song in the list by the alphabet (Whisper, 26-12-2026: «sí, añade la lista A–Z de canciones»). */
export interface Song {
  at: SetAt;
  name: string;
  author: string;
  /** how it begins, if its name does not say it: «namāmīśvaraṁ…», of the Dāmodarāṣṭaka */
  first: string;
  verses: number;
  letter: string;
  /** what it is found by */
  words: string;
}

/** words without their signs, and «ha’be» one word: «‘Gaurāṅga’ Bôlite Ha’be» → «gauranga bolite habe» */
const plain = (s: string) => foldName(s.replace(/[’‘'´`]/g, "").replace(/[^\p{L}\p{M}\p{N}]+/gu, " "));
/** …and as other books write them: «ĵadi» is «yadi», and «kôri», «kari» */
export const written = (s: string) => `${plain(s)} ${plain(s.normalize("NFC").replace(/ô/g, "a").replace(/ĵ/g, "y").replace(/Ĵ/g, "Y"))}`;

/** how a song begins, only if it does not begin as its name */
export function firstLine(s: SetSection): string {
  const [name, first] = [plain(s.name), plain(s.first)].map((x) => x.replace(/ /g, "").replace(/^sri/, ""));
  return name && first && (first.startsWith(name.slice(0, 10)) || name.startsWith(first)) ? "" : s.first;
}

const orderOf = (name: string) => plain(name).trim().replace(/^sri (?=.)/, "");
/** by the alphabet; «Śrī» does not count, as in the other lists: «Śrī Dāmodarāṣṭakam» is in the D */
export const inOrder = <S extends { name: string }>(songs: S[]): S[] =>
  songs
    .map((s) => ({ s, k: orderOf(s.name) }))
    .sort((a, b) => a.k.localeCompare(b.k))
    .map((x) => x.s);

/** the songs of a book by the alphabet */
export function songsAZ(set: VerseSet): Song[] {
  return inOrder(
    set.parts.flatMap((part) =>
      part.sections.map((s) => {
        const name = s.name || part.name;
        const words = ` ${[name, s.first, s.author, part.name, s.group].map(written).join(" ")}`;
        return { at: placeOf(set, part, s), name, author: s.author, first: firstLine(s), verses: s.verses, letter: (orderOf(name)[0] ?? "#").toUpperCase(), words };
      }),
    ),
  );
}

/** the songs that have all the words typed (the last one may be half typed), those that are called so before the others */
export function findSongs(songs: Song[], typed: string): Song[] {
  const q = plain(typed.replace(/ee/gi, "i").replace(/oo/gi, "u"));
  const words = q.split(" ").filter(Boolean);
  if (!words.length) return songs;
  const has = songs.filter((s) => words.every((w) => s.words.includes(` ${w}`)));
  const called = (s: Song) => ` ${written(s.name)}`.includes(` ${q}`);
  return [...has.filter(called), ...has.filter((s) => !called(s))];
}

/** the number of a stanza («1», «1-2»), and not a reference */
export const isStanza = (label: string) => /^\d+(?:[-–]\d+)?$/.test(label);
