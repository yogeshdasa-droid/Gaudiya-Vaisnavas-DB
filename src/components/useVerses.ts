// Looking for verses (25-12-2026): one way for the results of the search box, the page «Versos» and Enter. A reference opens
// its verse or its chapter; words are looked for in the index of verses of the whole library (each one once, under the book
// it comes from) and in the translations of the books of verses.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { api, DocListItem, searchIn, VerseHit } from "../api";
import { chapterOf, isWholeWork, maybeRef, readRef, Shelf, VersePlaceOf, VersesAt } from "../verseRefs";

/** the collection of the books of verses (one section for each verse, with its reference as heading) */
export const VERSES_DIR = "Versos";
const MAX = 40;

let made: { key: string; shelf: Promise<Shelf> } | null = null;
/** the shelf of the books of verses, made once while they are the same */
export function loadShelf(docs: DocListItem[]): Promise<Shelf> {
  const books = docs.filter((d) => d.dir.split("/")[0] === VERSES_DIR);
  const key = books.map((b) => b.id).join();
  if (made?.key === key) return made.shelf;
  const shelf = api.getHeadings(books.map((b) => b.id)).then((all) => new Shelf(all.map(([docId, ordinal, heading]) => ({ docId, ordinal, heading }))));
  made = { key, shelf };
  shelf.catch(() => (made = null));
  return shelf;
}
export function useShelf(docs: DocListItem[]): Shelf | null {
  const [shelf, setShelf] = useState<Shelf | null>(null);
  useEffect(() => {
    let alive = true;
    if (docs.length) loadShelf(docs).then((s) => alive && setShelf(s), () => {});
    return () => void (alive = false);
  }, [docs]);
  return shelf;
}

let building: Promise<number> | null = null;
/** it is being made and there was none before: what is looked for in the meantime does not find everything */
let first = false;
const told = new Set<() => void>();
const tell = () => told.forEach((f) => f());
/** the index of verses made again (some 20 seconds, without holding up the rest): how many it has */
export function buildIndex(none = false): Promise<number> {
  if (building) return building;
  first = none;
  building = api
    .buildVerseIndex()
    .then((r) => r.verses)
    .finally(() => {
      building = null;
      first = false;
      tell();
    });
  tell();
  return building;
}
/** the index is being made for the first time (or after an update that makes it in another way) */
export const usePreparing = () =>
  useSyncExternalStore(
    (f) => (told.add(f), () => void told.delete(f)),
    () => first,
  );
let written = 0;
/** the user has written a translation: the verses that were found are looked for again, and show it */
export const verseWritten = () => (written++, tell());
const useWritten = () =>
  useSyncExternalStore(
    (f) => (told.add(f), () => void told.delete(f)),
    () => written,
  );
/** none yet → built by itself, some seconds after the app starts: the first search already finds it made */
export async function prepareVerses() {
  if ((await api.verseIndexStatus()).verses === 0) await buildIndex(true);
}
let looked = false;
/** once for the session, when verses are looked for: not built, or out of date for more than a day → built by itself */
async function keepFresh() {
  if (looked) return;
  looked = true;
  const st = await api.verseIndexStatus();
  if (st.verses === 0 || (st.stale && st.age_hours >= 24)) await buildIndex(st.verses === 0);
}

export const verseCards = (places: VersePlaceOf[]): Promise<VerseHit[]> => (places.length ? api.verseCards(places.map((p) => [p.docId, p.ordinal])) : Promise.resolve([]));

/** the verse with its translation in that language, if a book has it so */
export function inTheirs(v: VerseHit, lang: string): VerseHit {
  // (the one that the user wrote goes before those of the books)
  if (v.own) return { ...v, translation: v.own.text, translation_of: null, translation_from: null, group: null };
  const mine = lang === "es" ? v.notes.find((n) => n.lang === "es") : undefined;
  return mine ? { ...v, translation: mine.text, translation_of: null, translation_from: mine.from } : v;
}

