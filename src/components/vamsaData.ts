// The genealogies of the Purāṇas (src/data/vamsa.json), without the window: the 43 trees of the book, which one hangs
// from which, the dynasties they belong to and the whole line of a name up to the origin (24-12-2026).
import raw from "../data/vamsa.json";

/** The key of a name for vamsa-sb.json and vamsa-records.json: «<chart>|<names from the root, «=» before a wife or husband>». */
export const keyOf = (chart: string, v: VNode) => {
  const names: string[] = [];
  for (let p: VNode | undefined = v; p; p = p.parent) names.unshift((p.spouse ? "=" : "") + p.name);
  return chart + "|" + names.join(">");
};

// ---- the data, made even: a marriage is a node («═ spouse») between a person and the children of that marriage
export interface VNode {
  key: string;
  name: string;
  note?: string;
  /** the chart this name goes on in (a «code» of the book: K, A6, E…) */
  ref?: string;
  spouse?: boolean;
  /** the wives of Kaśyapa, which the book prints as if they were his children */
  wife?: boolean;
  children: VNode[];
  parent?: VNode;
}
export interface Chart {
  key: string;
  title: string;
  page: string;
  root: VNode;
  count: number;
}

type RawNode = { name?: string; spouse?: string; note?: string; ref?: string; code?: string; children?: RawNode[]; daughters?: RawNode[]; marriages?: RawNode[] };
type RawChart = { id?: string; code?: string; name: string; page?: number; pages?: number[]; root?: RawNode; charts?: RawChart[]; [k: string]: unknown };

const cleanCode = (c?: string) => (c ? c.replace(/-/g, "") : undefined);

// names that go on in another tree although the book gives no arrow for them: the same person is the root there.
// The Sun and Kaśyapa as the Śrīmad-Bhāgavatam gives them (9.1.10: Brahmā – Marīci – Kaśyapa – by Aditi, Vivasvān)
const GOES_ON: [chart: string, name: string, to: string][] = [
  ["Q", "Kaśyapa", "W"],
  ["W", "8. Vivasvān", "P"],
  ["K", "Druhyu", "A5-2"],
  ["K", "Anudruhyu", "A5-3"],
  // the book sends these two to the first tree of its group, and each one has its own
  ["W", "Danū", "A"],
  ["W", "Kālikā", "B"],
];
// a tree that hangs from two places: the one its line goes up by
const COMES_FROM: Record<string, string> = { W: "Q", P: "W", A2: "V" };

export function build(): { charts: Chart[]; byRef: Map<string, string> } {
  const charts: Chart[] = [];
  const byRef = new Map<string, string>(); // a code of the book → the chart that draws it
  let n = 0;
  const node = (r: RawNode, parent: VNode | undefined, spouse = false): VNode => {
    const v: VNode = { key: `n${n++}`, name: (spouse ? r.spouse : r.name) ?? "?", note: r.note, ref: cleanCode(r.ref), spouse, children: [], parent };
    for (const c of [...(r.children ?? []), ...(r.daughters ?? [])]) v.children.push(node(c, v));
    for (const m of r.marriages ?? []) v.children.push(node(m, v, true));
    return v;
  };
  const count = (v: VNode): number => (v.spouse ? 0 : 1) + v.children.reduce((s, c) => s + count(c), 0);
  const page = (c: RawChart, up?: RawChart) => String(c.page ?? (c.pages ?? up?.pages ?? []).join("–") ?? "");
  const add = (c: RawChart, root: RawNode, key: string, title: string, up?: RawChart) => {
    const r = node(root, undefined);
    charts.push({ key, title, page: page(c, up), root: r, count: count(r) });
    const code = cleanCode(c.code);
    if (code && !byRef.has(code)) byRef.set(code, key);
    if (c.id && !byRef.has(c.id)) byRef.set(c.id, key);
  };
  for (const c of (raw as { charts: RawChart[] }).charts) {
    if (c.root) add(c, c.root, c.id ?? c.name, c.name);
    (c.charts ?? []).forEach((s, i) => {
      if (!s.root) return;
      const key = cleanCode(s.code) ?? `${c.id}-${i + 1}`;
      add(s, s.root, key, s.code || !c.code ? s.name : `(${c.code}) ${s.name}`, c);
      // a group («X», «A5») points to its first chart
      if (i === 0 && c.id && !byRef.has(c.id)) byRef.set(c.id, key);
    });
    // a second line printed beside the first (Kukūra, p. 915)
    for (const [k, v] of Object.entries(c))
      if (k.startsWith("parallel_line") && v && typeof v === "object") add(c, v as RawNode, `${c.id}-${k}`, `${c.name} — ${(v as RawNode).name} (${k.replace(/\D+/g, " p. ").trim()})`);
  }
  const inside = (v: VNode): VNode[] => [v, ...v.children.flatMap(inside)];
  for (const [from, name, to] of GOES_ON) {
    const v = inside(charts.find((c) => c.key === from)!.root).find((x) => x.name === name);
    if (v) v.ref = to;
    byRef.set(to, to);
  }
  for (const v of charts.find((c) => c.key === "W")?.root.children ?? []) v.wife = true;
  return { charts, byRef };
}

