// «Galería» without the window (31-12-2026): whose each picture is, the same one only once, the filters, and the rows they are put in.
import { DEITIES, imageCaption, type PersonListItem, type Picture, type Place } from "./api";
import { foldName } from "./fold";
import { letterOf, nameOrder } from "./components/recordRows";

/** the filters: all (but the pages), and each kind */
export const KINDS = ["all", "person", "deity", "place", "page"] as const;
export type Kind = (typeof KINDS)[number];

export interface Owner {
  kind: "person" | "place";
  id: number;
  name: string;
}
interface Entry {
  pic: Picture;
  owner: Owner;
  kind: Exclude<Kind, "all">;
  letter: string;
}
/** a picture, once: where it is seen first, and everyone it is of */
export interface Shot {
  pic: Picture;
  owners: Owner[];
  caption: string;
  letter: string;
}
export interface Album {
  entries: Entry[];
  /** by the key of the picture: all it is of, and its words (names, other names, captions) */
  about: Map<string, { owners: Owner[]; caption: string; words: string }>;
}

/** What a picture shows, if somebody wrote it: the name of a file («vp86-front-shortedge-320», «1b2fad3bf…») says nothing. */
export function saysOf(name: string): string {
  const s = imageCaption(name);
  return /\s/.test(s) || !/[\d_]/.test(s) ? s : "";
}

/** The pages of books that were kept as photos (24-12-2026: `tidy::pages_to_gallery`), apart. */
const isPage = (p: Picture) => p.name === "página";

/** All the pictures by the name of whose they are, as in the lists; of each one, the main picture first. */
export function albumOf(pictures: Picture[], persons: PersonListItem[], places: Place[]): Album {
  const people = new Map(persons.map((p) => [p.id, p])), sites = new Map(places.map((p) => [p.id, p]));
  const all: (Entry & { order: string; main: number; aka: string })[] = [];
  for (const pic of pictures) {
    const place = pic.role.startsWith("place");
    const of = place ? sites.get(pic.owner) : people.get(pic.owner);
    if (!of) continue;
    const kind = place ? "place" : isPage(pic) ? "page" : "tags" in of && of.tags.split(",").some((x) => x.trim() === DEITIES) ? "deity" : "person";
    all.push({ pic, owner: { kind: place ? "place" : "person", id: of.id, name: of.name }, kind, letter: letterOf(of.name), order: nameOrder(of.name), main: pic.role.endsWith("photo") ? 0 : 1, aka: of.aka });
  }
  all.sort((a, b) => a.order.localeCompare(b.order) || a.owner.kind.localeCompare(b.owner.kind) || a.owner.id - b.owner.id || a.main - b.main || a.pic.id - b.pic.id);
  const about: Album["about"] = new Map();
  for (const { pic, owner, aka } of all) {
    const was = about.get(pic.key) ?? { owners: [], caption: "", words: "" };
    const says = saysOf(pic.name);
    if (!was.owners.some((o) => o.kind === owner.kind && o.id === owner.id)) was.owners.push(owner);
    was.words += ` ${foldName(`${owner.name} ${aka} ${says}`)}`;
    about.set(pic.key, { ...was, caption: was.caption || says });
  }
  return { entries: all.map(({ pic, owner, kind, letter }) => ({ pic, owner, kind, letter })), about };
}

/** The pictures of a kind that say all the words typed, each one once: under the first one it is of (in «Lugares», the first place). */
export function shotsOf({ entries, about }: Album, kind: Kind, typed = ""): Shot[] {
  const words = foldName(typed).split(" ").filter(Boolean);
  const out = new Map<string, Shot>();
  for (const e of entries) {
    if (kind === "all" ? e.kind === "page" : e.kind !== kind) continue;
    const { owners, caption, words: own } = about.get(e.pic.key)!;
    if (out.has(e.pic.key) || !words.every((w) => own.includes(` ${w}`))) continue;
    out.set(e.pic.key, { pic: e.pic, owners: [e.owner, ...owners.filter((o) => o.kind !== e.owner.kind || o.id !== e.owner.id)], caption, letter: e.letter });
  }
  return [...out.values()];
}

export interface Row {
  top: number;
  /** of its pictures */
  height: number;
  /** its first picture, and where each one is */
  from: number;
  boxes: { left: number; width: number }[];
}
/** how wide a picture is for its height, within reason (a map in a strip, a tall scroll); not known: a square */
const shape = (p: { w: number; h: number }) => (p.w && p.h ? Math.min(2.4, Math.max(0.55, p.w / p.h)) : 1);

/** The pictures in rows that fill the width, each one whole and about `high` tall; `under`: the room for the words below them. */
export function rowsOf(pics: { w: number; h: number }[], width: number, high: number, gap: number, under: number): { rows: Row[]; height: number } {
  const rows: Row[] = [];
  let top = 0;
  for (let i = 0; i < pics.length && width > 0; ) {
    let n = 0, sum = 0;
    while (i + n < pics.length && sum * high + gap * (n - 1) < width) sum += shape(pics[i + n++]);
    // (the last row does not fill the width: it is as tall as the others)
    const height = Math.min(high, (width - gap * (n - 1)) / sum);
    let left = 0;
    const boxes = pics.slice(i, i + n).map((p) => {
      const box = { left, width: shape(p) * height };
      left += box.width + gap;
      return box;
    });
    rows.push({ top, height, from: i, boxes });
    top += height + under;
    i += n;
  }
  return { rows, height: top };
}
