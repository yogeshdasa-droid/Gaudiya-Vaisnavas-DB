// Boxes in rows inside a given width, and lines that go round them. Used by «Linaje» and by the drawings of «Vaṁśa»
// (24-12-2026: 73 people used to make a drawing seven screens wide, with lines passing behind other boxes as if they
// belonged to them). Without the window (no React), so that it can be tested (rowLayout.test.ts).
//
// A generation is a band; when it does not fit in the width it goes on in another row below. A line leaves a box by
// the bottom and enters another by the top: between rows it runs along a channel, and it crosses a row only through a
// gap between two boxes. The lines of the same net (the same guru and the same kind) share their way, like a branch.

export interface RowBox {
  key: string;
  gen: number;
  w: number;
  h: number;
  /** boxes of a band with a lower rank go first, and in rows of their own when the band does not fit in one
   *  (0: lists; 1: nobody below; 2: with others below) */
  rank?: number;
  /** place among its equals */
  order?: number;
  /** boxes of a band with the same group stay side by side (husband and wife) */
  group?: string;
  /** made as tall as the tallest one of its row */
  stretch?: boolean;
  /** lines of writing over the box, besides those of its lines (the name of its frame) */
  head?: number;
}
export interface RowEdge {
  key: string;
  from: string;
  to: string;
  /** the lines of a net share their way */
  net: string;
  /** it has a number or a word to write where it enters its box */
  label?: boolean;
  /** husband and wife, side by side: the line of their child leaves from between the two (the other one's box) */
  couple?: string;
}
export interface Placed {
  x: number;
  y: number;
  w: number;
  h: number;
  row: number;
}
export interface RowLine {
  d: string;
  pts: [number, number][];
  /** where its number or word goes */
  lx: number;
  ly: number;
}

export const SIDE = 16; // room on both sides for the lines that go round a full row
const LANE = 7; // between two lines side by side
const FULL = 3; // from this many nets in a gap on, another gap is looked for
const LABEL = 16; // height of a number or word over a box
const CLEAR = 4; // a line never goes nearer than this to a box

const by = <A,>(f: (a: A) => number) => (a: A, b: A) => f(a) - f(b);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Places on a line for boxes of width `w`, in their order, as near as possible to where each one wants its middle
 *  (neighbours that push each other settle around the middle of what they want). Gives the left side of each. */
export function settle(items: { w: number; want: number; /** how much it counts against its neighbours */ pull?: number }[], gap: number, maxW: number): number[] {
  const off: number[] = [];
  items.forEach((it, i) => off.push(i ? off[i - 1] + items[i - 1].w / 2 + gap + it.w / 2 : 0));
  const blocks: { sum: number; pull: number; n: number }[] = [];
  items.forEach((it, i) => {
    const pull = it.pull ?? 1;
    let b = { sum: (it.want - off[i]) * pull, pull, n: 1 };
    while (blocks.length && blocks[blocks.length - 1].sum / blocks[blocks.length - 1].pull >= b.sum / b.pull) {
      const a = blocks.pop()!;
      b = { sum: a.sum + b.sum, pull: a.pull + b.pull, n: a.n + b.n };
    }
    blocks.push(b);
  });
  const lo = items.length ? items[0].w / 2 : 0;
  const hi = items.length ? Math.max(lo, maxW - items[items.length - 1].w / 2 - off[items.length - 1]) : 0;
  const base = blocks.flatMap((b) => Array<number>(b.n).fill(clamp(b.sum / b.pull, lo, hi)));
  return items.map((it, i) => base[i] + off[i] - it.w / 2);
}

/** In a row that is not full: those whose line goes on (rank 2) in the middle of those that wanted the same place. */
function inMiddle<U extends { rank: number; want: number; order: number }>(units: U[]): U[] {
  const out: U[] = [];
  const all = [...units].sort((a, b) => Math.round(a.want) - Math.round(b.want) || a.order - b.order);
  for (let i = 0; i < all.length; ) {
    let j = i;
    while (j < all.length && Math.round(all[j].want) === Math.round(all[i].want)) j++;
    const same = all.slice(i, j);
    const [on, off] = [same.filter((u) => u.rank === 2), same.filter((u) => u.rank !== 2).sort((a, b) => a.rank - b.rank)];
    const half = Math.ceil(off.length / 2);
    out.push(...off.slice(0, half), ...on, ...off.slice(half));
    i = j;
  }
  return out;
}

