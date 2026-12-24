// The drawing of «Linaje»: who goes in it, where each box goes and the lines between them. Without the window (no
// React), so that it can be tested with every record of the library (lineageGraph.test.ts). The places and the lines
// are worked out in rowLayout.ts: it always fits in the width of the window.
import { isSpouse, lineOfKind, PersonListItem } from "../api";
import { inLines, listNames, ListName, Measure, PHOTO, roughly } from "./boxText";
import { Parampara, paramparaMembers, RelKind } from "./paramparas";
import { moved, RowBox, RowEdge, rowLayout, SIDE } from "./rowLayout";

export const W = 204; // box width
const GAP = 26; // between two boxes of a row
const STRIP = 28; // on the left, for the generations
const EDGE = 12; // and on the right
const MAX_NODES = 450; // more than this is unreadable (and slow)
/** from this many people on, the generations that follow stay folded: each one opens with the «+» of its guru */
export const FOLD_FROM = 150;
const MANY = 30; // and those with more disciples than this are the first to stay folded
const LIST_MIN = 3; // from this many disciples without disciples under the same gurus, they go in a list box
const LIST_MAX = 20; // names in one list box at most: more go in another box beside it

export type LineageLine = "all" | "diksa" | "siksa";

/** One relation guru → disciple: its place in the tree, or one of its other gurus. */
export interface Rel {
  from: number;
  to: number;
  kind: RelKind;
  note: string;
  disputed: boolean;
  /** a step of a paramparā list where the data has no line */
  list?: boolean;
}

/** All the guru → disciple relations of the data (place in the tree and other gurus); with `family`, also the family
 *  lines (relative above → person below; 16-11-2026, for the family of Vraja, which is outside the tree). */
export function relations(persons: PersonListItem[], family = false): Rel[] {
  const ids = new Set(persons.map((p) => p.id));
  const out: Rel[] = [];
  for (const p of persons) {
    if (p.tree && p.tree.parent !== null && ids.has(p.tree.parent))
      out.push({ from: p.tree.parent, to: p.id, kind: p.tree.kind, note: p.tree.note, disputed: p.tree.disputed });
    for (const l of p.links)
      if (ids.has(l.guru) && !(p.tree && p.tree.parent === l.guru)) out.push({ from: l.guru, to: p.id, kind: l.kind, note: l.note, disputed: l.disputed });
    if (family)
      for (const f of p.family)
        if (ids.has(f.relative) && !out.some((r) => r.from === f.relative && r.to === p.id))
          out.push({ from: f.relative, to: p.id, kind: "family", note: f.note, disputed: f.disputed });
  }
  return out;
}

const keep = (r: Rel, line: LineageLine) => line === "all" || r.kind === "family" || lineOfKind(r.kind) === line;
const wed = (r: Rel) => r.kind === "family" && isSpouse(r.note);

/** What has been opened and folded by hand, with the «+» and «−» of the boxes. */
export interface Opened {
  /** whose gurus / whose disciples have been opened */
  up: ReadonlySet<number>;
  down: ReadonlySet<number>;
  /** whose disciples have been folded */
  shut: ReadonlySet<number>;
  /** everything asked for with the generations, however many they are */
  all?: boolean;
}
const NONE: ReadonlySet<number> = new Set();
export const NOTHING_OPENED: Opened = { up: NONE, down: NONE, shut: NONE };

export interface LineageInput {
  persons: PersonListItem[];
  byId: Map<number, PersonListItem>;
  center: number | null;
  up: number;
  down: number;
  line: LineageLine;
  pp: Parampara | null;
  ppSteps: number;
  withFamily: boolean;
  opened?: Opened;
  /** the width there is for the drawing */
  width?: number;
  measure?: Measure;
}

