// The list of everything there is (catalog.ts), made of what each part of the app already has: the recordings of Śrīla Gurudeva,
// the songs, the libraries of the records (Śrīla Prabhupāda's lectures and videos…), the texts of the app, the records and the
// tīrthas. And the words looked for inside all those texts. For «Advanced search» and the search box on top (28-12-2026).
import { useEffect, useMemo, useRef, useState } from "react";
import { api, Bookish, DocListItem, FoundEverywhere, LibEntry, PersonListItem, Place } from "../api";
import { audioKey, useAudioData } from "../audioData";
import { bare, booksIn, booksInApp, bracketPlace, dateIn, hayOf, inOrder, InText, Item, langOfText, Match, matching, placeInHead, Type, typeOf, unescaped, whoAmong } from "../catalog";
import type { Term } from "../fold";
import { Lang, T } from "../i18n";
import { LECTURES, readTitle } from "../lectures";
import { bySinger } from "../songAudio";
import type { SetAt } from "../verseSets";
import { ANTHOLOGY } from "./Anthology";
import { langShown, Rec, Written, writtenByDate } from "./Audios";
import { placeIn } from "./audios/names";
import { commonPrefix, LibFile, prettyTitle } from "./PersonLibrary";
import { titleOfRec, useRecordings } from "./recordings";
import { useSongs } from "./Songs";

/** the record of Śrīla Gurudeva: whose recordings and written lectures they are */
const GURUDEVA = 1809;
const PRABHUPADA = 125;
/** how the singers of these two are called in the folders of songs */
const SINGERS: Record<string, number> = { "Śrīla Gurudeva": GURUDEVA, "Śrīla Prabhupāda": PRABHUPADA };
/** the first year that his lectures were written down: the ones before, among them, are of others («1930 · Śrī Vyāsa Pūjā») */
const HIS_FIRST = 1980;
/** the collections that are texts about someone */
const LIFE = new Set(["Fichas", "Texto principal", "Nandgram Dham", "Gaṇoddeśa", "Vraja-Nitya-līlā", "Caitanya-bhāgavata", "Vraja", "Śrīmad-Bhāgavatam"]);

export interface Lib {
  id: number;
  entries: LibEntry[];
}

// ------------------------------------------------------------------ what is read once

/** the folders are read again after this (a video put in one of them is seen without closing the app) */
const FRESH = 60_000;
let libs: { at: number; read: Promise<Lib[]>; now?: Lib[] } | null = null;
async function readLibs(): Promise<Lib[]> {
  const ids = await api.libraryIds();
  const all = await Promise.all(ids.map((id) => api.getLibrary(id).then((v) => ({ id, entries: v.entries }), () => ({ id, entries: [] }))));
  return all.filter((l) => l.entries.length);
}
const sameLibs = (a: Lib[], b: Lib[]) => a.length === b.length && a.every((l, i) => l.id === b[i].id && l.entries.length === b[i].entries.length && l.entries.every((e, k) => e.rel === b[i].entries[k].rel && e.subs === b[i].entries[k].subs));
/** `on`: whether they are wanted yet */
function useLibs(on = true): Lib[] | null {
  const [now, setNow] = useState<Lib[] | null>(libs?.now ?? null);
  useEffect(() => {
    if (!on) return;
    let alive = true;
    if (!libs || Date.now() - libs.at > FRESH) {
      const before = libs?.now;
      // (the same list as before is the same object: nothing is made again)
      const read = readLibs().then((l) => (before && sameLibs(before, l) ? before : l));
      const mine: NonNullable<typeof libs> = { at: Date.now(), read, now: before };
      libs = mine;
      read.then((l) => (mine.now = l), () => libs === mine && (libs = null));
    }
    libs.read.then((l) => alive && setNow(l), () => alive && setNow([]));
    return () => void (alive = false);
  }, [on]);
  return now;
}

