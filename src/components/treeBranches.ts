// The Paramparā Tree: who goes under whom, which branches are open, and where each box goes. Without the window (no
// React), so that it can be tested (treeBranches.test.ts). It starts folded (24-12-2026: 1.282 people at once were a
// drawing of 45.000 px, unreadable at any size) and opens by branches.
import { lineOfKind, PersonListItem, sortDisciples, TreeKind } from "../api";
import { inLines, listNames, ListName, Measure, PHOTO, roughly } from "./boxText";
import { moved, RowBox, RowEdge, rowLayout, SIDE } from "./rowLayout";

/** What the drawing shows: the whole tree, or only the dīkṣā or the śikṣā line. */
export type TreeLine = "all" | "diksa" | "siksa";
/** How it is drawn: guru on the left (as before) or on top (as a printed chart). */
export type TreeDir = "lr" | "tb";

/** For each record drawn: the guru it goes under (null: it starts a branch)
 *  and how they are related; and the other lines to draw. */
export function arrange(persons: PersonListItem[], line: TreeLine) {
  const inTree = persons.filter((p) => p.tree);
  const ids = new Set(inTree.map((p) => p.id));
  const treeParent = (p: PersonListItem) => (p.tree!.parent !== null && ids.has(p.tree!.parent) ? p.tree!.parent : null);
  // the guru in one line: its place in the tree, or one of its other gurus
  const guruOf = (p: PersonListItem, line: "diksa" | "siksa"): { guru: number; kind: TreeKind } | null => {
    const up = treeParent(p);
    if (up !== null && lineOfKind(p.tree!.kind) === line) return { guru: up, kind: p.tree!.kind };
    return p.links.find((l) => lineOfKind(l.kind) === line && ids.has(l.guru)) ?? null;
  };
  const under = new Map<number, { parent: number | null; kind: TreeKind | null }>();
  if (line === "all") {
    for (const p of inTree) under.set(p.id, { parent: treeParent(p), kind: treeParent(p) !== null ? p.tree!.kind : null });
  } else {
    const gurus = new Set<number>();
    for (const p of inTree) {
      const g = guruOf(p, line);
      if (g !== null) gurus.add(g.guru);
    }
    for (const p of inTree) {
      const g = guruOf(p, line);
      if (g !== null || gurus.has(p.id)) under.set(p.id, { parent: g?.guru ?? null, kind: g?.kind ?? null });
    }
    // the śikṣā line goes on through the gurus above (dīkṣā or not), so that it does not break
    if (line === "siksa") {
      const byId = new Map(inTree.map((p) => [p.id, p]));
      for (const id of [...under.keys()]) {
        let cur = byId.get(id)!;
        while (under.get(cur.id)!.parent === null) {
          const up = treeParent(cur);
          if (up === null) break;
          under.set(cur.id, { parent: up, kind: cur.tree!.kind });
          if (under.has(up)) break;
          under.set(up, { parent: null, kind: null });
          cur = byId.get(up)!;
        }
      }
    }
  }
  // other lines: the other gurus not used to place the record (in a line view, only of that kind),
  // and in the whole tree its relatives (family)
  const extras: { from: number; to: number; kind: TreeKind | "family"; note: string; disputed: boolean }[] = [];
  for (const p of inTree) {
    if (!under.has(p.id)) continue;
    const placed = under.get(p.id)!.parent;
    const others = [
      ...p.links.map((l) => ({ guru: l.guru, kind: l.kind as TreeKind | "family", note: l.note, disputed: l.disputed })),
      ...(treeParent(p) !== null ? [{ guru: treeParent(p)!, kind: p.tree!.kind as TreeKind | "family", note: p.tree!.note, disputed: p.tree!.disputed }] : []),
      ...(line === "all" ? p.family.map((f) => ({ guru: f.relative, kind: "family" as const, note: f.note, disputed: f.disputed })) : []),
    ];
    for (const o of others) {
      if (o.guru === placed || !under.has(o.guru) || (line !== "all" && o.kind !== "family" && lineOfKind(o.kind) !== line)) continue;
      if (!extras.some((x) => x.from === o.guru && x.to === p.id)) extras.push({ from: o.guru, to: p.id, kind: o.kind, note: o.note, disputed: o.disputed });
    }
  }
  return { under, extras };
}