/** A line through its points, with round corners. */
function rounded(pts: [number, number][]): string {
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const [x, y] = pts[i];
    const next = pts[i + 1];
    if (!next) {
      d += ` L${x.toFixed(1)},${y.toFixed(1)}`;
      break;
    }
    const [px, py] = pts[i - 1];
    const l1 = Math.hypot(x - px, y - py);
    const l2 = Math.hypot(next[0] - x, next[1] - y);
    const r = Math.min(7, l1 / 2, l2 / 2);
    if (r < 0.5) {
      d += ` L${x.toFixed(1)},${y.toFixed(1)}`;
      continue;
    }
    d += ` L${(x - ((x - px) / l1) * r).toFixed(1)},${(y - ((y - py) / l1) * r).toFixed(1)} Q${x.toFixed(1)},${y.toFixed(1)} ${(x + ((next[0] - x) / l2) * r).toFixed(1)},${(y + ((next[1] - y) / l2) * r).toFixed(1)}`;
  }
  return d;
}

export interface RowOptions {
  /** the width the boxes have to fit in */
  maxW: number;
  gap?: number;
  /** the band laid out first: the one of the person in the middle */
  start?: number;
}

/** A path moved to the right: all its numbers come in pairs «x,y». */
export const moved = (d: string, dx: number) => d.replace(/(-?[\d.]+),(-?[\d.]+)/g, (_, x: string, y: string) => `${(Number(x) + dx).toFixed(1)},${y}`);