/** Who is drawn: each person with its generation (−n gurus, +n disciples), and the lines between them. */
function whoIsDrawn({ persons, byId, center, up, down, line, pp, withFamily, opened = NOTHING_OPENED }: LineageInput) {
  if (!pp && (center === null || !byId.has(center))) return null;
  const rels = relations(persons, withFamily || !!pp?.family).filter((r) => keep(r, line));
  const gurusOf = new Map<number, Rel[]>();
  const discOf = new Map<number, Rel[]>();
  // husband and wife are on the same row, not one above the other
  for (const r of rels.filter((r) => !wed(r) && r.from !== r.to)) {
    gurusOf.set(r.to, [...(gurusOf.get(r.to) ?? []), r]);
    discOf.set(r.from, [...(discOf.get(r.from) ?? []), r]);
  }
  // the disciples in the tree's order
  const pos = (id: number) => byId.get(id)?.tree?.pos ?? 0;
  for (const ds of discOf.values()) ds.sort((a, b) => pos(a.to) - pos(b.to));

  let gen: Map<number, number>;
  let edges: Rel[] = [];
  let cut = false; // more than can be drawn
  let folded = false; // generations left folded because they are many people
  if (pp) {
    // a paramparā: its steps 1, 2, 3… and the disciples of the last one
    const m = paramparaMembers(pp, persons, down, (r) => keep(r, line), MAX_NODES);
    if (!m.steps) return null;
    ({ gen, cut, edges } = m);
  } else {
    gen = new Map<number, number>([[center!, 0]]);
    let frontier = [center!];
    for (let g = 1; g <= up && frontier.length; g++) {
      const next: number[] = [];
      for (const id of frontier)
        for (const r of gurusOf.get(id) ?? [])
          if (!gen.has(r.from)) {
            gen.set(r.from, -g);
            next.push(r.from);
          }
      frontier = next;
    }
    frontier = [center!];
    for (let g = 1; g <= down && frontier.length && !cut; g++) {
      const of = (max: number) => {
        const next = new Set<number>();
        for (const id of frontier) {
          const ds = opened.shut.has(id) ? [] : (discOf.get(id) ?? []).filter((r) => !gen.has(r.to));
          if (ds.length <= max) for (const r of ds) next.add(r.to);
        }
        return next;
      };
      let next = of(Infinity);
      if (g > 1 && !opened.all && gen.size + next.size > FOLD_FROM) {
        folded = true;
        next = of(MANY);
        if (gen.size + next.size > FOLD_FROM) break;
      }
      for (const id of next) {
        if (gen.size >= MAX_NODES) {
          cut = true;
          break;
        }
        gen.set(id, g);
      }
      frontier = [...next].filter((id) => gen.has(id));
    }
  }
  // what was opened by hand, also of those who came in that way
  const before = new Set(gen.keys());
  for (let changed = true; changed && !cut; ) {
    changed = false;
    const add = (id: number, g: number) => {
      if (gen.has(id)) return;
      if (gen.size >= MAX_NODES) {
        cut = true;
        return;
      }
      gen.set(id, g);
      changed = true;
    };
    for (const [id, g] of [...gen]) {
      if (opened.up.has(id)) for (const r of gurusOf.get(id) ?? []) add(r.from, g - 1);
      if (opened.down.has(id)) for (const r of discOf.get(id) ?? []) add(r.to, g + 1);
    }
  }
  if (!pp) {
    // the husbands and wives of those drawn, on their row
    for (let changed = true; changed; ) {
      changed = false;
      for (const r of rels)
        if (wed(r) && gen.has(r.from) !== gen.has(r.to) && gen.size < MAX_NODES) {
          if (gen.has(r.from)) gen.set(r.to, gen.get(r.from)!);
          else gen.set(r.from, gen.get(r.to)!);
          changed = true;
        }
    }
  }
  // the lines between the people drawn (also a second guru of someone, if he is drawn)
  const own = rels.filter((r) => gen.has(r.from) && gen.has(r.to) && r.from !== r.to);
  if (!pp) edges = own;
  else if (gen.size > before.size) edges = [...edges, ...own.filter((r) => !before.has(r.from) || !before.has(r.to))];
  // and how many each one has that are not drawn: for his «+»
  const count = (of: Map<number, Rel[]>, end: "from" | "to") => {
    const out = new Map<number, number>();
    for (const id of gen.keys()) {
      const n = new Set((of.get(id) ?? []).map((r) => r[end]).filter((x) => !gen.has(x))).size;
      if (n) out.set(id, n);
    }
    return out;
  };
  // those whose disciples can be folded again
  const canShut = new Set(
    [...gen].filter(([id, g]) => (opened.down.has(id) || (!pp && g > 0 && g < down)) && !opened.shut.has(id) && (discOf.get(id) ?? []).some((r) => gen.get(r.to) === g + 1)).map(([id]) => id),
  );
  return { gen, edges, cut, folded, hiddenUp: count(gurusOf, "from"), hiddenDown: count(discOf, "to"), canShut };
}