/** The whole tree of a line: who has whom, in order, and how many people there are in each branch. */
export interface Branches {
  under: Map<number, { parent: number | null; kind: TreeKind | null }>;
  extras: ReturnType<typeof arrange>["extras"];
  /** null: those who start a branch */
  kids: Map<number | null, PersonListItem[]>;
  byId: Map<number, PersonListItem>;
  size: Map<number, number>;
}
export function branches(persons: PersonListItem[], line: TreeLine): Branches {
  const { under, extras } = arrange(persons, line);
  const byId = new Map(persons.map((p) => [p.id, p]));
  const kids = new Map<number | null, PersonListItem[]>();
  for (const [id, u] of under) kids.set(u.parent, [...(kids.get(u.parent) ?? []), byId.get(id)!]);
  sortDisciples(kids);
  const size = new Map<number, number>();
  const seen = new Set<number>();
  const walk = (id: number): number => {
    seen.add(id);
    let n = 0;
    for (const c of kids.get(id) ?? []) if (!seen.has(c.id)) n += 1 + walk(c.id);
    size.set(id, n);
    return n;
  };
  const roots = kids.get(null) ?? [];
  for (const r of roots) walk(r.id);
  // records caught in a loop of gurus (a mistake in the data) still show, on their own
  for (const id of under.keys())
    if (!seen.has(id)) {
      roots.push(byId.get(id)!);
      walk(id);
    }
  if (roots.length) kids.set(null, roots);
  return { under, extras, kids, byId, size };
}

