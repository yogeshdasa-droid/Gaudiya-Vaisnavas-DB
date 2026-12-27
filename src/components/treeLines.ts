// The lines of a person in the tree, to change what is said on them (27-12-2026): the note and whether it is disputed, of the
// line to its guru, to its other gurus and to its relatives; and the group it is drawn in.
import { PersonListItem } from "../api";
import { foldName } from "../fold";
import { RelKind } from "./paramparas";

export interface TreeLine {
  /** the guru or the relative at the other end */
  guru: number;
  /** the line it is placed by in the tree (the others are of `links` and `family`) */
  own: boolean;
  kind: RelKind;
  note: string;
  disputed: boolean;
}

/** The lines that come to a person, as they are drawn: that of its place in the tree, the first. */
export function linesOf(p: PersonListItem): TreeLine[] {
  const parent = p.tree?.parent ?? null;
  return [
    ...(p.tree && parent !== null ? [{ guru: parent, own: true, kind: p.tree.kind, note: p.tree.note, disputed: p.tree.disputed }] : []),
    ...p.links.filter((l) => l.guru !== parent).map((l) => ({ guru: l.guru, own: false, kind: l.kind, note: l.note, disputed: l.disputed })),
    ...p.family.map((f) => ({ guru: f.relative, own: false, kind: "family" as const, note: f.note, disputed: f.disputed })),
  ];
}

/** Those of `now` that are not as they were. */
export const changed = (was: TreeLine[], now: TreeLine[]): TreeLine[] => now.filter((l, i) => l.note.trim() !== was[i].note.trim() || l.disputed !== was[i].disputed);

/** The groups there are in the tree, to choose one of them. */
export const groupsOf = (persons: PersonListItem[]): string[] => [...new Set(persons.map((p) => p.tree?.group ?? ""))].filter(Boolean).sort((a, b) => foldName(a).localeCompare(foldName(b)));
