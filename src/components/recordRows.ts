// The list of the records (Sidebar.tsx, «Fichas»), without the window: which rows the tree has and where each one goes, and the filters
// of one click. (26-12-2026, Whisper: «haz los cambios en Records, todos»)
import type { OverviewPerson, PersonListItem, TreeKind } from "../api";
import { foldName, foldWord } from "../fold";
import type { TreeLine } from "./treeBranches";

// ---------------------------------------------------------------- the names by letter

/** Titles that do not tell namesakes apart ("Kṛṣṇadāsa Kavirāja" goes with the other Kṛṣṇadāsas). */
const NAMESAKE_TITLES = new Set(
  ["sri", "srila", "srimati", "gosvami", "goswami", "thakura", "thakur", "prabhu", "babaji", "maharaja", "pandita", "pandit", "acarya", "kaviraja", "mahasaya", "bhattacarya", "misra", "brahmacari", "adhikari", "devi", "mata", "swami", "svami"].map(foldWord),
);

/** Key that puts namesakes together: the first name without titles, with its
 *  "dāsa" ("Kṛṣṇa dāsa" = "Kṛṣṇadāsa"; all the Jagannāthas but the Jagannātha
 *  dāsas together), without "a"s. */
export function namesakeKey(name: string): string {
  const words = foldName(name).split(" ").filter((w) => w && !NAMESAKE_TITLES.has(w));
  if (!words.length) return foldName(name);
  const key = /^dasa?$/.test(words[1] ?? "") ? words[0] + words[1] : words[0];
  return key.replace(/a/g, "");
}

/** The words of `namesakeKey` as they are written: "Kṛṣṇa dāsa", "Jagannātha". */
export function namesakeLabel(name: string): string {
  const words = name.split(/[\s,.;:()\-–—]+/).filter((w) => w && !NAMESAKE_TITLES.has(foldWord(w)));
  if (!words.length) return name;
  return /^dasa?$/.test(foldWord(words[1] ?? "")) ? `${words[0]} ${words[1]}` : words[0];
}

/** The letter a name is under: «Śrī Jīva Gosvāmī» under J, «Ṭhākura Haridāsa» under H. */
export const letterOf = (name: string) => foldWord(namesakeLabel(name).trim()[0] ?? "#").toUpperCase() || "#";

/** What a name goes by in a list: that letter, and the name without its first titles. */
export function nameOrder(name: string): string {
  const w = foldName(name).split(" ").filter(Boolean);
  while (w.length > 1 && NAMESAKE_TITLES.has(w[0])) w.shift();
  return `${letterOf(name)} ${w.join(" ")}`;
}

export function byLetter(people: PersonListItem[]): PersonListItem[] {
  return people
    .map((p) => ({ p, k: nameOrder(p.name) }))
    .sort((a, b) => a.k.localeCompare(b.k))
    .map((x) => x.p);
}

// ---------------------------------------------------------------- the filters of one click

/** The years of a life, as the timeline reads them. */
export type Years = { born: number | null; died: number | null };

const century = (year: number) => (year > 0 ? Math.ceil(year / 100) : 0);

/** The centuries someone lived in: Caitanya Mahāprabhu, 1486–1533, the 15th and the 16th. (0: before Christ) */
export function centuriesOf(y: Years | undefined): number[] {
  const from = y?.born ?? y?.died, to = y?.died ?? y?.born;
  if (from == null || to == null) return [];
  const out: number[] = [];
  for (let c = century(from); c <= century(to); c++) out.push(c);
  return out;
}

/** A record that has at most one of these four: a date, a place, a guru, works. */
export const fewDetails = (o: OverviewPerson, p: PersonListItem) =>
  [o.hasAppearance || o.hasDisappearance, o.hasPlace, o.hasGuru || p.tree?.parent != null, o.hasWorks].filter(Boolean).length <= 1;

// ---------------------------------------------------------------- the tree

/** Under each guru of the tree, the pārṣadas and the śikṣā disciples go in a
 *  folder of their own, closed at first (Whisper, 05-11-2026). Only a way of
 *  showing the list: nothing is stored but which folders are open. */
export type FolderKind = "siksa" | "associate" | "disciples" | "diksa";
const FOLDERS: FolderKind[] = ["associate", "siksa"];
/** A guru with more disciples than this: those without disciples of their own
 *  go in a folder «Disciples»; those with disciples stay under him (Whisper, 06-11-2026). */
const MANY_DISCIPLES = 4;
export const folderOf = (k: TreeKind | undefined): FolderKind | null => (k === "associate" ? "associate" : k === "siksa" || k === "vani" ? "siksa" : null);
export const folderKey = (parent: number, fk: FolderKind) => `${parent}:${fk}`;

/** guides: for each guru above, whether more of his disciples come below (a line goes on down).
 *  beside: next to the straight line of «my paramparā», that goes on down past this row. */
interface Spot {
  depth: number;
  guides: boolean[];
  last: boolean;
  beside: boolean;
}
export type TreeRow =
  /** step: his number in «my paramparā», 0 if he is not in it. folded: how many are under him, not seen. */
  | ({ type: "person"; p: PersonListItem; hasKids: boolean; open: boolean; step: number; folded: number } & Spot)
  | ({ type: "folder"; parent: number; fk: FolderKind; n: number; open: boolean } & Spot)
  | { type: "skip"; n: number; names: string; depth: number };

/** From the first guru down to this one. */
export function wayDown(parentOf: Map<number, number | null>, id: number | null): number[] {
  const out: number[] = [];
  if (id !== null && parentOf.has(id)) for (let x: number | null | undefined = id; x != null && !out.includes(x); x = parentOf.get(x)) out.push(x);
  return out.reverse();
}