/** What is open at first: down the biggest branch, until the next step would bring in too many people. */
export function startOpen({ kids, size }: Branches, max = 50): Set<number> {
  const open = new Set<number>();
  const next = (kids.get(null) ?? []).map((p) => p.id);
  let n = 0;
  while (next.length) {
    const big = next.reduce((a, b) => (size.get(b)! > size.get(a)! ? b : a));
    const ds = (kids.get(big) ?? []).filter((c) => !open.has(c.id));
    if (!ds.length || (n + ds.length > max && open.size)) break;
    n += ds.length;
    open.add(big);
    next.splice(next.indexOf(big), 1, ...ds.map((c) => c.id));
  }
  return open;
}
/** The gurus above someone, up to the first one: they have to be open for him to be seen. */
export function wayTo({ under }: Branches, id: number): number[] {
  const out: number[] = [];
  for (let up = under.get(id)?.parent ?? null; up !== null && !out.includes(up); up = under.get(up)?.parent ?? null) out.push(up);
  return out;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** A box: one person, a list of disciples (one name under the other), or a chain: one guru – one disciple, several times. */
export interface TreeBox extends Rect {
  key: string;
  sort: "one" | "list" | "chain";
  names: (ListName & { p: PersonListItem; kind: TreeKind | null })[];
  /** the guru it hangs from, and how */
  parent: number | null;
  kind: TreeKind | null;
  depth: number;
  /** the name of its group: on top of a list */
  group: string;
}
/** A line from a guru (or relative) to a disciple. */
export interface TreeStroke {
  key: string;
  from: number;
  to: number;
  kind: TreeKind | "family";
  /** not the line it is placed by */
  extra: boolean;
  note: string;
  disputed: boolean;
  d: string;
  /** where its word goes */
  mx: number;
  my: number;
}

export const TREE_W = 212; // box width
const GAP = 26; // between boxes, top to bottom
const DX = TREE_W + 96; // from one generation to the next, left to right
const EDGE = 12;
const LIST_MIN = 3; // so many disciples of one guru with nobody open under them (or more) go in a list box
const LIST_MAX = 20;

/** A cubic curve from (x1,y1) to (x2,y2) with control points c1 c2, and its middle (for the word on it). */
function curve(x1: number, y1: number, c1x: number, c1y: number, c2x: number, c2y: number, x2: number, y2: number) {
  return { d: `M${x1},${y1} C${c1x},${c1y} ${c2x},${c2y} ${x2},${y2}`, mx: (x1 + 3 * c1x + 3 * c2x + x2) / 8, my: (y1 + 3 * c1y + 3 * c2y + y2) / 8 };
}
/** Left to right: from the right side of the guru to the left side of the disciple. */
function pathLR(a: Rect, b: Rect) {
  const y1 = a.y + a.h / 2;
  const y2 = b.y + b.h / 2;
  // a guru in the same column as the disciple, or further right: an arc on the left
  if (a.x >= b.x) {
    const bend = 40 + Math.min(80, Math.abs(y2 - y1) / 4);
    return curve(a.x, y1, a.x - bend, y1, b.x - bend, y2, b.x, y2);
  }
  const x1 = a.x + a.w;
  const bend = Math.max(40, (b.x - x1) / 2);
  return curve(x1, y1, x1 + bend, y1, b.x - bend, y2, b.x, y2);
}
export interface TreeOptions {
  /** those whose disciples are all seen */
  open: ReadonlySet<number>;
  /** seen although their guru is not open: the way down to someone, without all the others (they wait in the «+») */
  way?: ReadonlySet<number>;
  dir: TreeDir;
  width?: number;
  measure?: Measure;
}
/** The drawing: the people whose gurus are open, and the ways down to those looked for. */
export function drawTree(b: Branches, { open, way = new Set(), dir, width: room = 1000, measure = roughly }: TreeOptions) {
  // ---- who is seen, in the tree's order
  const kidsOf = new Map<number | null, number[]>();
  const parentOf = new Map<number, number | null>();
  const depthOf = new Map<number, number>(); // of the box, below
  const walk = (parent: number | null) => {
    const mine: number[] = [];
    kidsOf.set(parent, mine);
    for (const c of b.kids.get(parent) ?? [])
      if (!parentOf.has(c.id) && (parent === null || open.has(parent) || way.has(c.id))) {
        parentOf.set(c.id, parent);
        mine.push(c.id);
      }
    for (const c of mine) if (b.kids.has(c)) walk(c);
  };
  walk(null);
  const seen = [...parentOf.keys()];
  const extras = b.extras.filter((x) => parentOf.has(x.from) && parentOf.has(x.to));
  const busy = new Set(extras.flatMap((x) => [x.from, x.to])); // they keep a box of their own, to draw their lines from
  const groupOf = (id: number) => (b.byId.get(id)?.tree?.group ?? "").trim();
  const below = (id: number) => kidsOf.get(id) ?? [];
  const kindOf = (id: number) => (parentOf.get(id) === null ? null : (b.under.get(id)?.kind ?? null));
  /** how many disciples he has that are not seen */
  const hidden = new Map<number, number>();
  for (const id of seen) {
    const n = (b.kids.get(id) ?? []).filter((c) => !parentOf.has(c.id)).length;
    if (n) hidden.set(id, n);
  }

  // ---- the boxes
  const boxes: TreeBox[] = [];
  const boxOf = new Map<number, TreeBox>();
  const maxW = Math.max(TREE_W * 2 + GAP, room - EDGE * 2 - SIDE * 2);
  const cols = Math.floor((maxW + GAP) / (TREE_W + GAP));
  const add = (sort: TreeBox["sort"], ids: number[], depth: number, group = "") => {
    const main = sort === "list" ? mostly(ids.map(kindOf)) : kindOf(ids[0]);
    if (sort === "one") group = groupOf(ids[0]);
    let names: TreeBox["names"];
    let h: number;
    if (sort === "one") {
      const p = b.byId.get(ids[0])!;
      const text = inLines(p.name, TREE_W - 18 - (p.hasPhoto ? PHOTO + 6 : 0), 13, measure);
      const sub = main !== null;
      h = Math.max(p.hasPhoto ? PHOTO + 12 : 0, 11 + text.length * 16 + (sub ? 14 : 2));
      names = [{ id: ids[0], y: 0, h, text, sub, p, kind: main }];
    } else {
      const list = listNames(
        ids.map((id) => {
          const p = b.byId.get(id)!;
          return { id, name: p.name, photo: p.hasPhoto, plus: hidden.has(id) && (sort === "list" || id !== ids[ids.length - 1]), sub: sort === "list" && kindOf(id) !== main };
        }),
        TREE_W,
        measure,
        group ? 24 : 6,
      );
      h = list.h;
      names = list.names.map((n) => ({ ...n, p: b.byId.get(n.id)!, kind: kindOf(n.id) }));
    }
    const box: TreeBox = { key: `${sort}${ids[0]}`, sort, names, parent: parentOf.get(ids[0])!, kind: main, depth, group, x: 0, y: 0, w: TREE_W, h };
    boxes.push(box);
    for (const id of ids) (boxOf.set(id, box), depthOf.set(id, depth));
  };
  // the start of a branch, or the disciples of a guru: the lists first, then the rest, each one with those below
  const lay = (parent: number | null, depth: number) => {
    const mine = kidsOf.get(parent) ?? [];
    const alone = mine.filter((id) => !below(id).length && !busy.has(id));
    for (const group of new Set(alone.map(groupOf))) {
      const plain = alone.filter((id) => groupOf(id) === group);
      if (plain.length < LIST_MIN) continue;
      const n = dir === "lr" ? 1 : Math.max(plain.length <= 8 ? 1 : Math.min(cols, Math.ceil(plain.length / 6)), Math.ceil(plain.length / LIST_MAX));
      const per = Math.ceil(plain.length / n);
      for (let i = 0; i < plain.length; i += per) add("list", plain.slice(i, i + per), depth, group);
    }
    for (const id of mine) {
      if (boxOf.has(id)) continue;
      // a straight line of one guru – one disciple (Madhva → Padmanābha → …), in one box
      const chain = [id];
      const free = (x: number) => !busy.has(x);
      for (let at = id; free(at) && below(at).length === 1 && free(below(at)[0]); at = below(at)[0]) chain.push(below(at)[0]);
      const ids = chain.length >= LIST_MIN ? chain : [id];
      add(ids.length > 1 ? "chain" : "one", ids, depth);
      const last = ids[ids.length - 1];
      if (below(last).length) lay(last, depth + 1);
    }
  };
  lay(null, 0);

  // ---- the lines
  /** the line someone is placed by: its note and whether it is disputed */
  const own = (id: number) => {
    const p = b.byId.get(id)!;
    const up = b.under.get(id)!.parent;
    const from = p.tree && p.tree.parent === up ? p.tree : p.links.find((l) => l.guru === up);
    return { note: from?.note ?? "", disputed: from?.disputed ?? false };
  };
  const strokes: (Omit<TreeStroke, "d" | "mx" | "my"> & { a: TreeBox; b: TreeBox })[] = [];
  for (const box of boxes)
    if (box.parent !== null && box.kind)
      strokes.push({ key: `t${box.key}`, from: box.parent, to: box.names[0].id, kind: box.kind, extra: false, ...(box.sort === "list" ? { note: "", disputed: false } : own(box.names[0].id)), a: boxOf.get(box.parent)!, b: box });
  for (const x of extras) strokes.push({ key: `x${x.to}-${x.from}`, extra: true, ...x, a: boxOf.get(x.from)!, b: boxOf.get(x.to)! });

  // ---- the places
  let lines: TreeStroke[];
  const groups: (Rect & { name: string })[] = [];
  let width = 0;
  let height = 0;
  if (dir === "lr") {
    // each guru beside the first of his disciples: opening a branch only moves what is below it
    const byGuru = new Map<number | null, TreeBox[]>();
    for (const box of boxes) byGuru.set(box.parent, [...(byGuru.get(box.parent) ?? []), box]);
    const place = (box: TreeBox, y: number): number => {
      [box.x, box.y] = [box.depth * DX, y];
      let end = y + box.h + 12;
      const last = box.names[box.names.length - 1];
      let at = box.sort === "chain" ? y + last.y : y;
      if (box.sort !== "list") for (const c of byGuru.get(last.id) ?? []) at = place(c, at);
      end = Math.max(end, at);
      return end;
    };
    let y = 0;
    for (const box of byGuru.get(null) ?? []) y = place(box, y);
    width = Math.max(0, ...boxes.map((n) => n.x + n.w)) + 40;
    height = y + 20;
    const rect = (id: number): Rect => {
      const box = boxOf.get(id)!;
      const n = box.names.find((n) => n.id === id)!;
      return { x: box.x, y: box.y + n.y, w: box.w, h: n.h };
    };
    lines = strokes.map(({ a: _a, b: to, ...s }) => ({ ...s, ...pathLR(rect(s.from), s.extra ? rect(s.to) : { ...to, h: Math.min(to.h, to.names[0].h + (to.sort === "one" ? 0 : 12)) }) }));
  } else {
    // the members of a group side by side, in a frame with its name
    const members = new Map<string, TreeBox[]>();
    for (const box of boxes) if (box.sort === "one" && box.group) members.set(`${box.depth}|${box.group}`, [...(members.get(`${box.depth}|${box.group}`) ?? []), box]);
    const frame = new Map<string, string>(); // box → its frame
    const frames = new Map<string, TreeBox[]>();
    for (const [k, ms] of members)
      for (let i = 0; i < ms.length; i += cols) {
        const part = ms.slice(i, i + cols);
        if (part.length < 2) continue;
        frames.set(`${k}|${i}`, part);
        for (const m of part) frame.set(m.key, `${k}|${i}`);
      }
    const rowBoxes: RowBox[] = boxes.map((n, i) => ({
      key: n.key,
      gen: n.depth,
      w: n.w,
      h: n.h,
      rank: n.sort === "list" ? 0 : below(n.names[n.names.length - 1].id).length ? 2 : 1,
      order: i,
      group: frame.get(n.key),
      stretch: n.sort === "one",
      head: frame.has(n.key) ? 1 : 0,
    }));
    const edges: RowEdge[] = strokes.map((s) => ({ key: s.key, from: s.a.key, to: s.b.key, net: `${s.from}|${s.kind}${s.disputed ? "?" : ""}${s.extra ? "x" : ""}`, label: !!s.note || s.disputed }));
    const out = rowLayout(rowBoxes, edges, { maxW, gap: GAP });
    const dx = EDGE - out.minX;
    for (const n of boxes) {
      const r = out.at.get(n.key)!;
      [n.x, n.y, n.h] = [r.x + dx, r.y, r.h];
      if (n.sort === "one") n.names[0].h = r.h;
    }
    for (const [k, ms] of frames) {
      const [x0, x1] = [Math.min(...ms.map((m) => m.x)), Math.max(...ms.map((m) => m.x + m.w))];
      const [y0, y1] = [Math.min(...ms.map((m) => m.y)), Math.max(...ms.map((m) => m.y + m.h))];
      groups.push({ name: k.split("|")[1], x: x0 - 9, y: y0 - 20, w: x1 - x0 + 18, h: y1 - y0 + 29 });
    }
    lines = strokes.map(({ a: _a, b: _b, ...s }) => {
      const l = out.lines.get(s.key)!;
      return { ...s, d: moved(l.d, dx), mx: l.lx + dx, my: l.ly };
    });
    width = Math.max(out.maxX + dx, ...groups.map((g) => g.x + g.w)) + EDGE;
    height = out.height + 20;
  }
  const at = new Map<number, Rect>();
  for (const box of boxes) for (const n of box.names) at.set(n.id, { x: box.x, y: box.y + n.y, w: box.w, h: n.h });
  return { boxes, lines, groups, width, height, at, hidden, count: seen.length };
}

function mostly(kinds: (TreeKind | null)[]): TreeKind | null {
  const n = new Map<TreeKind | null, number>();
  for (const k of kinds) n.set(k, (n.get(k) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1])[0][0];
}