let samples: { docs: DocListItem[]; read: Promise<Bookish> } | null = null;
let samplesNow: Bookish | null = null;
/** how each text begins and a piece of it; while they are read again (a text that is new), those of before */
function useSamples(docs: DocListItem[]): Bookish | null {
  const [now, setNow] = useState(samplesNow);
  useEffect(() => {
    if (!docs.length) return;
    let alive = true;
    if (samples?.docs !== docs) samples = { docs, read: api.docSamples() };
    samples.read.then(
      (s) => {
        samplesNow = s;
        if (alive) setNow(s);
      },
      () => (samples = null),
    );
    return () => void (alive = false);
  }, [docs]);
  return now;
}
let writtenNow: { docs: DocListItem[]; byDate: Map<string, Written[]> } | null = null;
function useWrittenDays(docs: DocListItem[]): Map<string, Written[]> | null {
  const [now, setNow] = useState(writtenNow?.docs === docs ? writtenNow.byDate : null);
  useEffect(() => {
    let alive = true;
    if (docs.length && writtenNow?.docs !== docs)
      void writtenByDate(docs).then(({ byDate }) => {
        writtenNow = { docs, byDate };
        if (alive) setNow(byDate);
      });
    return () => void (alive = false);
  }, [docs]);
  return now;
}

/** what was made with the same things is not made again (coming back to the page) */
const made = new Map<string, { from: unknown[]; list: unknown }>();
function once<R>(what: string, from: unknown[], make: () => R): R {
  const m = made.get(what);
  if (m && m.from.length === from.length && m.from.every((x, i) => x === from[i])) return m.list as R;
  const list = make();
  made.set(what, { from, list });
  return list;
}

// ------------------------------------------------------------------ each kind of thing

const item = (x: Omit<Item, "hay" | "all"> & { hay: string }): Item => ({ ...x, all: `${x.hay}${hayOf(x.who, x.place)}` });
/** «SB 1.8.28», for the names that write it another way («Srimad Bhagavatam 1.8.28») */
const verseWords = (b: { books: string[]; verse: string }) => [b.books.join(" "), b.verse].join(" ");

function recItems(recs: Rec[], kind: "audio" | "video", own: ReturnType<typeof useAudioData>, days: Map<string, Written[]> | null, who: string, t: T, lang: Lang): Item[] {
  return recs.map((r) => {
    const title = titleOfRec(r, own, t, lang);
    const mine = own[audioKey(r.name)];
    const w = mine?.doc !== undefined ? { doc: mine.doc, ord: mine.ord } : r.date.length === 10 ? days?.get(r.date)?.find((d) => !mine?.hide?.includes(d.ord === undefined ? `${d.doc}` : `${d.doc}:${d.ord}`)) : undefined;
    const b = booksIn(`${title} ${r.name}`);
    // («Year 1991-92»: the two of them)
    const two = r.year.match(/^(\d{4})-(\d{1,4})$/);
    return item({
      key: `${kind}:${r.rel}`,
      kind,
      title,
      date: r.date,
      years: two ? [two[1], two[1].slice(0, 4 - two[2].length) + two[2]] : r.year ? [r.year] : [],
      place: r.place,
      who,
      lang: r.lang === "none" ? "" : r.lang,
      type: typeOf(r.name, r.origin) || (r.lang === "other" ? "other" : "lecture"),
      ...b,
      text: !!w,
      doc: w && { id: w.doc, ordinal: w.ord },
      hay: hayOf(title, r.name.replace(/\.[^.]+$/, ""), r.origin, r.date, r.part, verseWords(b)),
      open: { rec: kind, rel: r.rel, playable: r.playable },
    });
  });
}