export function rowLayout(boxes: RowBox[], edges: RowEdge[], { maxW, gap = 20, start }: RowOptions) {
  const box = new Map(boxes.map((b) => [b.key, b]));
  const mid = new Map<string, number>(); // the middle of each box placed
  const nearOf = new Map<string, string[]>();
  for (const e of edges) {
    nearOf.set(e.from, [...(nearOf.get(e.from) ?? []), e.to]);
    nearOf.set(e.to, [...(nearOf.get(e.to) ?? []), e.from]);
  }

  // ---- 1. each band in its rows
  const gens = [...new Set(boxes.map((b) => b.gen))].sort((a, b) => a - b);
  const first = start !== undefined && gens.includes(start) ? start : gens[0];
  const left = new Map<string, number>();
  const rowsOf = new Map<number, RowBox[][]>();
  // a line that has gone far to one side comes back little by little: otherwise half the window stays empty
  const toMiddle = (u: { rank: number; want: number }) => (u.rank === 2 && Math.abs(u.want - maxW / 2) > maxW / 5 ? u.want + (maxW / 2 - u.want) * 0.4 : u.want);
  const place = (gen: number) => {
    const mine = boxes.filter((b) => b.gen === gen);
    const want = new Map<string, number>();
    for (const b of mine) {
      const xs = (nearOf.get(b.key) ?? []).filter((k) => box.get(k)!.gen !== gen && mid.has(k)).map((k) => mid.get(k)!);
      if (xs.length) want.set(b.key, xs.reduce((s, x) => s + x, 0) / xs.length);
    }
    // together: those of a group count as one
    const units: { of: RowBox[]; w: number; want: number; rank: number; order: number }[] = [];
    const seen = new Set<string>();
    for (const b of mine) {
      if (seen.has(b.key)) continue;
      const of = b.group ? mine.filter((o) => o.group === b.group) : [b];
      for (const o of of) seen.add(o.key);
      const ws = of.filter((o) => want.has(o.key)).map((o) => want.get(o.key)!);
      units.push({
        of,
        w: of.reduce((s, o) => s + o.w + gap, -gap),
        want: ws.length ? ws.reduce((s, x) => s + x, 0) / ws.length : maxW / 2,
        rank: Math.max(...of.map((o) => o.rank ?? 0)),
        order: Math.min(...of.map((o) => o.order ?? 0)),
      });
    }
    units.sort((a, b) => a.rank - b.rank || Math.round(a.want) - Math.round(b.want) || a.order - b.order);
    const rows: (typeof units)[] = [];
    if (units.reduce((s, u) => s + u.w + gap, -gap) <= maxW) rows.push(inMiddle(units));
    else
      for (const rank of [...new Set(units.map((u) => u.rank))]) {
        const us = units.filter((u) => u.rank === rank);
        // the same number in each row, not a full row and one alone below
        const cols = Math.max(1, Math.floor((maxW + gap) / (Math.max(...us.map((u) => u.w)) + gap)));
        const per = Math.ceil(us.length / Math.ceil(us.length / cols));
        for (let i = 0; i < us.length; i += per) rows.push(us.slice(i, i + per));
      }
    rowsOf.set(
      gen,
      rows.map((r) => {
        // those whose line goes on stay right under theirs, and the rest make room: a line of gurus goes down straight
        const xs = settle(r.map((u) => ({ ...u, want: toMiddle(u), pull: u.rank === 2 ? 1000 : 1 })), gap, maxW);
        return r.flatMap((u, i) => {
          let x = xs[i];
          for (const b of u.of) {
            left.set(b.key, x);
            mid.set(b.key, x + b.w / 2);
            x += b.w + gap;
          }
          return u.of;
        });
      }),
    );
  };
  place(first);
  for (const g of gens.filter((g) => g > first)) place(g);
  for (const g of gens.filter((g) => g < first).reverse()) place(g);

  const rows: { gen: number; of: RowBox[]; h: number; gaps: { lo: number; hi: number }[] }[] = [];
  const rowOf = new Map<string, number>();
  for (const g of gens)
    for (const of of rowsOf.get(g)!) {
      const gaps: { lo: number; hi: number }[] = [];
      let lo = -SIDE;
      for (const b of [...of].sort(by((o) => left.get(o.key)!))) {
        const x = left.get(b.key)!;
        if (x - CLEAR >= lo) gaps.push({ lo, hi: x - CLEAR });
        lo = x + b.w + CLEAR;
      }
      gaps.push({ lo, hi: Math.max(lo, maxW + SIDE) });
      for (const b of of) rowOf.set(b.key, rows.length);
      rows.push({ gen: g, of, h: Math.max(...of.map((b) => b.h)), gaps });
    }

  // ---- 2. where the lines leave and enter their boxes: several, side by side
  const nets = new Map<string, RowEdge[]>();
  for (const e of edges) nets.set(e.net, [...(nets.get(e.net) ?? []), e]);
  const avg = (es: RowEdge[]) => es.reduce((s, e) => s + mid.get(e.to)!, 0) / es.length;
  const exit = new Map<string, number>(); // net → x
  const netsOf = new Map<string, string[]>();
  for (const [net, es] of nets)
    if (es[0].couple) exit.set(net, (mid.get(es[0].from)! + mid.get(es[0].couple)!) / 2);
    else netsOf.set(es[0].from, [...(netsOf.get(es[0].from) ?? []), net]);
  for (const [from, ns] of netsOf) {
    ns.sort(by((n) => avg(nets.get(n)!)));
    ns.forEach((n, i) => exit.set(n, mid.get(from)! + (i - (ns.length - 1) / 2) * 9));
  }
  const enter = new Map<string, number>(); // edge → x
  const into = new Map<string, RowEdge[]>();
  for (const e of edges) into.set(e.to, [...(into.get(e.to) ?? []), e]);
  const labelAt = new Map<string, number>(); // edge → its place over the box
  const labels = rows.map((r) => Math.max(0, ...r.of.map((b) => b.head ?? 0)));
  for (const [to, es] of into) {
    const step = Math.min(14, (box.get(to)!.w - 30) / Math.max(1, es.length));
    es.sort(by((e) => mid.get(e.from)!)).forEach((e, i) => enter.set(e.key, mid.get(to)! + (i - (es.length - 1) / 2) * step));
    let n = box.get(to)!.head ?? 0;
    for (const e of es) if (e.label) labelAt.set(e.key, n++);
    labels[rowOf.get(to)!] = Math.max(labels[rowOf.get(to)!], n);
  }

  // ---- 3. the gaps through which each net crosses the rows on its way
  interface Run {
    net: string;
    rows: number[];
    x: number;
    lo: number;
    hi: number;
  }
  const runs: Run[] = [];
  const runAt = new Map<string, Run>(); // net + «d»/«u» + row
  const load = new Map<{ lo: number; hi: number }, number>(); // how many nets go through each gap
  for (const [net, es] of nets) {
    const i = rowOf.get(es[0].from)!;
    for (const dir of ["d", "u"] as const) {
      const mine = es.filter((e) => (rowOf.get(e.to)! > i ? "d" : "u") === dir);
      if (!mine.length) continue;
      const cross: number[] = [];
      if (dir === "d") for (let r = i + 1; r < Math.max(...mine.map((e) => rowOf.get(e.to)!)); r++) cross.push(r);
      else for (let r = i; r >= Math.min(...mine.map((e) => rowOf.get(e.to)!)); r--) cross.push(r);
      let prev = exit.get(net)!;
      let run: Run | null = null;
      cross.forEach((r, k) => {
        const ahead = mine.filter((e) => (dir === "d" ? rowOf.get(e.to)! > r : rowOf.get(e.to)! <= r));
        const goal = ahead.reduce((s, e) => s + enter.get(e.key)!, 0) / ahead.length;
        const free = (x: number, q: number) => rows[q].gaps.find((g) => x >= g.lo - 0.01 && x <= g.hi + 0.01);
        if (run && free(run.x, r)) {
          const g = free(run.x, r)!;
          // straight on, unless the way to its people is shorter by another gap
          run.rows.push(r);
          run.lo = Math.max(run.lo, g.lo);
          run.hi = Math.min(run.hi, g.hi);
        } else {
          const tries = rows[r].gaps.flatMap((g) => [clamp(prev, g.lo, g.hi), clamp(goal, g.lo, g.hi), (g.lo + g.hi) / 2]);
          const cost = (x: number) =>
            Math.abs(x - prev) + Math.abs(x - goal) * 0.9 + cross.slice(k + 1, k + 9).reduce((s, q) => s + (free(x, q) ? 0 : 40), 0) + (x < 0 || x > maxW ? 30 : 0) + Math.max(0, (load.get(free(x, r)!) ?? 0) - FULL) * 60;
          const x = tries.reduce((a, b) => (cost(b) < cost(a) - 0.01 ? b : a));
          const g = free(x, r)!;
          run = { net, rows: [r], x, lo: g.lo, hi: g.hi };
          runs.push(run);
        }
        const through = free(run.x, r)!;
        load.set(through, (load.get(through) ?? 0) + 1);
        runAt.set(`${net}|${dir}${r}`, run);
        prev = run.x;
      });
    }
  }
  // two nets through the same gap: side by side
  const taken = new Map<number, number[]>(); // row → the x's already used
  // and out of line with what leaves and enters the rows next to it, so that no line goes on where another one ends
  const near = rows.map((): { net: string; x: number }[] => []);
  for (const [net, es] of nets) {
    const r = rowOf.get(es[0].from)!;
    near[r + 1]?.push({ net, x: exit.get(net)! });
    if (es[0].couple) taken.set(r, [...(taken.get(r) ?? []), exit.get(net)!]);
  }
  for (const e of edges) near[rowOf.get(e.to)! - 1]?.push({ net: e.net, x: enter.get(e.key)! });
  for (const run of [...runs].sort((a, b) => b.rows.length - a.rows.length || a.x - b.x)) {
    const used = run.rows.flatMap((r) => taken.get(r) ?? []);
    const ends = run.rows.flatMap((r) => near[r].filter((p) => p.net !== run.net).map((p) => p.x));
    let best = NaN;
    search: for (const d of [LANE, 5, 3.5, 2.5]) {
      for (let k = 0; k * d <= run.hi - run.lo + d; k++)
        for (const x of [run.x + k * d, run.x - k * d])
          if (x >= run.lo && x <= run.hi && used.every((u) => Math.abs(u - x) >= d - 0.01) && ends.every((u) => Math.abs(u - x) >= Math.min(d, 3.5))) {
            best = x;
            break search;
          }
    }
    // no room left: as far as can be from the rest
    if (Number.isNaN(best)) {
      best = run.x;
      let most = -1;
      for (let x = run.lo; x <= run.hi; x += 0.75) {
        const d = Math.min(...used.map((u) => Math.abs(u - x)), ...ends.map((u) => Math.abs(u - x)));
        if (d > most) [most, best] = [d, x];
      }
    }
    run.x = best;
    for (const r of run.rows) taken.set(r, [...(taken.get(r) ?? []), best]);
    for (const r of [run.rows[0], run.rows[run.rows.length - 1]].flatMap((r) => [r - 1, r + 1])) if (!run.rows.includes(r)) near[r]?.push({ net: run.net, x: best });
  }

  // ---- 4. the channels between the rows: a track for each net that goes sideways there
  /** the way of a line: the channels it goes along and where it leaves each one */
  const way = (e: RowEdge) => {
    const [i, j] = [rowOf.get(e.from)!, rowOf.get(e.to)!];
    const out: { c: number; from: number; to: number }[] = [];
    let x = exit.get(e.net)!;
    if (j > i)
      for (let c = i + 1; c <= j; c++) {
        const to = c === j ? enter.get(e.key)! : runAt.get(`${e.net}|d${c}`)!.x;
        out.push({ c, from: x, to });
        x = to;
      }
    else
      for (let c = i + 1; c >= j; c--) {
        const to = c === j ? enter.get(e.key)! : runAt.get(`${e.net}|u${c - 1}`)!.x;
        out.push({ c, from: x, to });
        x = to;
      }
    return out;
  };
  const ways = new Map(edges.map((e) => [e.key, way(e)]));
  const chan = Array.from({ length: rows.length + 1 }, () => new Map<string, { lo: number; hi: number; top: number[]; bottom: number[]; turn: boolean }>());
  for (const e of edges) {
    const [i, j] = [rowOf.get(e.from)!, rowOf.get(e.to)!];
    const w = ways.get(e.key)!;
    w.forEach(({ c, from, to }, k) => {
      const s = chan[c].get(e.net) ?? { lo: Infinity, hi: -Infinity, top: [], bottom: [], turn: false };
      s.lo = Math.min(s.lo, from, to);
      s.hi = Math.max(s.hi, from, to);
      // a line that goes up comes into a channel from below, except in the first one, where it leaves its box
      const comesFromTop = j > i || k === 0;
      const goesDown = j > i || k === w.length - 1;
      (comesFromTop ? s.top : s.bottom).push(from);
      (goesDown ? s.bottom : s.top).push(to);
      if (Math.abs(from - to) > 0.5) s.turn = true;
      chan[c].set(e.net, s);
    });
  }
  const track = chan.map((nets) => {
    const at = new Map<string, number>();
    const left = new Map([...nets].filter(([, s]) => s.turn));
    // the one that comes from above goes over the one that goes down at the same place: they never lie on one another
    const over = (a: string, b: string) => a !== b && nets.get(a)!.top.some((x) => nets.get(b)!.bottom.some((y) => Math.abs(x - y) < 3));
    for (let n = 0; left.size; n++) {
      const names = [...left.keys()].sort((a, b) => left.get(a)!.lo - left.get(b)!.lo);
      let ready = names.filter((b) => !names.some((a) => over(a, b)));
      if (!ready.length) ready = [names[0]];
      let end = -Infinity;
      for (const name of ready) {
        const s = left.get(name)!;
        if (s.lo < end + 8) continue;
        at.set(name, n);
        left.delete(name);
        end = s.hi;
      }
    }
    return { at, n: Math.max(0, ...[...at.values()].map((v) => v + 1)) };
  });

  // ---- 5. now the heights
  const top: number[] = []; // of each row
  const chTop: number[] = []; // of each channel
  let y = 0;
  rows.forEach((r, c) => {
    chTop.push(y);
    const n = track[c].n;
    const band = c > 0 && rows[c - 1].gen !== r.gen;
    if (c === 0) y += n ? 14 + n * LANE + 8 + labels[c] * LABEL : 6 + labels[c] * LABEL;
    else y += Math.max(band ? 40 : 24, (n ? 13 + (n - 1) * LANE + 13 : 24) + labels[c] * LABEL);
    top.push(y);
    const st = Math.max(0, ...r.of.filter((b) => b.stretch).map((b) => b.h));
    for (const b of r.of) if (b.stretch) b.h = st;
    y += r.h;
  });
  chTop.push(y);
  const last = track[rows.length].n;
  const height = y + (last ? 13 + last * LANE + 6 : 6);
  const trackY = (c: number, net: string) => chTop[c] + 13 + (track[c].at.get(net) ?? 0) * LANE;

  const at = new Map<string, Placed>();
  rows.forEach((r, i) => {
    for (const b of r.of) at.set(b.key, { x: left.get(b.key)!, y: top[i], w: b.w, h: b.h, row: i });
  });
  const lines = new Map<string, RowLine>();
  for (const e of edges) {
    const a = at.get(e.from)!;
    const b = at.get(e.to)!;
    const pts: [number, number][] = [[exit.get(e.net)!, a.y + (e.couple ? a.h / 2 : a.h)]];
    for (const { c, from, to } of ways.get(e.key)!) {
      const s = chan[c].get(e.net)!;
      if (!s.turn) continue;
      const ty = trackY(c, e.net);
      if (Math.abs(from - to) > 0.5) pts.push([from, ty], [to, ty]);
    }
    const x2 = enter.get(e.key)!;
    pts.push([x2, b.y]);
    lines.set(e.key, { d: rounded(pts), pts, lx: x2, ly: b.y - 10 - (labelAt.get(e.key) ?? 0) * LABEL });
  }
  // the lines round the outside may go beyond the boxes
  const xs = [...at.values()].flatMap((p) => [p.x, p.x + p.w]).concat([...lines.values()].flatMap((l) => l.pts.map((p) => p[0])));
  const bands = gens.map((gen) => {
    const mine = rows.map((r, i) => ({ r, i })).filter((x) => x.r.gen === gen);
    const from = top[mine[0].i];
    const z = mine[mine.length - 1];
    return { gen, y: from, h: top[z.i] + z.r.h - from };
  });
  return { at, lines, bands, minX: Math.min(0, ...xs), maxX: Math.max(...xs), height };
}
