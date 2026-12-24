// The drawing of one tree of «Vaṁśa», as wide as the window (24-12-2026: the first one was 4.202 px wide): brothers with
// no children together in a list, a straight line of father and son in a column, the rest in boxes. No window here.
import { inLines, ListName, listNames, Measure, PHOTO, roughly } from "./boxText";
import { moved, RowBox, RowEdge, rowLayout, SIDE } from "./rowLayout";
import { shown, VNode } from "./vamsaData";

export const VW = 200; // box width
const GAP = 26;
const EDGE = 12;
const LIST_MIN = 3;
const LIST_MAX = 20;

export interface VBox {
  key: string;
  sort: "one" | "list" | "chain";
  names: (ListName & { v: VNode })[];
  x: number;
  y: number;
  w: number;
  h: number;
}
export function drawVamsa(root: VNode, { width: room = 1000, measure = roughly, photo = () => false }: { width?: number; measure?: Measure; photo?: (v: VNode) => boolean }) {
  const maxW = Math.max(VW * 2 + GAP, room - EDGE * 2 - SIDE * 2);
  const cols = Math.floor((maxW + GAP) / (VW + GAP));
  const boxes: (VBox & { gen: number; up: VNode | null })[] = [];
  const boxOf = new Map<VNode, VBox>();
  let n = 0;
  const add = (sort: VBox["sort"], of: VNode[], gen: number, up: VNode | null) => {
    let names: VBox["names"];
    let h: number;
    if (sort === "one") {
      const [v] = of;
      const text = inLines(shown(v), VW - 18 - (photo(v) ? PHOTO + 6 : 0), 13, measure);
      h = Math.max(photo(v) ? PHOTO + 12 : 0, 11 + text.length * 16 + (v.ref ? 14 : 2));
      names = [{ id: n++, y: 0, h, text, sub: !!v.ref, v }];
    } else {
      const list = listNames(
        of.map((v) => ({ id: n++, name: shown(v), photo: photo(v), plus: false, sub: !!v.ref })),
        VW,
        measure,
      );
      h = list.h;
      names = list.names.map((x, i) => ({ ...x, v: of[i] }));
    }
    const box = { key: `${sort}${of[0].key}`, sort, names, gen, up, x: 0, y: 0, w: VW, h };
    boxes.push(box);
    for (const v of of) boxOf.set(v, box);
  };
  const lay = (v: VNode, gen: number, up: VNode | null) => {
    const chain = [v];
    while (chain[chain.length - 1].children.length === 1) chain.push(chain[chain.length - 1].children[0]);
    const of = chain.length >= LIST_MIN ? chain : [v];
    add(of.length > 1 ? "chain" : "one", of, gen, up);
    const last = of[of.length - 1];
    const alone = last.children.filter((c) => !c.children.length && !c.spouse);
    if (alone.length >= LIST_MIN) {
      const k = Math.max(alone.length <= 8 ? 1 : Math.min(cols, Math.ceil(alone.length / 6)), Math.ceil(alone.length / LIST_MAX));
      const per = Math.ceil(alone.length / k);
      for (let i = 0; i < alone.length; i += per) add("list", alone.slice(i, i + per), gen + 1, last);
    }
    for (const c of last.children) if (!boxOf.has(c)) lay(c, gen + 1, last);
  };
  lay(root, 0, null);
  const goesOn = (b: VBox) => b.sort !== "list" && b.names[b.names.length - 1].v.children.length > 0;
  const rowBoxes: RowBox[] = boxes.map((b, i) => ({ key: b.key, gen: b.gen, w: b.w, h: b.h, rank: b.sort === "list" ? 0 : goesOn(b) ? 2 : 1, order: i, stretch: b.sort === "one" }));
  const strokes = boxes.filter((b) => b.up).map((b) => ({ key: b.key, from: b.up!, to: b.names[0].v, spouse: !!b.names[0].v.spouse, box: b }));
  const edges: RowEdge[] = strokes.map((s) => ({ key: s.key, from: boxOf.get(s.from)!.key, to: s.key, net: `${s.from.key}${s.spouse ? "=" : ""}` }));
  const out = rowLayout(rowBoxes, edges, { maxW, gap: GAP });
  const dx = EDGE - out.minX;
  for (const b of boxes) {
    const r = out.at.get(b.key)!;
    [b.x, b.y, b.h] = [r.x + dx, r.y, r.h];
    if (b.sort === "one") b.names[0].h = r.h;
  }
  const lines = strokes.map((s) => {
    const { d, pts } = out.lines.get(s.key)!;
    return { key: s.key, from: s.from, spouse: s.spouse, names: s.box.names.map((x) => x.v), d: moved(d, dx), pts: pts.map(([x, y]) => [x + dx, y] as const) };
  });
  return { boxes: boxes as VBox[], lines, width: out.maxX + dx + EDGE, height: out.height + 20 };
}
