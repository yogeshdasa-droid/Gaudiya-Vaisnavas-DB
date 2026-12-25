// Looking for verses (25-12-2026): one way for the results of the search box, the page «Versos» and Enter. A reference opens
// its verse or its chapter; words are looked for in the index of verses of the whole library (each one once, under the book
// it comes from) and in the translations of the books of verses.
import { useEffect, useRef, useState } from "react";
import { api, DocListItem, searchIn, VerseHit } from "../api";
import { maybeRef, readRef, Shelf, VersePlaceOf, VersesAt } from "../verseRefs";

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
/** the index of verses made again (some 20 seconds, without holding up the rest): how many it has */
export const buildIndex = (): Promise<number> => (building ??= api.buildVerseIndex().then((r) => r.verses).finally(() => (building = null)));
let looked = false;
/** once for the session, when words are looked for: not built, or out of date for more than a day → built by itself */
async function keepFresh() {
  if (looked) return;
  looked = true;
  const st = await api.verseIndexStatus();
  if (st.verses === 0 || (st.stale && st.age_hours >= 24)) await buildIndex();
}

export const verseCards = (places: VersePlaceOf[]): Promise<VerseHit[]> => (places.length ? api.verseCards(places.map((p) => [p.docId, p.ordinal])) : Promise.resolve([]));

/** the verse with its translation in that language, if a book has it so */
export function inTheirs(v: VerseHit, lang: string): VerseHit {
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

/** the verse, or the chapter, of a reference: in the books of verses or, of any other work, in the index (null: it is none) */
export async function findRef(q: string, docs: DocListItem[]): Promise<FoundVerses | null> {
  const ref = readRef(q);
  if (ref) {
    const shelf = await loadShelf(docs);
    const list = await verseCards(shelf.find(ref));
    const page = ref.verse === undefined ? shelf.page(ref) : null;
    if (list.length || page) return { list, page, isRef: true };
  }
  const other = maybeRef(q) ? await api.versesTyped(q) : null;
  if (!other) return ref && { ...NOTHING, isRef: true };
  const chapter = other.nums.length === 1 && other.verses.some((v) => /\d\.\d/.test(v.reference ?? ""));
  // (a verse that no book has: the page of its work, with those there are)
  const page = chapter ? { of: other.work, chapter: String(other.nums[0]) } : other.verses.length ? null : { of: other.work };
  return { list: other.verses, page, isRef: true };
}

async function look(q: string, docs: DocListItem[]): Promise<FoundVerses> {
  const ref = await findRef(q, docs);
  if (ref) return ref;
  keepFresh().catch(() => {});
  const [index, inBooks] = await Promise.all([api.searchVerseIndex(q, MAX).catch(() => []), searchIn(q, VERSES_DIR, MAX)]);
  // what the index has not given: words of a translation, or a verse too short for it
  const seen = new Set(index.flatMap((v) => [`${v.doc_id}:${v.ordinal}`, ...v.also.map((a) => `${a.doc_id}:${a.ordinal}`)]));
  const rest = await verseCards(inBooks.hits.filter((h) => !seen.has(`${h.docId}:${h.ordinal}`)));
  const ids = new Set(index.map((v) => v.id));
  return { list: [...index, ...rest.filter((v) => !v.id || !ids.has(v.id))], page: null, isRef: false };
}

/** the verses of what is typed, a little after the typing stops. While they are looked for, the ones before are not shown. */
export function useVerses(query: string, docs: DocListItem[]): FoundVerses & { busy: boolean } {
  const q = query.trim();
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
  }, [q, docs]);
  const now = q.length >= 2 && found.of === q;
  return { ...(now ? found : NOTHING), busy: q.length >= 2 && !now };
}
