import type { SearchResult } from "./api";

/** Enter in the search box with nothing chosen: the record of that number or called exactly that; if there is none, the
 *  first text; if there are no texts, the first record. */
export function enterGoes(r: Pick<SearchResult, "persons" | "hits">): { person: number } | { hit: 0 } | null {
  const who = r.persons.find((x) => x.exact) ?? (r.hits.length ? undefined : r.persons[0]);
  return who ? { person: who.id } : r.hits.length ? { hit: 0 } : null;
}
