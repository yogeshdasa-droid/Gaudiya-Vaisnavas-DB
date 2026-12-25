import { useMemo } from "react";
import { fileUrl, isFavorite, PersonListItem } from "../api";
import { usePref } from "../prefs";
import { coverHidden, NoPhoto } from "./Logo";

const NO_ORDER: number[] = [];

/** The records marked with the star, to reach them at once (Home, and the first page of «Linaje»): first in the order
 *  dragged by hand (kept with the data), the rest by generation in the Guru Paramparā (how many gurus above: Mahāprabhu
 *  before the Gosvāmīs… Prabhupāda last), then by name. */
export function useFavorites(persons: PersonListItem[]): [PersonListItem[], (ids: number[]) => void] {
  const [order, setOrder] = usePref("favOrder", NO_ORDER);
  const list = useMemo(() => {
    const byId = new Map(persons.map((p) => [p.id, p]));
    const depth = (p: PersonListItem) => {
      let n = 0;
      for (let q = p.tree?.parent ?? null; q !== null && n < 200; q = byId.get(q)?.tree?.parent ?? null) n++;
      return p.tree ? n : 1e6;
    };
    const hand = (id: number) => (order.includes(id) ? order.indexOf(id) : 1e9);
    return persons
      .filter(isFavorite)
      .map((p) => ({ p, d: depth(p) }))
      .sort((a, b) => hand(a.p.id) - hand(b.p.id) || a.d - b.d || a.p.name.localeCompare(b.p.name))
      .map((x) => x.p);
  }, [persons, order]);
  return [list, setOrder];
}

/** a favourite's card (21-11-2026, Whisper): the name without «Śrīla» / «Śrī» before it and «Mahārāja» after it, so
 *  that it is not cut — «Śrīla Bhaktivedānta Svāmī Prabhupāda» → «Bhaktivedānta Svāmī Prabhupāda»; the record and the
 *  tooltip keep it whole. «Śrīmatī» stays (it is part of how she is called), and a name that would be left empty too. */
function shortName(name: string): string {
  const s = name.replace(/^(?:Śrīla|Śrī|Sri|Srila)\s+/, "").replace(/\s+Mahārāja$/, "").trim();
  return s || name;
}

/** The picture and the name inside a favourite's card. */
export function FavFace({ p }: { p: PersonListItem }) {
  return (
    <>
      <span className="fav-photo">
        {p.hasPhoto ? (
          <img src={fileUrl("photo", p.id)} alt="" loading="lazy" />
        ) : p.coverDoc && !coverHidden.has(p.id) ? (
          <img src={fileUrl("cover", p.coverDoc)} alt="" loading="lazy" />
        ) : (
          <NoPhoto name={p.name} />
        )}
      </span>
      <span className="fav-name">{shortName(p.name)}</span>
    </>
  );
}
