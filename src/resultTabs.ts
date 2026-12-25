// The tabs of the results (25-12-2026, one search box for everything): what each one looks in.
export const RESULT_TABS = ["all", "persons", "talks", "verses", "places", "texts"] as const;
export type ResultTab = (typeof RESULT_TABS)[number];

/** Śrīla Gurudeva's lectures, written: their collections */
export const TALKS = ["Lectures Gurudeva", "Anthology", "Lectures of Śrīla Nārāyaṇa Gosvāmī Mahārāja"];
const VERSES = "Versos";

/** the collections of a tab, for the search of texts: only these, or all but these */
export function tabScope(tab: ResultTab, chosen: string[]): { only: string[]; skip: string[] } {
  if (tab === "talks") return { only: TALKS, skip: [] };
  if (tab === "texts") return { only: [], skip: [...TALKS, VERSES] };
  // the verses have their own tab (unless that collection is the one chosen)
  return { only: [], skip: chosen.includes(VERSES) ? [] : [VERSES] };
}
export const inTab = (tab: ResultTab, collection: string): boolean => {
  const { only, skip } = tabScope(tab, []);
  return (!only.length || only.includes(collection)) && !skip.includes(collection);
};
/** the tabs that list texts: the arrows of the keyboard go through them */
export const listsTexts = (tab: ResultTab) => tab === "all" || tab === "talks" || tab === "texts";

/** how many of each: the texts by their collection, and the rest as they come */
export function tabCounts(facets: { name: string; count: number }[], n: { persons: number; verses: number; versesByRef: boolean; places: number; recordings: number }): Record<ResultTab, number | null> {
  const sum = (tab: ResultTab) => facets.filter((f) => inTab(tab, f.name)).reduce((s, f) => s + f.count, 0);
  const inBooks = facets.find((f) => f.name === VERSES)?.count ?? 0;
  return {
    all: null,
    persons: n.persons,
    talks: sum("talks") + n.recordings,
    // (a reference is looked for by its place, not by its numbers)
    verses: n.versesByRef ? n.verses : Math.max(n.verses, inBooks),
    places: n.places,
    texts: sum("texts"),
  };
}