/** «═ Aditi»: a wife or husband. */
export const shown = (v: VNode) => (v.spouse || v.wife ? `═ ${v.name}` : v.name);
/** A name without its number, notes and accents of the edition: «8. Vivasvān» and «Vivasvān» are the same. */
const plain = (v: VNode) => v.name.replace(/^\d+\.\s*/, "").replace(/\s*[([].*$/, "").trim();
/** «Dvādaśādityas (12 sons of Aditi)»: the name of a group, not of someone. */
const isGroup = (v: VNode) => /^(Dvādaśādityas|Aṣṭavasus|Ekādaśa Rudras)/.test(v.name);

/** The trees each one hangs from: the names elsewhere whose arrow leads there, first the one its line goes up by. */
export function hangsFrom({ charts, byRef }: ReturnType<typeof build>) {
  const m = new Map<string, { chart: Chart; v: VNode }[]>();
  const walk = (v: VNode, c: Chart) => {
    const to = v.ref ? byRef.get(v.ref) : undefined;
    if (to && to !== c.key) m.set(to, [...(m.get(to) ?? []), { chart: c, v }]);
    v.children.forEach((x) => walk(x, c));
  };
  charts.forEach((c) => walk(c.root, c));
  for (const [key, list] of m) list.sort((a, b) => Number(b.chart.key === COMES_FROM[key]) - Number(a.chart.key === COMES_FROM[key]));
  return m;
}

/** The line of a name inside its tree, from the root down to it. */
export const lineIn = (v: VNode) => {
  const out: VNode[] = [];
  for (let p: VNode | undefined = v; p; p = p.parent) out.unshift(p);
  return out;
};
export interface Step {
  v: VNode;
  chart: Chart;
}
/** The whole line of a name, from Mahāviṣṇu and Brahmā, going from tree to tree. */
export function wholeLine(v: VNode, chart: Chart, from: ReturnType<typeof hangsFrom>, seen: string[] = []): Step[] {
  const own = lineIn(v).map((x) => ({ v: x, chart }));
  const up = from.get(chart.key)?.find((x) => !seen.includes(x.chart.key) && x.chart.key !== chart.key);
  if (!up) return own.filter((s) => !isGroup(s.v));
  const above = wholeLine(up.v, up.chart, from, [...seen, chart.key]);
  // the root here is already the end of the line above («Purūravas»), or the one before his wife («Kaśyapa › ═ Diti»)
  const at = above.findIndex((s, i) => i >= above.length - 2 && plain(s.v) === plain(own[0].v));
  return [...(at < 0 ? above : above.slice(0, at)), ...own].filter((s) => !isGroup(s.v));
}
/** How many generations below Brahmā (husbands and wives are not another one). */
export const generation = (line: Step[]) => {
  const b = line.findIndex((s) => s.v.name === "Brahmā");
  return b < 0 ? null : line.slice(b + 1).filter((s) => !s.v.spouse && !s.v.wife).length;
};

/** The first page of «Vaṁśa»: the trees by dynasties, each one with the names people look for (they are in the tree). */
export type Dynasty = "sun" | "moon" | "yadu" | "puru" | "manu" | "kasyapa" | "prajapati";
export const DYNASTIES: { id: Dynasty; charts: [key: string, ...names: string[]][] }[] = [
  {
    id: "sun",
    charts: [
      ["P", "Manu", "Sudyumna", "Nṛga"],
      ["E", "Ikṣvāku", "Māndhātā", "Hariścandra"],
      ["F", "Bhagīratha", "Daśaratha", "Rāma"],
      ["B3", "Nābhāga", "Ambarīṣa"],
      ["B1", "Marutta", "Tṛṇabindu"],
      ["B2", "Nariṣyanta", "Agniveśa"],
    ],
  },
  {
    id: "moon",
    charts: [
      ["K", "Candra", "Budha", "Yayāti"],
      ["A6", "Purūravas", "Nahuṣa", "Dhanvantari"],
      ["A8", "Gādhi", "Viśvāmitra", "Śunaśśepha"],
      ["A5-1", "Turvasu", "Marutta"],
      ["A5-2", "Druhyu", "Gāndhāri"],
      ["A5-3", "Uśīnara", "Śibi", "Karṇa"],
      ["L", "Atiratha", "Karṇa"],
    ],
  },
  {
    id: "yadu",
    charts: [
      ["H", "Yadu", "Vasudeva", "Kṛṣṇa"],
      ["A7", "Śaśabindu", "Sātvata", "Vidarbha"],
    ],
  },
  {
    id: "puru",
    charts: [
      ["A3", "Pūru", "Duṣyanta", "Bharata (Vitatha)"],
      ["A4", "Kuru", "Jarāsandha", "Drupada"],
      ["B4", "Bhīṣma", "Arjuna", "Parīkṣit"],
    ],
  },
  {
    id: "manu",
    charts: [
      ["V", "Dhruva", "Vena", "Pṛthu"],
      ["G", "Nābhi", "Ṛṣabha", "Bharata"],
      ["A2", "Yajña", "Dakṣiṇā"],
    ],
  },
  {
    id: "kasyapa",
    charts: [
      ["W", "Aditi", "Diti", "Viṣṇu"],
      ["X", "Hiraṇyākṣa", "Hiraṇyakaśipu", "Rāhu"],
      ["Z", "Prahlāda", "Mahābali", "Bāṇa"],
      ["Y", "Saṁhrāda", "Bāṣkala"],
      ["A", "Danū", "Maya", "Mandodarī"],
      ["B", "Kālikā", "Naraka"],
      ["C", "Garuḍa", "Jaṭāyu", "Sampāti"],
      ["D", "Airāvata", "Surabhi", "Kadrū"],
    ],
  },
  {
    id: "prajapati",
    charts: [
      ["ROOT", "Mahāviṣṇu", "Brahmā"],
      ["Q", "Marīci", "Kaśyapa"],
      ["ANGIRAS", "Bṛhaspati", "Agni"],
      ["PULASTYA", "Rāvaṇa", "Vibhīṣaṇa", "Vaiśravaṇa (Kubera)"],
      ["PULAHA", "Pulaha", "Kardama"],
      ["KRATU", "Arundhatī", "Bālakhilyas"],
      ["R", "Mārkaṇḍeya", "Cyavana", "Paraśurāma"],
      ["S", "Parāśara", "Vyāsa"],
      ["O", "Dakṣa", "Aditi", "Diti"],
      ["M", "Devahūti", "Kapila"],
      ["N", "Sthāṇu", "Kapālī"],
      ["U", "Viśvakarmā", "Tvaṣṭā", "Viśvarūpa"],
      ["T", "Adharma", "Mṛtyu"],
      ["A1", "Sukeśa", "Mālyavān", "Sumālī"],
    ],
  },
];
/** The first name so called in a tree. */
export function named(chart: Chart, name: string): VNode | undefined {
  const walk = (v: VNode): VNode | undefined => {
    if (plain(v) === name || v.name === name) return v;
    for (const c of v.children) {
      const x = walk(c);
      if (x) return x;
    }
  };
  return walk(chart.root);
}
/** «(E) Ikṣvāku (Solar Dynasty)» → «Ikṣvāku (Solar Dynasty)»: the letter is only the book's own reference. */
export const titleOf = (c: Chart) => c.title.replace(/^\([^)]*\)\s*/, "");

export interface Genealogies {
  charts: Chart[];
  byKey: Map<string, Chart>;
  /** the tree a name goes on in */
  next: (v: VNode) => Chart | undefined;
  from: ReturnType<typeof hangsFrom>;
  /** every name once: the end of a tree that is the root of the next one is only there */
  names: Step[];
}
let made: Genealogies | null = null;
/** The trees, made once. */
export function genealogies(): Genealogies {
  if (made) return made;
  const data = build();
  const byKey = new Map(data.charts.map((c) => [c.key, c]));
  const next = (v: VNode) => (v.ref ? byKey.get(data.byRef.get(v.ref) ?? "") : undefined);
  const names: Step[] = [];
  const walk = (v: VNode, chart: Chart) => {
    const to = next(v);
    if (!to || plain(to.root) !== plain(v)) names.push({ v, chart });
    v.children.forEach((x) => walk(x, chart));
  };
  data.charts.forEach((c) => walk(c.root, c));
  return (made = { charts: data.charts, byKey, next, from: hangsFrom(data), names });
}
/** The same person where one tree goes on in another: the last name of the first and the root of the second. */
export function twins({ v, chart }: Step, { next, from }: Genealogies): Step[] {
  const to = next(v);
  const there = to ? [{ v: to.root, chart: to }] : [];
  const before = v.parent ? [] : (from.get(chart.key) ?? []);
  return [{ v, chart }, ...[...there, ...before].filter((s) => plain(s.v) === plain(v))];
}
/** A line in rows, one per generation: the person, and the wife or husband the line goes on by. `gen`: from Brahmā. */
export interface LineRow {
  who: Step;
  by: Step[];
  gen: number;
}
export function lineRows(line: Step[]): LineRow[] {
  const rows: LineRow[] = [];
  const brahma = line.findIndex((s) => s.v.name === "Brahmā");
  line.forEach((s, i) => {
    if ((s.v.spouse || s.v.wife) && rows.length) rows[rows.length - 1].by.push(s);
    else rows.push({ who: s, by: [], gen: i > brahma && brahma >= 0 ? (rows[rows.length - 1]?.gen ?? 0) + 1 : 0 });
  });
  return rows;
}