export interface FoundVerses {
  list: VerseHit[];
  /** the chapter or canto that was typed */
  page: VersesAt | null;
  /** it was a reference, not words */
  isRef: boolean;
}
const NOTHING: FoundVerses = { list: [], page: null, isRef: false };

/** the verse, or the chapter, of a reference: in the books of verses or, of a work that is not whole there (the
 *  Bhakti-rasāmṛta-sindhu has 40 of its verses in them, and hundreds in the other books), in the index. null: it is none. */
export async function findRef(q: string, docs: DocListItem[]): Promise<FoundVerses | null> {
  const ref = readRef(q);
  const inIndex = async (): Promise<FoundVerses | null> => {
    const other = maybeRef(q) ? await api.versesTyped(q) : null;
    if (!other) return null;
    // (a chapter: «cb madhya 28», «brs 1.2»; one of the four parts of the Bhakti-rasāmṛta-sindhu, «brs 2», opens the work)
    const typed = other.nums.join(".");
    const inside = other.verses.map((v) => chapterOf(v.called ?? v.reference ?? "").chapter);
    const chapter = inside.includes(typed);
    const some = !chapter && inside.some((c) => c?.startsWith(`${typed}.`));
    // (a verse that no book has: the page of its work, with those there are)
    const page = chapter ? { of: other.work, chapter: typed } : some || !other.verses.length ? { of: other.work } : null;
    return { list: other.verses, page, isRef: true };
  };
  const whole = ref !== null && isWholeWork(ref.work);
  const other = whole ? null : await inIndex();
  if (other?.list.length) return other;
  if (ref) {
    const shelf = await loadShelf(docs);
    const list = await verseCards(shelf.find(ref));
    const page = ref.verse === undefined ? shelf.page(ref) : null;
    if (list.length || page) return { list, page, isRef: true };
  }
  return other ?? (whole ? await inIndex() : null) ?? (ref && { ...NOTHING, isRef: true });
}

async function look(q: string, docs: DocListItem[]): Promise<FoundVerses> {
  keepFresh().catch(() => {});
  const ref = await findRef(q, docs);
  if (ref) return ref;
  const [index, inBooks] = await Promise.all([api.searchVerseIndex(q, MAX).catch(() => []), searchIn(q, VERSES_DIR, MAX)]);
  // what the index has not given: words of a translation, or a verse too short for it
  const seen = new Set(index.flatMap((v) => [`${v.doc_id}:${v.ordinal}`, ...v.also.map((a) => `${a.doc_id}:${a.ordinal}`)]));
  const rest = await verseCards(inBooks.hits.filter((h) => !seen.has(`${h.docId}:${h.ordinal}`)));
  const ids = new Set(index.map((v) => v.id));
  return { list: [...index, ...rest.filter((v) => !v.id || !ids.has(v.id))], page: null, isRef: false };
}

/** the verses of what is typed, a little after the typing stops. While they are looked for, the ones before are not shown.
 *  `preparing`: the index is still being made; when it is ready they are looked for again. */
export function useVerses(query: string, docs: DocListItem[]): FoundVerses & { busy: boolean; preparing: boolean } {
  const q = query.trim();
  const preparing = usePreparing();
  const mine = useWritten();
  const [found, setFound] = useState<FoundVerses & { of: string }>({ ...NOTHING, of: "" });
  const turn = useRef(0);
  useEffect(() => {
    const n = ++turn.current;
    if (q.length < 2 || !docs.length) return;
    const h = window.setTimeout(() => {
      look(q, docs)
        .catch(() => NOTHING)
        .then((r) => n === turn.current && setFound({ ...r, of: q }));
    }, 250);
    return () => window.clearTimeout(h);
  }, [q, docs, preparing, mine]);
  const now = q.length >= 2 && found.of === q;
  return { ...(now ? found : NOTHING), busy: q.length >= 2 && !now, preparing: preparing && q.length >= 2 };
}