/** The graph: gurus up to `up` generations, disciples down to `down`, and what has been opened by hand (null: nobody
 *  chosen). */
export function lineageGraph(input: LineageInput) {
  const { byId, center, pp, ppSteps, width: room = 1000, measure = roughly } = input;
  const who = whoIsDrawn(input);
  if (!who) return null;
  const { gen, edges, cut, folded, hiddenUp, hiddenDown, canShut } = who;
  // the notes and doubts, numbered for the margin
  const notes: { n: number; rel: Rel }[] = [];
  // a family line's note is just its word («son», «daughter»): written on the line, not a numbered note (16-11-2026)
  for (const r of edges) if ((r.note && r.kind !== "family") || r.disputed) notes.push({ n: notes.length + 1, rel: r });
  const noteOf = new Map(notes.map((x) => [`${x.rel.from}-${x.rel.to}`, x.n]));

  // the relation each person is drawn with (to a guru drawn above it)
  const relOf = new Map<number, Rel>();
  for (const r of edges) {
    const prev = relOf.get(r.to);
    const own = byId.get(r.to)?.tree?.parent === r.from;
    if (gen.get(r.from)! < gen.get(r.to)! && (!prev || own)) relOf.set(r.to, r);
  }

  // ---- the list boxes: disciples with no disciples drawn, three or more under the same gurus, one name under the other
  // (Whisper, 13-11-2026: «que se recojan en forma de columna»). Whoever has a line going out of him keeps a box of his
  // own, also when it goes to someone on his row or above: a name in a list has no place of its own to draw it from
  // (24-12-2026, «Cannot read properties of undefined (reading 'x')»)
  const hasDisc = new Set(edges.map((r) => r.from));
  const into = new Map<number, Rel[]>();
  for (const r of edges) into.set(r.to, [...(into.get(r.to) ?? []), r]);
  const fixed = (id: number) => (pp ? gen.get(id)! <= ppSteps : id === center);
  const alike = new Map<string, number[]>();
  for (const [id, g] of gen) {
    const rs = into.get(id) ?? [];
    if (!relOf.has(id) || fixed(id) || hasDisc.has(id) || rs.some((r) => wed(r) || gen.get(r.from)! >= g)) continue;
    // with one guru, whatever the kind (it is written beside each name); with several, the same gurus in the same way
    const of = rs.length === 1 ? `${rs[0].from}` : rs.map((r) => `${r.from}:${r.kind}${r.disputed ? "?" : ""}`).sort().join("|");
    const k = `${g}/${of}`;
    alike.set(k, [...(alike.get(k) ?? []), id]);
  }
  const maxW = Math.max(W * 2 + GAP, room - STRIP - EDGE - SIDE * 2);
  const cols = Math.floor((maxW + GAP) / (W + GAP));
  const pos = (id: number) => byId.get(id)?.tree?.pos ?? 0;
  const lists: { key: string; gurus: number[]; items: number[]; names: ListName[]; kind: RelKind; gen: number; x: number; y: number; h: number }[] = [];
  const inList = new Set<number>();
  for (const [k, ids] of alike) {
    if (ids.length < LIST_MIN) continue;
    ids.sort((a, b) => pos(a) - pos(b));
    // short columns, as many as fit in a row, before one long one
    const n = Math.max(ids.length <= 8 ? 1 : Math.min(cols, Math.ceil(ids.length / 6)), Math.ceil(ids.length / LIST_MAX));
    const per = Math.ceil(ids.length / n);
    const kind = mostly(ids.map((id) => relOf.get(id)!));
    for (let c = 0; c * per < ids.length; c++) {
      const items = ids.slice(c * per, (c + 1) * per);
      for (const id of items) inList.add(id);
      const { names, h } = listNames(
        items.map((id) => {
          const p = byId.get(id)!;
          const rel = relOf.get(id)!;
          // under the name: his kind when it is not the one of the line, his note, a doubt
          return { id, name: p.name, photo: p.hasPhoto, plus: hiddenDown.has(id), sub: rel.kind !== kind || rel.disputed || noteOf.has(`${rel.from}-${id}`) };
        }),
        W,
        measure,
      );
      lists.push({ key: `L${k}-${c}`, gurus: (into.get(ids[0]) ?? []).map((r) => r.from), items, names, kind, gen: gen.get(ids[0])!, x: 0, y: 0, h });
    }
  }

  // ---- husband and wife (and the parents of the same child) side by side, the husband between his wives
  const order = [...gen.keys()].filter((id) => !inList.has(id)).sort((a, b) => gen.get(a)! - gen.get(b)!);
  const kids = new Map<number, Set<number>>();
  const mates = new Map<number, Set<number>>();
  const mate = (a: number, b: number) => {
    if (a === b || gen.get(a) !== gen.get(b)) return;
    mates.set(a, (mates.get(a) ?? new Set()).add(b));
    mates.set(b, (mates.get(b) ?? new Set()).add(a));
  };
  for (const r of edges)
    if (wed(r)) mate(r.from, r.to);
    else if (r.kind === "family") kids.set(r.to, (kids.get(r.to) ?? new Set()).add(r.from));
  for (const ps of kids.values()) for (const a of ps) for (const b of ps) mate(a, b);
  const groupOf = new Map<number, string>();
  const beside = new Set<string>(); // the couples whose boxes touch
  const placed: number[] = [];
  const done = new Set<number>();
  for (const id of order) {
    if (done.has(id)) continue;
    const all = [id];
    for (const a of all) for (const b of mates.get(a) ?? []) if (!all.includes(b)) all.push(b);
    for (const a of all) done.add(a);
    if (all.length > 1 && all.length <= cols) {
      const hub = all.reduce((a, b) => ((mates.get(b)?.size ?? 0) > (mates.get(a)?.size ?? 0) ? b : a));
      const others = all.filter((a) => a !== hub);
      const row = others.length > 1 ? [others[0], hub, ...others.slice(1)] : id === hub ? [hub, ...others] : [...others, hub];
      row.forEach((a, i) => {
        groupOf.set(a, `C${id}`);
        if (i) beside.add(`${row[i - 1]}-${a}`).add(`${a}-${row[i - 1]}`);
      });
      placed.push(...row);
    } else placed.push(...all);
  }

  // ---- the places
  const boxText = new Map<number, string[]>();
  const boxes: RowBox[] = placed.map((id, i) => {
    const p = byId.get(id)!;
    const text = inLines(p.name, W - 18 - (p.hasPhoto ? PHOTO + 6 : 0), 13, measure);
    boxText.set(id, text);
    const sub = relOf.has(id) || id === center;
    return { key: `P${id}`, gen: gen.get(id)!, w: W, h: Math.max(p.hasPhoto ? PHOTO + 12 : 0, 11 + text.length * 16 + (sub ? 14 : 2)), rank: hasDisc.has(id) ? 2 : 1, order: i, group: groupOf.get(id), stretch: true };
  });
  for (const [i, l] of lists.entries()) boxes.push({ key: l.key, gen: l.gen, w: W, h: l.h, rank: 0, order: i });
  const netOf = (r: Rel) => `${r.from}|${r.kind}${r.disputed ? "?" : ""}${r.list ? "l" : ""}`;
  const touching = (r: Rel) => wed(r) && beside.has(`${r.from}-${r.to}`);
  const word = (r: Rel) => noteOf.has(`${r.from}-${r.to}`) || (r.kind === "family" && !!r.note && !wed(r));
  // the children of husband and wife: one line, from between the two
  const isWed = new Set(edges.filter(touching).flatMap((r) => [`${r.from}-${r.to}`, `${r.to}-${r.from}`]));
  const parent = (r: Rel) => r.kind === "family" && !wed(r) && !r.disputed;
  const partner = (r: Rel) => (parent(r) ? edges.find((o) => parent(o) && o.to === r.to && isWed.has(`${r.from}-${o.from}`))?.from : undefined);
  const drawn = edges
    .filter((r) => !inList.has(r.to) && !touching(r))
    .map((r): { key: string; rel: Rel; to: string; label: boolean; also?: number } => ({ key: `${r.from}-${r.to}`, rel: r, to: `P${r.to}`, label: word(r), also: partner(r) }))
    .filter((d, _, all) => d.also === undefined || all.find((o) => o.rel.to === d.rel.to && (o.rel.from === d.rel.from || o.rel.from === d.also)) === d);
  // one line from each guru to each list box, of the kind most of its people have
  for (const l of lists)
    for (const gu of l.gurus) {
      const rs = l.items.map((id) => into.get(id)!.find((r) => r.from === gu)!);
      const kind = l.gurus.length > 1 ? mostly(rs) : l.kind;
      drawn.push({ key: l.gurus.length > 1 ? `${l.key}<${gu}` : l.key, rel: { from: gu, to: l.items[0], kind, note: "", disputed: l.gurus.length > 1 && rs[0].disputed }, to: l.key, label: false });
    }
  const seen = new Set<string>();
  const rowEdges: RowEdge[] = [];
  for (const d of drawn) {
    if (seen.has(d.key)) continue;
    seen.add(d.key);
    rowEdges.push({ key: d.key, from: `P${d.rel.from}`, to: d.to, net: d.also === undefined ? netOf(d.rel) : `${netOf(d.rel)}+${d.also}`, label: d.label, couple: d.also === undefined ? undefined : `P${d.also}` });
  }
  const lay = rowLayout(boxes, rowEdges, { maxW, gap: GAP, start: pp ? 1 : 0 });
  const dx = STRIP - lay.minX;
  const nodes = placed.map((id) => {
    const b = lay.at.get(`P${id}`)!;
    return { id, p: byId.get(id)!, gen: gen.get(id)!, text: boxText.get(id)!, x: b.x + dx, y: b.y, h: b.h };
  });
  for (const l of lists) {
    const b = lay.at.get(l.key)!;
    [l.x, l.y] = [b.x + dx, b.y];
  }
  const nodeAt = new Map(nodes.map((n) => [n.id, n]));
  const lines = drawn
    .filter((d, i) => drawn.findIndex((o) => o.key === d.key) === i)
    .map((d) => {
      const l = lay.lines.get(d.key)!;
      return { key: d.key, rel: d.rel, also: d.also, to: d.to, pts: l.pts.map(([x, y]): [number, number] => [x + dx, y]), d: moved(l.d, dx), mx: l.lx + dx, my: l.ly, n: noteOf.get(d.key) };
    });
  // husband and wife: a double line «═» between the two boxes, side by side
  for (const r of edges.filter(touching)) {
    const [a, b] = [nodeAt.get(r.from)!, nodeAt.get(r.to)!].sort((p, q) => p.x - q.x);
    const y = a.y + a.h / 2;
    const [x1, x2] = [a.x + W, b.x];
    const key = `${r.from}-${r.to}`;
    if (!lines.some((l) => l.key === key))
      lines.push({ key, rel: r, also: undefined, to: `P${r.to}`, pts: [[x1, y], [x2, y]], d: `M${x1},${y - 2} L${x2},${y - 2} M${x1},${y + 2} L${x2},${y + 2}`, mx: (x1 + x2) / 2, my: y, n: noteOf.get(key) });
  }
  return {
    nodes,
    lists,
    noteOf,
    lines,
    notes,
    /** the generations: from where to where */
    rows: lay.bands,
    width: lay.maxX + dx + EDGE,
    height: lay.height + 20,
    cut,
    folded,
    relOf,
    hiddenUp,
    hiddenDown,
    canShut,
    count: gen.size,
  };
}

/** The kind most of them have. */
function mostly(rs: Rel[]): RelKind {
  const kinds = new Map<RelKind, number>();
  for (const r of rs) kinds.set(r.kind, (kinds.get(r.kind) ?? 0) + 1);
  return [...kinds].sort((a, b) => b[1] - a[1])[0][0];
}