/** Up to here, the other disciples of one of «my paramparā» are seen from the beginning; the big branches begin folded
 *  (59 of Kṛṣṇa, 807 of Lakṣmīpati: the line would be lost among them). */
const FEW = 5;
export const fewBeside = (straight: number[], under: Map<number, number>) =>
  new Set(straight.slice(0, -1).filter((id, i) => (under.get(id) ?? 0) - 1 - (under.get(straight[i + 1]) ?? 0) <= FEW));

export interface TreeOf {
  kids: Map<number | null, PersonListItem[]>;
  parentOf: Map<number, number | null>;
  kindOf: Map<number, TreeKind | null>;
  /** how many are under each one */
  under: Map<number, number>;
  closed: Set<number>;
  openFolders: Set<string>;
  line: TreeLine;
  /** «collapse back»: the gurus between the first of the line and this one, in one row */
  back: number | null;
  /** «my paramparā», from the first guru down, if it is drawn as a straight line */
  straight: number[];
  /** those of that line (but the last one) whose other disciples are seen: `closed` is not for them */
  beside: Set<number>;
}

/** The rows of the tree, from top to bottom.
 *  With `straight`, those of that line go one under another with no indent (each one a little more to the right, the last names of 35 did
 *  not fit): under each of them come first his other disciples, one step in, and then the next of the line. Folding one of them folds only
 *  those others: the line is always whole. */
export function treeRows(o: TreeOf): TreeRow[] {
  const { kids, parentOf, kindOf, under, closed, openFolders, line } = o;
  const out: TreeRow[] = [];
  const up = wayDown(parentOf, o.back);
  const straight = up.length > 2 ? [] : o.straight;
  const step = new Map(straight.map((id, i) => [id, i + 1]));
  let beside = false;

  const person = (p: PersonListItem, depth: number, guides: boolean[], last: boolean) => {
    const n = step.get(p.id) ?? 0, all = kids.get(p.id) ?? [], next = n ? all.find((k) => k.id === straight[n]) : undefined;
    const hasKids = all.length > (next ? 1 : 0), open = hasKids && (next ? o.beside.has(p.id) : !closed.has(p.id));
    const folded = !hasKids || open ? 0 : (under.get(p.id) ?? 0) - (next ? 1 + (under.get(next.id) ?? 0) : 0);
    out.push({ type: "person", p, depth, hasKids, open, guides, last, step: n, folded, beside });
    if (next) {
      beside = true;
      if (open) walk(p.id, 1, [], next.id);
      beside = false;
      person(next, 0, [], true);
    } else if (open) walk(p.id, depth + 1, depth ? [...guides, !last] : guides);
  };

  const walk = (parent: number | null, depth: number, guides: boolean[], without?: number) => {
    const list = (kids.get(parent) ?? []).filter((p) => p.id !== without);
    // the first level has no guru: no folders there; and one with disciples of his own
    // stays in sight (Mahāprabhu is Kṛṣṇa's śikṣā disciple: the whole tree would be hidden)
    // (only in the whole tree: a line view is already one kind)
    const fold = (p: PersonListItem) => (line !== "all" || parent === null || kids.has(p.id) ? null : folderOf(kindOf.get(p.id) ?? undefined));
    let main = list.filter((p) => !fold(p));
    const folders: (readonly [FolderKind, PersonListItem[]])[] = FOLDERS.map((fk) => [fk, list.filter((p) => fold(p) === fk)] as const).filter(([, ps]) => ps.length);
    // many disciples: those without disciples in a folder of their own, the others in sight
    if (parent !== null && main.length > MANY_DISCIPLES) {
      const leaves = main.filter((p) => !kids.has(p.id));
      if (leaves.length > 1) {
        main = main.filter((p) => kids.has(p.id));
        folders.push(["disciples", leaves]);
      }
      // and many dīkṣā disciples who have disciples of their own: in a folder «Dīkṣā»
      // (Bhaktisiddhānta Sarasvatī: Prabhupāda, Keśava, Bon…; Whisper, 07-11-2026)
      const lines = main.filter((p) => kids.has(p.id) && (kindOf.get(p.id) ?? "diksa") === "diksa");
      if (lines.length > MANY_DISCIPLES) {
        main = main.filter((p) => !lines.includes(p));
        folders.push(["diksa", lines]);
      }
    }
    // the folders first, just under their guru (at the end it is not clear whose they are)
    const count = main.length + folders.length;
    folders.forEach(([fk, ps], j) => {
      const last = j === count - 1;
      const open = openFolders.has(folderKey(parent!, fk));
      out.push({ type: "folder", parent: parent!, fk, n: ps.length, depth, guides, last, open, beside });
      const inner = depth ? [...guides, !last] : guides;
      if (open) ps.forEach((p, i) => person(p, depth + 1, inner, i === ps.length - 1));
    });
    main.forEach((p, i) => person(p, depth, guides, folders.length + i === count - 1));
  };

  // collapsed back: the first of his line, «⋯ n more above ⋯», and he with his disciples
  const find = (id: number) => kids.get(parentOf.get(id) ?? null)?.find((p) => p.id === id);
  const top = up.length > 2 ? find(up[0]) : undefined, focus = up.length > 2 ? find(up[up.length - 1]) : undefined;
  if (top && focus) {
    out.push({ type: "person", p: top, depth: 0, hasKids: true, open: true, guides: [], last: true, step: 0, folded: 0, beside: false });
    const hidden = up.slice(1, -1);
    out.push({ type: "skip", n: hidden.length, names: hidden.map((id) => find(id)?.name ?? "?").join(" → "), depth: 1 });
    person(focus, 1, [], true);
  } else walk(null, 0, []);
  return out;
}
