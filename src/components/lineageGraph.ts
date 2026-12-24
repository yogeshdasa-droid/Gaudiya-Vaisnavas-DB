// The drawing of «Linaje»: who goes in it, where each box goes and the lines between them. Without the window (no
// React), so that it can be tested with every record of the library (lineageGraph.test.ts).
import dagre from "@dagrejs/dagre";
import { isSpouse, lineOfKind, PersonListItem } from "../api";
import { Parampara, paramparaMembers, RelKind } from "./paramparas";

export const W = 196; // box width
export const H = 40; // box height (name + relation)
const MAX_NODES = 450;
export const ROW = 18; // a row of a list box (disciples with no disciples, one under the other)
const LIST_MIN = 3; // from this many such disciples under one guru, they go in a list box
const LIST_MAX = 20; // names in one list box at most: more go in another box beside it // more than this is unreadable (and slow): the depths have to come down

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
}

/** The graph: gurus up to `up` generations, disciples down to `down` (null: nobody chosen). */
export function lineageGraph({ persons, byId, center, up, down, line, pp, ppSteps, withFamily }: LineageInput) {
  const gurusOf = new Map<number, Rel[]>();
  const discOf = new Map<number, Rel[]>();
  let gen: Map<number, number>;
  let cut = false;
  let edges: Rel[];
  if (pp) {
    // a paramparā: its steps 1, 2, 3… and the disciples of the last one
    const m = paramparaMembers(pp, persons, down, (r) => keep(r, line), MAX_NODES);
    if (!m.steps) return null;
    gen = m.gen;
    cut = m.cut;
    edges = m.edges;
  } else {
  if (center === null || !byId.has(center)) return null;
  const rels = relations(persons, withFamily).filter((r) => keep(r, line));
  // husband and wife are on the same row, not one above the other
  for (const r of rels.filter((r) => !(r.kind === "family" && isSpouse(r.note)))) {
    gurusOf.set(r.to, [...(gurusOf.get(r.to) ?? []), r]);
    discOf.set(r.from, [...(discOf.get(r.from) ?? []), r]);
  }
  gen = new Map<number, number>([[center, 0]]); // generation: −n gurus, +n disciples
  // up: the gurus of the gurus…
  let frontier = [center];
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
  // down: the disciples of the disciples… (in the tree's order)
  frontier = [center];
  for (let g = 1; g <= down && frontier.length && !cut; g++) {
    const next: number[] = [];
    for (const id of frontier) {
      const ds = [...(discOf.get(id) ?? [])].sort((a, b) => (byId.get(a.to)?.tree?.pos ?? 0) - (byId.get(b.to)?.tree?.pos ?? 0));
      for (const r of ds) {
        if (gen.has(r.to)) continue;
        if (gen.size >= MAX_NODES) {
          cut = true;
          break;
        }
        gen.set(r.to, g);
        next.push(r.to);
      }
      if (cut) break;
    }
    frontier = next;
  }
  // the husbands and wives of those drawn, on their row
  for (let changed = true; changed; ) {
    changed = false;
    for (const r of rels)
      if (r.kind === "family" && isSpouse(r.note) && gen.has(r.from) !== gen.has(r.to) && gen.size < MAX_NODES) {
        if (gen.has(r.from)) gen.set(r.to, gen.get(r.from)!);
        else gen.set(r.from, gen.get(r.to)!);
        changed = true;
      }
  }
  // the lines between the people drawn (also a second guru of someone, if he is drawn)
  edges = rels.filter((r) => gen.has(r.from) && gen.has(r.to) && r.from !== r.to);
  }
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
  // disciples with no disciples drawn below them and only one guru drawn: under the same guru, three or more go
  // together in one box, one name under the other (Whisper, 13-11-2026: «que se recojan en forma de columna»)
  // (whoever has a line going out of him keeps a box of his own, also when it goes to someone on his row or above: a name
  // in a list box has no place of its own to draw it from — 24-12-2026, «Cannot read properties of undefined (reading 'x')»)
  const hasDisc = new Set(edges.map((r) => r.from));
  const gurusIn = new Map<number, number>();
  for (const r of edges) gurusIn.set(r.to, (gurusIn.get(r.to) ?? 0) + 1);
  const fixed = (id: number) => (pp ? gen.get(id)! <= ppSteps : id === center);
  const byGuru = new Map<number, number[]>();
  for (const id of gen.keys()) {
    const r = relOf.get(id);
    if (!r || fixed(id) || hasDisc.has(id) || gurusIn.get(id) !== 1) continue;
    byGuru.set(r.from, [...(byGuru.get(r.from) ?? []), id]);
  }
  const listOf = new Map<number, number>(); // person → the guru whose list box holds it
  for (const [guru, ids] of byGuru) if (ids.length >= LIST_MIN) for (const id of ids) listOf.set(id, guru);
  // a long list goes in several boxes side by side (columns of LIST_MAX at most)
  const boxes: { key: string; guru: number; items: number[] }[] = [];
  for (const gu of new Set(listOf.values())) {
    const all = (byGuru.get(gu) ?? []).sort((a, b) => (byId.get(a)?.tree?.pos ?? 0) - (byId.get(b)?.tree?.pos ?? 0));
    const cols = Math.ceil(all.length / LIST_MAX);
    const per = Math.ceil(all.length / cols);
    for (let k = 0; k < cols; k++) boxes.push({ key: `L${gu}-${k}`, guru: gu, items: all.slice(k * per, (k + 1) * per) });
  }

  const g = new dagre.graphlib.Graph({ multigraph: false });
  g.setGraph({ rankdir: "TB", nodesep: 16, ranksep: 64, edgesep: 10, marginx: 12, marginy: 12 });
  g.setDefaultEdgeLabel(() => ({}));
  const order = [...gen.keys()].filter((id) => !listOf.has(id)).sort((a, b) => gen.get(a)! - gen.get(b)!);
  for (const id of order) g.setNode(`P${id}`, { width: W, height: H });
  for (const b of boxes) g.setNode(b.key, { width: W, height: 12 + b.items.length * ROW });
  for (const r of edges) {
    if (listOf.has(r.to)) continue;
    // a line against the generations (a disciple drawn above his guru) would turn the drawing over
    const [ga, gb] = [gen.get(r.from)!, gen.get(r.to)!];
    if (ga < gb && !g.hasEdge(`P${r.from}`, `P${r.to}`)) g.setEdge(`P${r.from}`, `P${r.to}`, { minlen: gb - ga, weight: r.kind === "diksa" ? 3 : 1 });
  }
  for (const b of boxes) g.setEdge(`P${b.guru}`, b.key, { minlen: 1, weight: 2 });
  dagre.layout(g);
  const nodes = order.map((id) => {
    const n = g.node(`P${id}`) as { x: number; y: number };
    return { id, p: byId.get(id)!, gen: gen.get(id)!, x: n.x - W / 2, y: n.y - H / 2 };
  });
  const lists = boxes.map(({ key, guru, items }) => {
    const h = 12 + items.length * ROW;
    const n = g.node(key) as { x: number; y: number };
    return { key, guru, items, gen: gen.get(items[0])!, x: n.x - W / 2, y: n.y - h / 2, h };
  });
  // with husbands and wives (no line above or below between them, so dagre may put one on another row): each one on
  // the row of its generation, and no two boxes of a row on one another
  if (edges.some((r) => r.kind === "family" && isSpouse(r.note))) {
    const all = [...nodes, ...lists];
    const gens = [...new Set(all.map((n) => n.gen))].sort((a, b) => a - b);
    const top = new Map<number, number>();
    let y = 0;
    for (const g0 of gens) {
      top.set(g0, y);
      y += Math.max(H, ...lists.filter((l) => l.gen === g0).map((l) => l.h)) + 64;
    }
    for (const n of all) n.y = top.get(n.gen)!;
    for (const g0 of gens) {
      const row = all.filter((n) => n.gen === g0).sort((a, b) => a.x - b.x);
      for (let i = 1; i < row.length; i++) row[i].x = Math.max(row[i].x, row[i - 1].x + W + 16);
    }
  }
  // a couple (two on the same row with a child in common by family lines) side by side: the wife next to her husband
  {
    const kids = new Map<number, Set<number>>();
    const wed = new Set<string>();
    for (const r of edges)
      if (r.kind === "family" && isSpouse(r.note)) wed.add(`${r.from}-${r.to}`).add(`${r.to}-${r.from}`);
      else if (r.kind === "family") kids.set(r.from, new Set([...(kids.get(r.from) ?? []), r.to]));
    const byRow = new Map<number, typeof nodes>();
    for (const n of nodes) byRow.set(Math.round(n.y), [...(byRow.get(Math.round(n.y)) ?? []), n]);
    for (const row of byRow.values()) {
      const sorted = [...row].sort((a, b) => a.x - b.x);
      const mates = (a: number, b: number) => wed.has(`${a}-${b}`) || [...(kids.get(a) ?? [])].some((k) => kids.get(b)?.has(k));
      if (!sorted.some((a, i) => sorted.some((b, j) => j > i && mates(a.id, b.id)))) continue;
      const placed: typeof nodes = [];
      const isMate = new Set<number>();
      for (const n of sorted) {
        if (placed.includes(n)) continue;
        placed.push(n);
        for (const m of sorted) if (!placed.includes(m) && mates(n.id, m.id)) (placed.push(m), isMate.add(m.id));
      }
      const slots = sorted.map((n) => n.x);
      placed.forEach((n, i) => {
        const prev = placed[i - 1];
        n.x = !prev ? slots[0] : isMate.has(n.id) ? prev.x + W + 28 : Math.max(slots[i], prev.x + W + 16);
      });
    }
  }
  const minX = Math.min(...nodes.map((n) => n.x), ...lists.map((l) => l.x));
  const minY = Math.min(...nodes.map((n) => n.y), ...lists.map((l) => l.y));
  for (const n of [...nodes, ...lists]) {
    n.x -= minX - 70; // room on the left for the generation labels
    n.y -= minY - 10;
  }
  const at = new Map<number, { x: number; y: number; h: number }>(nodes.map((n) => [n.id, { x: n.x, y: n.y, h: H }]));
  const path = (a: { x: number; y: number; h: number }, b: { x: number; y: number; h: number }) => {
    const x1 = a.x + W / 2;
    const x2 = b.x + W / 2;
    if (b.y > a.y + a.h + 4) {
      const y1 = a.y + a.h;
      const bend = Math.max(24, (b.y - y1) / 2);
      return { d: `M${x1},${y1} C${x1},${y1 + bend} ${x2},${b.y - bend} ${x2},${b.y}`, mx: (x1 + x2) / 2, my: (y1 + b.y) / 2 };
    }
    // a guru on the same row or lower: an arc on the side
    const y1 = a.y + a.h / 2;
    const y2 = b.y + Math.min(b.h, H) / 2;
    const side = Math.max(a.x, b.x) + W + 40;
    return { d: `M${a.x + W},${y1} C${side},${y1} ${side},${y2} ${b.x + W},${y2}`, mx: side - 10, my: (y1 + y2) / 2 };
  };
  // husband and wife: a double line «═» between the two boxes, side by side
  const wedPath = (a: { x: number; y: number; h: number }, b: { x: number; y: number; h: number }) => {
    const [l, r] = a.x <= b.x ? [a, b] : [b, a];
    if (Math.abs(l.y - r.y) > 4) return path(a, b);
    const y = l.y + H / 2;
    const [x1, x2] = [l.x + W, r.x];
    return { d: `M${x1},${y - 2} L${x2},${y - 2} M${x1},${y + 2} L${x2},${y + 2}`, mx: (x1 + x2) / 2, my: y };
  };
  const lines = [
    ...edges
      .filter((r) => !listOf.has(r.to))
      .map((r) => ({
        key: `${r.from}-${r.to}`,
        rel: r,
        ...(r.kind === "family" && isSpouse(r.note) ? wedPath(at.get(r.from)!, at.get(r.to)!) : path(at.get(r.from)!, at.get(r.to)!)),
        n: noteOf.get(`${r.from}-${r.to}`),
      })),
    // one line to each list box, of the kind most of its people have
    ...lists.map((box) => {
      const gu = box.guru;
      const rels = box.items.map((id) => relOf.get(id)!);
      const kinds = new Map<RelKind, number>();
      for (const r of rels) kinds.set(r.kind, (kinds.get(r.kind) ?? 0) + 1);
      const kind = [...kinds.entries()].sort((a, b) => b[1] - a[1])[0][0];
      const rel: Rel = { from: gu, to: rels[0].to, kind, note: "", disputed: false };
      return { key: box.key, rel, ...path(at.get(gu)!, box), n: undefined as number | undefined };
    }),
  ];
  // the generation labels, on the left of each row
  const rows = new Map<number, number>();
  for (const n of [...nodes, ...lists]) rows.set(n.gen, Math.min(rows.get(n.gen) ?? Infinity, n.y));
  const width = Math.max(...nodes.map((n) => n.x + W), ...lists.map((l) => l.x + W)) + 60;
  const height = Math.max(...nodes.map((n) => n.y + H), ...lists.map((l) => l.y + l.h)) + 20;
  // how far the data goes (for the hint: «there are more generations above / below»)
  const moreUp = !pp && [...gen.entries()].some(([id, gg]) => gg === -up && (gurusOf.get(id) ?? []).some((r) => !gen.has(r.from)));
  const moreDown = !pp && [...gen.entries()].some(([id, gg]) => gg === down && (discOf.get(id) ?? []).some((r) => !gen.has(r.to)));
  return { nodes, lists, noteOf, lines, notes, rows: [...rows.entries()].sort((a, b) => a[0] - b[0]), width, height, cut, relOf, moreUp, moreDown, count: gen.size };
}