type SongAudio = NonNullable<ReturnType<typeof useSongs>>["audio"];
function songItems(a: SongAudio, persons: PersonListItem[]): Item[] {
  const among = whoAmong(persons.map((p) => p.name));
  const who = (singer: string) => persons.find((p) => p.id === SINGERS[singer])?.name ?? among(singer);
  return bySinger(a.auto, a.choices, a.names).flatMap(({ singer, list }) =>
    list.map((s) =>
      item({
        key: `song:${s.rel}`,
        kind: "audio",
        title: s.title,
        date: "",
        years: [],
        place: "",
        who: who(singer),
        lang: "",
        type: "song",
        books: [],
        verse: "",
        text: s.keys.length > 0,
        hay: hayOf(s.title, singer, s.rel.replace(/\.[^.]+$/, "").replace(/\//g, " ")),
        open: { song: s.rel, by: singer },
      }),
    ),
  );
}

/** where the words of each recording are in the books of songs, for the click on them */
function whereSongs(a: SongAudio): Map<string, SetAt> {
  const at = new Map(a.all.songs.map((s) => [s.key, s.at]));
  const out = new Map<string, SetAt>();
  for (const { list } of bySinger(a.auto, a.choices, a.names)) for (const s of list) for (const k of s.keys.slice(0, 1)) if (at.has(k)) out.set(`song:${s.rel}`, at.get(k)!);
  return out;
}

/** «29-03-1994 · Bhubaneswar» (prettyTitle) → the day, and where */
function readDay(said: string): { date: string; place: string } {
  const [d, ...rest] = said.split(" · ");
  const m = d.match(/^(\d\d)-(\d\d)-(\d{4})$/);
  return { date: m ? `${m[3]}-${m[2]}-${m[1]}` : "", place: m ? rest.join(" · ") : said };
}

/** the files of the libraries, and which of them is each text of the index (the subtitles are of their video) */
function libItems(all: Lib[], docs: DocListItem[], persons: PersonListItem[]): Omit<LibCatalog, "ready"> {
  const name = new Map(persons.map((p) => [p.id, p.name]));
  const items: Item[] = [];
  const keyOf = new Map<string, string>();
  const later = new Map<number, string[]>();
  const seen = new Set<string>();
  // the places that the names of the lectures say apart («(Melbourne)»), to know them in a title («Morning Walks, Melbourne, 1974»)
  const towns = new Map<string, string>();
  for (const { id, entries } of all) {
    const who = name.get(id) ?? "";
    const prefix = commonPrefix(entries);
    const called = (e: LibEntry) => (e.title ? { title: unescaped(e.title).replace(/_/g, " ").replace(/\s+/g, " ").trim(), date: "" } : prettyTitle(e.name, prefix));
    // a book that the app has as a text is that text, and it is not here twice
    const there = booksInApp(entries.filter((e) => e.kind === "book" && /\.pdf$/i.test(e.name)).map((e) => ({ rel: e.rel, name: e.name, title: called(e).title })), docs, who, ["Libros", ANTHOLOGY]);
    later.set(id, [...there.keys()]);
    for (const e of entries) {
      if (e.kind === "image" || e.kind === "subtitle" || e.kind === "other") continue;
      const doc = there.get(e.rel);
      if (doc !== undefined) {
        keyOf.set(`${id}|${e.rel}`, `doc:${doc}`);
        continue;
      }
      const key = `lib:${id}:${e.rel}`;
      // the same file in the library of another one
      const same = `${e.name}|${e.size}`;
      if (e.kind === "book" && seen.has(same)) continue;
      seen.add(same);
      keyOf.set(`${id}|${e.rel}`, key);
      if (e.subs) keyOf.set(`${id}|${e.subs}`, key);

      const page = e.kind === "page" || (e.kind === "book" && /\.(txt|docx?|md)$/i.test(e.name));
      const dated = unescaped(e.name).match(/^(\d{4}(?:-\d\d){0,2})\s+(.+)\.(?:md|txt)$/i);
      let title: string, date: string, years: string[], place: string;
      if (dated) {
        ({ title, place } = bracketPlace(dated[2]));
        place = (place && placeIn(place)) || place;
        if (place) towns.set(bare(place), place);
        date = dated[1];
        years = [date.slice(0, 4)];
      } else {
        const c = called(e);
        // («04 · The Acharya (31 min)»: its number in the folder and what it lasts are not its name)
        title = c.title.replace(/^\d{1,3}\s·\s/, "").replace(/\s*\(\d+ min\)$/, "");
        const day = readDay(c.date), said = dateIn(title);
        date = day.date || said.date;
        years = day.date ? [day.date.slice(0, 4)] : said.years;
        place = day.place || (e.kind === "video" ? placeIn(title) : "");
      }
      const b = booksIn(title);
      // (without the first folder: «Conversations & Walks» has lectures too)
      const dir = e.dir.split("/").slice(1).filter((d) => !/^\d{4}$/.test(d)).join(" / ");
      const type: Type | "" =
        e.kind === "book" && !page
          ? ""
          : page
            ? /purport/i.test(dir) ? "lecture" : typeOf(title, dir) || (/^other$/i.test(dir) ? "other" : "lecture")
            : typeOf(title, e.kind === "audio" || /kirtan/i.test(dir) ? dir : "") || (e.kind === "audio" || id !== PRABHUPADA || b.books.length || /lecture|class\b|address/i.test(title) ? "lecture" : "film");
      items.push(
        item({
          key,
          kind: page ? "document" : (e.kind as "book" | "audio" | "video"),
          title,
          date,
          years,
          place,
          who,
          lang: langOfText(title, "") || (page || (id === PRABHUPADA && e.kind === "video") ? "en" : ""),
          type,
          ...b,
          text: e.kind !== "audio" && (e.kind !== "video" || !!e.subs),
          hay: hayOf(title, date, place, unescaped(e.name).replace(/\.[^.]+$/, ""), verseWords(b)),
          photo: e.cover ?? undefined,
          open: { lib: id, rel: e.rel },
        }),
      );
    }
  }
  const town = new RegExp(`(?<![a-z])(${[...towns.keys()].filter((k) => k.length > 3 && /^[a-z ]+$/.test(k)).sort((a, b) => b.length - a.length).join("|") || "-"})(?![a-z])`);
  for (const [i, x] of items.entries()) {
    if (x.place || x.kind !== "video") continue;
    const m = bare(x.title).match(town);
    if (m) items[i] = item({ ...x, place: towns.get(m[1])! });
  }
  return { items, keyOf, later, entries: new Map(all.flatMap((l) => l.entries.map((e) => [`${l.id}|${e.rel}`, e] as const))) };
}

/** a text that is a part of someone's record: it is not another thing besides the record */
const lifeOf = (d: DocListItem) => (d.personId !== null && (LIFE.has(d.dir.split("/")[0]) || /^Biography of /.test(d.title)) ? d.personId : null);

function docItems(docs: DocListItem[], persons: PersonListItem[], read: Bookish | null): Item[] {
  const named = new Map(persons.map((p) => [p.name, p.name]));
  const gurudeva = persons.find((p) => p.id === GURUDEVA)?.name ?? "";
  const sample = new Map((read ?? []).map(([id, head, piece]) => [id, { head, piece }]));
  const out: Item[] = [];
  for (const d of docs) {
    const [root, sub] = d.dir.split("/");
    // the verses have their own search
    if (root === "Versos" || lifeOf(d) !== null) continue;
    const s = sample.get(d.id);
    const book = root === "Libros" || root === "Maps & Others";
    const theirs = root === LECTURES || root === ANTHOLOGY || root.startsWith("Lectures of ") || /^Nārāyaṇa Mahārāja/.test(sub ?? "");
    const lecture = root === LECTURES || root === ANTHOLOGY || root.startsWith("Lectures of ");
    let title = d.title, date = "", years: string[] = [], place = "";
    if (root === LECTURES) {
      const r = readTitle(d.title);
      title = r.name;
      date = r.date || sub?.match(/^\d{4}$/)?.[0] || "";
      years = date ? [date.slice(0, 4)] : [];
      place = placeInHead(s?.head ?? "", placeIn);
    } else if (root === ANTHOLOGY) {
      ({ date, years } = dateIn(d.title));
      place = placeIn(d.title);
    }
    const b = booksIn(title);
    out.push(
      item({
        key: `doc:${d.id}`,
        kind: book ? "book" : "document",
        title,
        date,
        years,
        place,
        who: theirs && !(+date.slice(0, 4) < HIS_FIRST && date) ? gurudeva : book && sub ? named.get(sub) ?? "" : "",
        lang: langOfText(`${d.title}${/español/i.test(sub ?? "") ? " español" : ""}`, s?.piece ?? ""),
        type: book ? "" : lecture ? typeOf(title) || "lecture" : LIFE.has(root) || /^Biography/.test(d.title) ? "life" : "other",
        ...b,
        text: true,
        hay: hayOf(d.title, root === LECTURES ? undefined : sub, place, verseWords(b)),
        open: { doc: d.id },
      }),
    );
  }
  return out;
}

const plain = { date: "", years: [], place: "", who: "", lang: "", type: "" as const, books: [], verse: "", text: true };

// ------------------------------------------------------------------ all together

/** what there is in the libraries of the records */
export interface LibCatalog {
  items: Item[];
  /** the files, by their library and their path: to play them */
  entries: Map<string, LibEntry>;
  /** what has the words, from the paths of the index to the things of the list */
  keyOf: Map<string, string>;
  /** of each library, the books that are not read for the index: the app has their text */
  later: Map<number, string[]>;
  /** everything has been read */
  ready: boolean;
}
/** Only the libraries of the records, for the search box on top (which has the rest by its own way). */
export function useLibCatalog(docs: DocListItem[], persons: PersonListItem[], on: boolean): LibCatalog {
  const files = useLibs(on);
  return useMemo(() => ({ ...once("libs", [files, docs, persons], () => libItems(files ?? [], docs, persons)), ready: !!files }), [files, docs, persons]);
}

export interface Catalog extends LibCatalog {
  byKey: Map<string, Item>;
  /** the recordings, by their thing in the list: to play them */
  recs: Map<string, Rec>;
  /** the records that each text of a record is of */
  lives: Map<number, number>;
  /** where the words of a song are, by its thing in the list */
  songAt: Map<string, SetAt>;
}

export function useCatalog(p: { t: T; lang: Lang; docs: DocListItem[]; persons: PersonListItem[]; places: Place[] }): Catalog {
  const { t, lang, docs, persons, places } = p;
  const recordings = useRecordings();
  const own = useAudioData();
  const days = useWrittenDays(docs);
  const songs = useSongs(docs)?.audio ?? null;
  const files = useLibs();
  const read = useSamples(docs);
  return useMemo(() => {
    const gurudeva = persons.find((x) => x.id === GURUDEVA)?.name ?? "";
    const audio = once("audio", [recordings?.audio, own, days, gurudeva, lang], () => recItems((recordings?.audio ?? []).filter((r) => langShown(r.lang)), "audio", own, days, gurudeva, t, lang));
    const video = once("video", [recordings?.video, own, days, gurudeva, lang], () => recItems(recordings?.video ?? [], "video", own, days, gurudeva, t, lang));
    const sung = once("songs", [songs, persons], () => (songs ? songItems(songs, persons) : []));
    const lib = once("libs", [files, docs, persons], () => libItems(files ?? [], docs, persons));
    const texts = once("docs", [docs, persons, read], () => docItems(docs, persons, read));
    const people = once("people", [persons], () => persons.map((x) => item({ ...plain, key: `person:${x.id}`, kind: "person", title: x.name, photo: x.hasPhoto ? "yes" : undefined, hay: hayOf(x.name, x.aka, `#${x.id}`), open: { person: x.id } })));
    const tirthas = once("places", [places], () => places.map((x) => item({ ...plain, key: `place:${x.id}`, kind: "place", title: x.name, photo: x.hasPhoto ? "yes" : undefined, hay: hayOf(x.name, x.aka), open: { place: x.id } })));
    return once("all", [audio, video, sung, lib, texts, people, tirthas, recordings, songs, files], () => {
      const items = [...people, ...tirthas, ...audio, ...video, ...sung, ...lib.items, ...texts];
      return {
        items,
        byKey: new Map(items.map((x) => [x.key, x])),
        recs: new Map([...(recordings?.audio ?? []).map((r) => [`audio:${r.rel}`, r] as const), ...(recordings?.video ?? []).map((r) => [`video:${r.rel}`, r] as const)]),
        entries: lib.entries,
        songAt: songs ? whereSongs(songs) : new Map<string, SetAt>(),
        keyOf: lib.keyOf,
        later: lib.later,
        lives: once("lives", [docs], () => new Map(docs.flatMap((d) => (lifeOf(d) === null ? [] : [[d.id, lifeOf(d)!] as const])))),
        ready: !!recordings && !!files && !!songs && !!read,
      };
    });
  }, [t, lang, docs, persons, places, recordings, own, days, songs, files, read]);
}

// ------------------------------------------------------------------ inside the texts

let preparing: { done: number; of: number; changed: number; finished: boolean } | null = null;
const told = new Set<() => void>();
/** The texts of the libraries put in the index (what is new or has changed), one library after another, once for the session. */
async function prepare(later: Map<number, string[]>) {
  if (preparing) return;
  preparing = { done: 0, of: later.size, changed: 0, finished: false };
  const tell = (p: Partial<NonNullable<typeof preparing>>) => {
    preparing = { ...preparing!, ...p };
    told.forEach((f) => f());
  };
  tell({});
  for (const [id, books] of later) {
    const r = await api.libraryIndex(id, books).catch(() => null);
    tell({ done: preparing.done + 1, changed: preparing.changed + (r?.changed ?? 0) });
  }
  tell({ finished: true });
}
/** which library is being read for the index, and of how many (null: they are ready) */
export function usePrepared(catalog: Pick<Catalog, "ready" | "later"> | null): { done: number; of: number; again: number } | null {
  const [, tick] = useState(0);
  const later = catalog?.ready ? catalog.later : null;
  useEffect(() => {
    const f = () => tick((n) => n + 1);
    told.add(f);
    if (later?.size) void prepare(later);
    return () => void told.delete(f);
  }, [later]);
  if (!preparing) return null;
  return { done: preparing.finished ? preparing.of : preparing.done, of: preparing.of, again: preparing.changed };
}

export interface InTexts {
  /** what it was looked for */
  of: string;
  texts: Map<string, InText>;
  terms: Term[];
  /** and those of the extracts: also the words as one phrase, to take them from where they are together */
  extract: Term[];
  also: string[];
  /** of each thing found in a file: that file (the subtitles of a video) */
  files: Map<string, { lib: number; rel: string }>;
  /** and of each one found in a text of the app: that text (of a record, the one of its texts that has it more) */
  docs: Map<string, number>;
}
/** The words looked for inside everything, a little after the typing stops. `again`: how much has changed in the index since. */
export function useInTexts(typed: string, catalog: Pick<Catalog, "keyOf"> & Partial<Pick<Catalog, "lives">>, prefix: boolean, filesOnly: boolean, again: number): { found: InTexts | null; busy: boolean } {
  const q = typed.trim();
  const [found, setFound] = useState<InTexts | null>(null);
  const turn = useRef(0);
  const { keyOf, lives } = catalog;
  useEffect(() => {
    const n = ++turn.current;
    if (q.length < 2) return;
    const h = window.setTimeout(() => {
      api
        .findEverywhere(q, prefix, filesOnly)
        .catch((): FoundEverywhere => ({ docs: [], files: [], persons: [], terms: [], phrase: [], also: [] }))
        .then((r) => {
          if (n !== turn.current) return;
          const texts = new Map<string, InText>();
          const files = new Map<string, { lib: number; rel: string }>();
          const docs = new Map<string, number>();
          for (const d of r.docs) {
            const of = lives?.get(d.doc);
            const key = of === undefined ? `doc:${d.doc}` : `person:${of}`;
            const was = texts.get(key), best = !was || d.score < was.score;
            texts.set(key, { at: best ? d.ordinal : was.at, times: d.times + (was?.times ?? 0), score: best ? d.score : was.score });
            if (best) docs.set(key, d.doc);
          }
          for (const f of r.files) {
            const key = keyOf.get(`${f.lib}|${f.rel}`);
            // (a book that is also a text of the app: what counts is the text)
            if (!key || key.startsWith("doc:")) continue;
            const was = texts.get(key);
            if (was && was.score <= f.score) continue;
            texts.set(key, { at: f.at, times: f.times + (was?.times ?? 0), score: f.score });
            files.set(key, { lib: f.lib, rel: f.rel });
          }
          // (a record that says it in its fields: among the best texts, the best first)
          r.persons.forEach((id, i) => {
            const was = texts.get(`person:${id}`), score = -7 + i * 0.02;
            texts.set(`person:${id}`, was ? { ...was, score: Math.min(was.score, score) } : { at: 0, times: 1, score });
          });
          setFound({ of: q, texts, terms: r.terms, extract: [...r.terms, ...r.phrase], also: r.also, files, docs });
        });
    }, 220);
    return () => window.clearTimeout(h);
  }, [q, keyOf, lives, prefix, filesOnly, again]);
  const now = q.length >= 2 && found?.of === q ? found : null;
  return { found: now, busy: q.length >= 2 && !now };
}

/** the extracts already asked for, of the last words */
let extracts: { of: string; html: Map<string, string> } = { of: "", html: new Map() };
/** an extract without the signs of how its text is laid out («::: verse», «---», «[01:57]») */
const plainWords = (html: string) => html.replace(/:::(?:\s*verse\b)?|(?:^|\s)-{3,}(?=\s|$)|\[\d{1,2}:\d\d(?::\d\d)?\]/g, " ").replace(/\s{2,}/g, " ");
/** the extracts of the rows on screen, asked for once */
export function useExtracts(shown: Match[], found: InTexts | null): Map<string, string> {
  const [, tick] = useState(0);
  if (found && extracts.of !== found.of) extracts = { of: found.of, html: new Map() };
  const want = found ? shown.filter((m) => m.inText && !extracts.html.has(m.item.key) && (found.docs.has(m.item.key) || found.files.has(m.item.key))) : [];
  const key = want.map((m) => m.item.key).join("\n");
  useEffect(() => {
    if (!found || !want.length) return;
    let alive = true;
    const docs = want.filter((m) => found.docs.has(m.item.key)), files = want.filter((m) => !found.docs.has(m.item.key));
    const mine = extracts;
    api
      .findExtracts(found.extract, docs.map((m) => [found.docs.get(m.item.key)!, m.inText!.at]), files.map((m) => [found.files.get(m.item.key)!.lib, found.files.get(m.item.key)!.rel, m.inText!.at]))
      .then(([a, b]) => {
        docs.forEach((m, i) => mine.html.set(m.item.key, plainWords(a[i])));
        files.forEach((m, i) => mine.html.set(m.item.key, plainWords(b[i])));
        if (alive) tick((n) => n + 1);
      }, () => {});
    return () => void (alive = false);
  }, [key, found]); // eslint-disable-line react-hooks/exhaustive-deps
  return found ? extracts.html : new Map();
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
/** where in it the words are: the minute of a video, the page of a book */
export const whereIn = (t: T, x: Item, at: InText) => ("lib" in x.open ? (x.kind === "video" ? `${t.lib.minute} ${clock(at.at)}` : x.kind === "book" ? `p. ${at.at}` : "") : "");

// ------------------------------------------------------------------ the libraries, for the search box on top

/** what the bar at the bottom goes on with after a recording */
export const QUEUE = 300;
export interface LibOpening {
  /** a file of the library of a record, in its viewer */
  onLibFile: (id: number, file: LibFile) => void;
  /** a recording of the library of a record, in the bar at the bottom */
  onPlayLib: (id: number, list: LibEntry[], index: number) => void;
  onToast: (m: string) => void;
}
/** A click on something of a library: it is played, or opened where the words are. `list`: those it is among. */
export function openInLib(m: Match, list: Match[], entries: Map<string, LibEntry>, found: InTexts | null, p: LibOpening) {
  const o = m.item.open;
  if (!("lib" in o)) return;
  const e = entries.get(`${o.lib}|${o.rel}`);
  if (e?.kind === "audio") {
    // (what comes after it: the others of that library that are in the list)
    const rels = list.flatMap((y) => ("lib" in y.item.open && y.item.open.lib === o.lib && y.item.kind === "audio" ? [y.item.open.rel] : [])).slice(0, QUEUE);
    const l = (rels.includes(o.rel) ? rels : [o.rel]).map((r) => entries.get(`${o.lib}|${r}`)!);
    return p.onPlayLib(o.lib, l, l.findIndex((y) => y.rel === o.rel));
  }
  // (an EPUB, a Word: with its program)
  if (e?.kind === "book" && !/\.(pdf|txt|md)$/i.test(e.name)) return void api.libraryOpen(o.lib, o.rel).catch((x) => p.onToast(String(x)));
  p.onLibFile(o.lib, { rel: o.rel, at: m.item.kind === "document" ? undefined : m.inText?.at, terms: found?.terms, n: Date.now() });
}

const NOTHING: Match[] = [];
/** What the libraries of the records have of what was typed, the best first. `names`: only by their names. */
export function useInLibraries(typed: string, docs: DocListItem[], persons: PersonListItem[], prefix: boolean, names: boolean): { list: Match[]; found: InTexts | null; entries: Map<string, LibEntry> } {
  const q = typed.trim();
  const lib = useLibCatalog(docs, persons, q.length > 1);
  const prepared = usePrepared(q.length > 1 ? lib : null);
  const { found } = useInTexts(names ? "" : q, lib, prefix, true, prepared?.again ?? 0);
  const list = useMemo(() => (q.length > 1 ? inOrder(matching(lib.items, q, found?.texts ?? null), "best") : NOTHING), [lib.items, q, found]);
  return { list, found, entries: lib.entries };
}
