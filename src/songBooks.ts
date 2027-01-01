// The song books of the library (Whisper, 26-12-2026: «apart from the Gīti-guccha there are other cancioneros, do they go as well
// into the Canciones section?»): those of the folder «Vaiṣṇava Song Book», and those that their title says so, of any author; and
// before that, what the user has said of a book (31-12-2026: some that are called so are no song books. BookDialog.tsx)
import { api, DocListItem, Hit, PersonListItem, searchIn } from "./api";
import { foldName, Term } from "./fold";

const ROOT = "Libros/";
export const SONG_FOLDER = `${ROOT}Vaiṣṇava Song Book`;
const CALLED =
  /song ?book|\bsongs\b|cancionero|kirtan ?guide|kirtana handbook|kirtanamrtam|kirtaniyah sada|saranagati|kalpa ?taru|\bgita ?mala|\bgitavali|\bgit[ai] gucch?a|\bprarthana|padavali|bhajanamrtam|\bbhajans\b|rupanuga bhajan/;

export interface SongBooks {
  folder: DocListItem[];
  others: DocListItem[];
}
/** what the app thinks of a book of which nothing was said */
const seemsOne = (d: DocListItem, read: number[]) => d.dir === SONG_FOLDER || read.includes(d.id) || CALLED.test(foldName(d.title));
export const isBook = (d?: DocListItem) => !!d?.dir.startsWith(ROOT);
export const isSongBook = (d: DocListItem, read: number[] = []) => isBook(d) && (d.songs ?? seemsOne(d, read));
/** what has to be said of a book so that it is one or not (null: nothing, it is so by itself) */
export const songsMark = (d: DocListItem, want: boolean, read: number[]) => (seemsOne(d, read) === want ? null : want);

export interface BookLibrary {
  dir: string;
  name: string;
  books: number;
}
/** the libraries there are («Libros/<name>»), by name */
export function librariesOf(docs: DocListItem[]): BookLibrary[] {
  const n = new Map<string, number>();
  for (const d of docs) if (isBook(d)) n.set(d.dir, (n.get(d.dir) ?? 0) + 1);
  return [...n].map(([dir, books]) => ({ dir, name: dir.slice(ROOT.length), books })).sort((a, b) => foldName(a.name).localeCompare(foldName(b.name)));
}
/** Nārāyaṇa Mahārāja's books are under a shorter name than his record's */
export const SNM = 1809, SNM_DIR = `${ROOT}Nārāyaṇa Mahārāja`;
/** the library of a record: the one that its page shows */
export const homeOf = (p: Pick<PersonListItem, "id" | "name">) => (p.id === SNM ? SNM_DIR : ROOT + p.name);

/** `read`: those that are song by song in «Versos», however they are called */
export function songBooks(docs: DocListItem[], read: number[] = []): SongBooks {
  const all = docs.filter((d) => isSongBook(d, read)).sort((a, b) => foldName(a.title).localeCompare(foldName(b.title), undefined, { numeric: true }));
  return { folder: all.filter((d) => d.dir === SONG_FOLDER), others: all.filter((d) => d.dir !== SONG_FOLDER) };
}

export interface BookHit {
  hit: Hit;
  terms: Term[];
}
const MOST = 60, EACH = 4;
/** where the song books say these words, the best of each before the others */
export async function searchSongBooks(q: string, books: SongBooks): Promise<BookHit[]> {
  const one = (docId: number) => api.search({ query: q, titlesOnly: false, prefix: true, sort: "relevance", collections: [], dir: null, docId, personId: null, offset: 0, limit: EACH });
  const found = await Promise.all([...(books.folder.length ? [searchIn(q, SONG_FOLDER, MOST)] : []), ...books.others.map((b) => one(b.id))].map((p) => p.catch(() => null)));
  const by = new Map<number, BookHit[]>();
  // (in that folder there may be one that was taken out of the song books)
  const ours = new Set([...books.folder, ...books.others].map((b) => b.id));
  for (const r of found) for (const hit of (r?.hits ?? []).filter((h) => ours.has(h.docId))) (by.get(hit.docId) ?? by.set(hit.docId, []).get(hit.docId)!).push({ hit, terms: r!.terms });
  const lists = [...by.values()].map((l) => l.slice(0, EACH));
  return Array.from({ length: EACH }, (_, i) => lists.flatMap((l) => l.slice(i, i + 1))).flat().slice(0, MOST);
}

/** what to look for so as to find the words of a recording: its name without the number of the disc, «ii», «pp»… */
export const wordsOf = (title: string) =>
  title
    .replace(/\([^)]*\)/g, " ")
    .replace(/^[\s\d.-]*(cd|sp)?[\s\d.-]*/i, "")
    .replace(/(\s+(\d+|i{1,3}|iv|pp|hk|hkd|live|short|part))+\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
