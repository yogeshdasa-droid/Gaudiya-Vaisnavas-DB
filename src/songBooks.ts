// The song books of the library (Whisper, 26-12-2026: «apart from the Gīti-guccha there are other cancioneros, do they go as well
// into the Canciones section?»): those of the folder «Vaiṣṇava Song Book», and those that their title says so, of any author.
import { api, DocListItem, Hit, searchIn } from "./api";
import { foldName, Term } from "./fold";

const ROOT = "Libros/";
const FOLDER = `${ROOT}Vaiṣṇava Song Book`;
const CALLED =
  /song ?book|\bsongs\b|cancionero|kirtan ?guide|kirtana handbook|kirtanamrtam|kirtaniyah sada|saranagati|kalpa ?taru|\bgita ?mala|\bgitavali|\bgit[ai] gucch?a|\bprarthana|padavali|bhajanamrtam|\bbhajans\b|rupanuga bhajan/;

export interface SongBooks {
  folder: DocListItem[];
  others: DocListItem[];
}
/** `read`: those that are song by song in «Versos», however they are called */
export function songBooks(docs: DocListItem[], read: number[] = []): SongBooks {
  const all = docs.filter((d) => d.dir.startsWith(ROOT)).sort((a, b) => foldName(a.title).localeCompare(foldName(b.title), undefined, { numeric: true }));
  return { folder: all.filter((d) => d.dir === FOLDER), others: all.filter((d) => d.dir !== FOLDER && (read.includes(d.id) || CALLED.test(foldName(d.title)))) };
}

export interface BookHit {
  hit: Hit;
  terms: Term[];
}
const MOST = 60, EACH = 4;
/** where the song books say these words, the best of each before the others */
export async function searchSongBooks(q: string, books: SongBooks): Promise<BookHit[]> {
  const one = (docId: number) => api.search({ query: q, titlesOnly: false, prefix: true, sort: "relevance", collections: [], dir: null, docId, personId: null, offset: 0, limit: EACH });
  const found = await Promise.all([...(books.folder.length ? [searchIn(q, FOLDER, MOST)] : []), ...books.others.map((b) => one(b.id))].map((p) => p.catch(() => null)));
  const by = new Map<number, BookHit[]>();
  for (const r of found) for (const hit of r?.hits ?? []) (by.get(hit.docId) ?? by.set(hit.docId, []).get(hit.docId)!).push({ hit, terms: r!.terms });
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
