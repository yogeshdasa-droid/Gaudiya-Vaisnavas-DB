// «Vaṁśa» (16-11-2026, Whisper: «otra sección… más de tener el árbol o diagramas; luego, con el Śrīmad-Bhāgavatam,
// sacar quién es quién»): the genealogies of the Purāṇas from the appendix «Genealogy» of the Puranic Encyclopaedia
// (pp. 901–922, Whisper's puranic_genealogy.json in src/data). They are names, not records: a name shows its line and the
// records called the same, so later each one with a story can get its record. A first page by dynasties; each tree as a
// drawing or as a list that folds; and beside it the whole line of a name, from tree to tree up to Brahmā (24-12-2026).
import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown, LayoutGrid, Search, Trees, UserRound, X } from "lucide-react";
import { api, type PersonListItem } from "../api";
import type { Term } from "../fold";
import { Lang, T } from "../i18n";
import { BoxName, BoxPhoto, boxMeasure } from "./boxes";
import { LIST_PHOTO, PHOTO } from "./boxText";
import { HelpDot } from "./HelpDot";
import { foldName } from "./Sidebar";
import { useDrawing, ZoomBar } from "./useDrawing";
import { Chart, DYNASTIES, genealogies, keyOf, lineIn, lineRows, named, shown, Step, titleOf, twins, VNode, wholeLine } from "./vamsaData";
import { drawVamsa } from "./vamsaDraw";
// the verses of the Śrīmad-Bhāgavatam that name each one with a relative of the tree (scripts/datos/sb/match.mjs): only
// the references; the text is read from the cantos in «Libros», not kept in the code
import sbRefsRaw from "../data/vamsa-sb.json";
const sbRefs = sbRefsRaw as Record<string, string[]>;
// which record is which name (scripts/datos/sb/fichas*.mjs): «<chart>|<names>» → record id
import recMapRaw from "../data/vamsa-records.json";
const recMap = recMapRaw as Record<string, number>;
/** The names of «Vaṁśa» of a record, for «See in Vaṁśa» in its page. */
export const vamsaKeysOf = (id: number) => Object.keys(recMap).filter((k) => recMap[k] === id);

/** What is on screen: a name of a tree («<chart>|<names>»), or the first page (null). */
export interface VamsaPlace {
  key: string | null;
}
export const vamsaChart = (at: VamsaPlace) => at.key?.split("|")[0] ?? null;
// the last one looked at, while the app is open: «Vaṁśa» in the menu goes back to it (the first time, to the first page)
let last: VamsaPlace = { key: null };

// ---- the Bhāgavatam in «Libros»: each canto read once, its verses by «SB c.ch.v»
type Verse = { text: string; docId: number; ordinal: number };
let cantoDocs: Promise<Map<number, number>> | null = null;
const cantos = new Map<number, Promise<Map<string, Verse>>>();
const sbDocs = () =>
  (cantoDocs ??= api.listDocs().then((ds) => {
    const m = new Map<number, number>();
    for (const d of ds) {
      if (d.dir !== "Libros") continue;
      const x = d.title.match(/^Śrīmad-Bhāgavatam — Canto (\d+):/);
      if (x) m.set(+x[1], d.id);
      // the Bhagavad-gītā as «canto» 0, its verses «BG 1.8» (16-11-2026)
      else if (/^Bhagavad-gītā As It Is/.test(d.title)) m.set(0, d.id);
    }
    return m;
  }));
async function verseOf(ref: string): Promise<Verse | null | undefined> {
  const bg = ref.startsWith("BG ");
  const c = bg ? 0 : parseInt(ref);
  const id = (await sbDocs()).get(c);
  if (id === undefined) return undefined;
  if (!cantos.has(c))
    cantos.set(
      c,
      api.getDoc(id).then((d) => api.getSections(id, 0, d.doc.sections)).then((secs) => {
        const m = new Map<string, Verse>();
        for (const s of secs)
          for (const part of s.text.split(bg ? /^### BG /m : /^### SB /m).slice(1)) {
            const nl = part.indexOf("\n");
            const body = part.slice(nl + 1).split(/^\*Purport\.\*|^## /m)[0].trim();
            m.set((bg ? "BG " : "") + part.slice(0, nl).trim(), { text: body, docId: id, ordinal: s.ordinal });
          }
        return m;
      }),
    );
  return (await cantos.get(c)!).get(ref) ?? null;
}

// «Lord Kṛṣṇa», «Śrī Rādhā», «Vasudeva (father of…)» → the bare name, to find the records called the same
const TITLES = new Set(["lord", "sri", "srila", "srimati", "maharaja", "thakura", "prabhu"]);
// (with its accents: Kṛṣṇā is Draupadī, and Bali is not Bāli)
const bare = (s: string) =>
  s
    .replace(/\([^)]*\)/g, " ")
    .replace(/^\d+\.\s*/, "")
    .split(/[^\p{L}\p{M}]+/u)
    .filter((w) => w && !TITLES.has(foldName(w)))
    .join(" ")
    .normalize("NFC")
    .toLowerCase();

const stored = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const store = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* no storage */
  }
};

interface Props {
  /** Linaje, the Tree and Vaṁśa, in place of the name of the screen */
  tabs: ReactNode;
  t: T;
  lang: Lang;
  persons: PersonListItem[];
  onPerson: (id: number) => void;
  onOpenDoc: (docId: number, ordinal: number, terms?: Term[]) => void;
  /** what to show; without it, the last one looked at */
  focus?: VamsaPlace;
  /** another name, another tree or the first page: for the back arrow of the app */
  onPlace: (at: VamsaPlace) => void;
}

export function Vamsa({ tabs, t, persons, onPerson, onOpenDoc, focus, onPlace }: Props) {
  const data = genealogies();
  const at = focus ?? last;
  useEffect(() => {
    last = at;
    if (!focus) onPlace(at);
  }, [at.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const chart = data.byKey.get(vamsaChart(at) ?? "") ?? null;
  const sel = useMemo(() => {
    if (!chart) return null;
    const find = (v: VNode): VNode | undefined => (keyOf(chart.key, v) === at.key ? v : v.children.map(find).find(Boolean));
    return find(chart.root) ?? chart.root;
  }, [chart, at.key]);
  const title = (c: Chart) => t.vamsaTitles[c.key] ?? titleOf(c);
  const [tab, setTabState] = useState<"list" | "draw">(() => (stored("bio.vamsaTab") === "list" ? "list" : "draw"));
  // a name clicked where it is does not move the view; one that comes from elsewhere is brought to the middle
  const still = useRef("");
  const setTab = (v: "list" | "draw") => {
    still.current = "";
    setTabState(v);
    store("bio.vamsaTab", v);
  };
  const pick = (s: Step, here = false) => {
    const key = keyOf(s.chart.key, s.v);
    still.current = here ? key : "";
    onPlace({ key });
  };
  const goOn = (v: VNode) => {
    const c = data.next(v);
    if (c) pick({ v: c.root, chart: c });
  };

  // ---- the records: its own one (vamsa-records.json) and those called the same (name, name without titles or «(…)», or
  // one of its other names)
  const recordIndex = useMemo(() => {
    const m = new Map<string, PersonListItem[]>();
    for (const p of persons) {
      const keys = new Set([bare(p.name), ...(p.aka ?? "").split(/[,;]/).map(bare)].filter((k) => k.length > 1));
      for (const k of keys) m.set(k, [...(m.get(k) ?? []), p]);
    }
    return m;
  }, [persons]);
  const byId = useMemo(() => new Map(persons.map((p) => [p.id, p])), [persons]);
  const ownOf = (s: Step) => twins(s, data).map((x) => byId.get(recMap[keyOf(x.chart.key, x.v)])).find(Boolean);
  const recordsOf = (s: Step) => {
    const own = ownOf(s);
    return { own, same: (recordIndex.get(bare(s.v.name)) ?? []).filter((p) => p !== own) };
  };
  /** those of the tree on screen; a wife or husband only with a record of its own: their names are often repeated */
  const here = useMemo(() => {
    const m = new Map<VNode, { own?: PersonListItem; recs: PersonListItem[] }>();
    const walk = (v: VNode) => {
      const { own, same } = recordsOf({ v, chart: chart! });
      m.set(v, { own, recs: [...(own ? [own] : []), ...(v.spouse ? [] : same)] });
      v.children.forEach(walk);
    };
    if (chart) walk(chart.root);
    return m;
  }, [chart, recordIndex, byId]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- the drawing
  const drawn = tab === "draw" && !!chart;
  const { canvas, zoom, setZoom, pan, room, goTo, fit } = useDrawing("bio.vamsaSize", drawn);
  const drawing = useMemo(() => (chart && tab === "draw" ? drawVamsa(chart.root, { width: room, measure: boxMeasure, photo: (v) => !!here.get(v)?.own?.hasPhoto }) : null), [chart, tab, room, here]);
  useEffect(() => {
    if (!drawing || !sel || still.current === at.key) return;
    const b = drawing.boxes.find((x) => x.names.some((n) => n.v === sel))!;
    const n = b.names.find((x) => x.v === sel)!;
    goTo({ x: b.x, y: b.y + n.y, w: b.w, h: n.h });
  }, [drawing, sel]); // eslint-disable-line react-hooks/exhaustive-deps
  const way = useMemo(() => new Set(sel ? lineIn(sel) : []), [sel]);
  const nodeTitle = (v: VNode) => {
    const to = data.next(v);
    const recs = here.get(v)?.recs ?? [];
    return [shown(v), v.note, to && `→ ${title(to)}`, recs.length > 0 && `${t.vamsaRecords}: ${recs.map((p) => p.name).join(", ")}`].filter(Boolean).join("\n");
  };
  const nodeClass = (v: VNode) =>
    `tree-node${v.spouse || v.wife ? " vamsa-spouse" : ""}${v === sel ? " lit-self" : way.has(v) ? " vamsa-way" : ""}${data.next(v) ? " vamsa-ref" : ""}${here.get(v)?.recs.length ? " vamsa-rec" : ""}`;
  const onBox = (v: VNode) => {
    const own = here.get(v)?.own;
    return {
      ...(own ? { "data-ctx": "person", "data-id": own.id } : {}),
      onClick: (e: React.MouseEvent) => e.detail === 1 && pick({ v, chart: chart! }, true),
      onDoubleClick: () => goOn(v),
    };
  };
  /** «→ Ikṣvāku»: the tree it goes on in; one click goes there */
  const goesOn = (v: VNode, x: number, y: number, w: number) => {
    const to = data.next(v);
    if (!to) return null;
    let s = `→ ${title(to)}`;
    while (s.length > 4 && boxMeasure(s, 11) > w) s = s.slice(0, -2).trimEnd() + "…";
    return (
      <text className="vamsa-ref-sub" x={x} y={y} onClick={(e) => (e.stopPropagation(), goOn(v))}>
        {s}
      </text>
    );
  };

  // ---- the search: in all the trees
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const folded = useMemo(() => data.names.map((s) => ({ s, f: foldName(s.v.name) })), [data]);
  const hits = useMemo(() => {
    const q = foldName(query.trim());
    if (q.length < 2) return [];
    return folded
      .filter((a) => a.f.includes(q))
      .sort((a, b) => Number(!a.f.startsWith(q)) - Number(!b.f.startsWith(q)) || a.f.length - b.f.length)
      .slice(0, 40)
      .map((a) => a.s);
  }, [query, folded]);
  const take = (s: Step) => {
    pick(s);
    setQuery("");
    setOpen(false);
  };

  return (
    <div className="reader">
      <div className="reader-scroll">
        <div className="tree-view tree-page lineage vamsa">
          <header className="lin-head">
            <div className="lin-line">
              <h1>
                <Trees size={20} /> {tabs}
              </h1>
              <div className="lin-search">
                <Search size={15} />
                <input
                  value={query}
                  placeholder={t.vamsaSearch}
                  spellCheck={false}
                  onChange={(e) => (setQuery(e.target.value), setOpen(true))}
                  onFocus={() => setOpen(true)}
                  onBlur={() => setTimeout(() => setOpen(false), 150)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && hits[0]) take(hits[0]);
                    if (e.key === "Escape") setQuery("");
                  }}
                />
                {query && (
                  <button className="icon-btn" onClick={() => setQuery("")}>
                    <X size={13} />
                  </button>
                )}
                {open && query.trim().length >= 2 && (
                  <div className="lin-matches">
                    {hits.length === 0 && <div className="muted small lin-none">{t.vamsaNoMatch}</div>}
                    {hits.map((s) => (
                      <button key={s.v.key} onMouseDown={(e) => e.preventDefault()} onClick={() => take(s)}>
                        <span className="name">{shown(s.v)}</span>
                        <span className="muted small">
                          {s.v.parent ? `${s.v.parent.name} · ` : ""}
                          {title(s.chart)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="lin-zoom">
                {chart && (
                  <div className="seg small">
                    <button className={tab === "draw" ? "on" : ""} onClick={() => setTab("draw")}>
                      {t.vamsaDraw}
                    </button>
                    <button className={tab === "list" ? "on" : ""} onClick={() => setTab("list")}>
                      {t.vamsaList}
                    </button>
                  </div>
                )}
                {drawing && <ZoomBar t={t} zoom={zoom} setZoom={setZoom} onFit={() => fit(drawing.width, drawing.height)} />}
                <HelpDot title={t.lineageHelp} lines={[t.vamsaHint, t.vamsaClickHint, t.vamsaDrawHint, t.vamsaSbHint, t.vamsaSource]} />
              </div>
            </div>
            {chart && (
              <div className="lin-line lin-opts">
                <button className="btn ghost small" title={t.vamsaFrontHint} onClick={() => onPlace({ key: null })}>
                  <LayoutGrid size={14} /> {t.vamsaFront}
                </button>
                <b>{title(chart)}</b>
                <span className="muted small">
                  {t.vamsaPeople(chart.count)}
                  {chart.page && ` · ${t.vamsaPage(chart.page)}`}
                </span>
                {data.from.has(chart.key) && (
                  <span className="small vamsa-from">
                    <span className="muted">{t.vamsaFrom}</span>{" "}
                    {data.from.get(chart.key)!.map((s, i) => (
                      <span key={s.v.key}>
                        {i > 0 && <span className="muted"> · </span>}
                        <button className="link-btn" title={lineIn(s.v).map(shown).join(" › ")} onClick={() => pick(s)}>
                          {title(s.chart)}
                        </button>
                      </span>
                    ))}
                  </span>
                )}
                <span className="small vamsa-legend">
                  <span className="vamsa-legend-rec">●</span> {t.vamsaLegendRec} · <span className="vamsa-legend-ref">→</span> {t.vamsaLegendRef}
                </span>
              </div>
            )}
          </header>
          {!chart || !sel ? (
            <Front t={t} title={title} onPick={pick} />
          ) : (
            <div className="lin-body">
              {drawing ? (
                <div className="tree-canvas" ref={canvas} onMouseDown={pan}>
                  <svg width={drawing.width * zoom} height={drawing.height * zoom} viewBox={`-10 -10 ${drawing.width} ${drawing.height}`}>
                    {/* the line of the name chosen, over the others: brothers share a stretch */}
                    {drawing.lines
                      .map((l) => ({ l, on: way.has(l.from) && l.names.some((v) => way.has(v)) }))
                      .sort((a, b) => Number(a.on) - Number(b.on))
                      .map(({ l, on }) => (
                        <path key={l.key} className={`tree-link${l.spouse ? " vamsa-marriage" : ""}${on ? " vamsa-way" : ""}`} d={l.d} />
                      ))}
                    {drawing.boxes.map((b) => {
                      if (b.sort === "one") {
                        const { v, text, h, sub } = b.names[0];
                        const own = here.get(v)?.own;
                        const left = own?.hasPhoto ? 14 + PHOTO : 10;
                        const top = (h - (text.length * 16 + (sub ? 14 : 0))) / 2 + 12.5;
                        return (
                          <g key={b.key} {...onBox(v)} className={`${nodeClass(v)} lin-node`} transform={`translate(${b.x},${b.y})`}>
                            <title>{nodeTitle(v)}</title>
                            <rect width={b.w} height={h} rx={6} />
                            {own?.hasPhoto && <BoxPhoto id={own.id} x={8} y={(h - PHOTO) / 2} size={PHOTO} />}
                            <BoxName text={text} x={left} y={top} step={16} />
                            {goesOn(v, left, top + text.length * 16 - 2, b.w - left - 8)}
                          </g>
                        );
                      }
                      return (
                        <g key={b.key} className={`tree-list lin-list${b.sort === "chain" ? " chain" : ""}`} transform={`translate(${b.x},${b.y})`}>
                          <rect width={b.w} height={b.h} rx={7} />
                          {b.names.map(({ v, y, h, text, sub }) => {
                            const own = here.get(v)?.own;
                            const left = own?.hasPhoto ? 14 + LIST_PHOTO : 10;
                            const top = y + h / 2 + 4 - (text.length - 1) * 7.25 - (sub ? 6 : 0);
                            return (
                              <g key={v.key} {...onBox(v)} className={`${nodeClass(v)} lin-row`}>
                                <title>{nodeTitle(v)}</title>
                                <rect className="tree-list-row" x={3} y={y} width={b.w - 6} height={h} rx={3} />
                                {own?.hasPhoto && <BoxPhoto id={own.id} x={8} y={y + (h - LIST_PHOTO) / 2} size={LIST_PHOTO} />}
                                <BoxName text={text} x={left} y={top} step={14.5} />
                                {goesOn(v, left, top + text.length * 14.5 - 1.5, b.w - left - 8)}
                              </g>
                            );
                          })}
                        </g>
                      );
                    })}
                  </svg>
                </div>
              ) : (
                <VList
                  key={chart.key}
                  t={t}
                  root={chart.root}
                  sel={sel}
                  way={way}
                  still={() => still.current === at.key}
                  onSel={(v) => pick({ v, chart }, true)}
                  onNext={goOn}
                  recsOf={(v) => here.get(v)?.recs ?? []}
                  nextOf={(v) => {
                    const to = data.next(v);
                    return to ? title(to) : "";
                  }}
                />
              )}
              <Margin key={keyOf(chart.key, sel)} t={t} of={{ v: sel, chart }} title={title} records={recordsOf({ v: sel, chart })} onPick={pick} onNext={goOn} onPerson={onPerson} onOpenDoc={onOpenDoc} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ---- the first page: the trees by dynasties, with the names people look for
function Front({ t, title, onPick }: { t: T; title: (c: Chart) => string; onPick: (s: Step) => void }) {
  const { byKey } = genealogies();
  return (
    <div className="vamsa-front">
      <p className="muted small">{t.vamsaFrontHint}</p>
      <div className="vamsa-cards">
        {DYNASTIES.map((d) => (
          <section key={d.id} className="vamsa-card">
            <h2>{t.vamsaDynasty[d.id][0]}</h2>
            <p className="muted small">{t.vamsaDynasty[d.id][1]}</p>
            {d.charts.map(([key, ...names]) => {
              const chart = byKey.get(key)!;
              return (
                <div key={key} className="vamsa-tree">
                  <button className="vamsa-open" title={`${t.vamsaPeople(chart.count)}${chart.page && ` · ${t.vamsaPage(chart.page)}`}`} onClick={() => onPick({ v: chart.root, chart })}>
                    <span>{title(chart)}</span>
                    <span className="muted small">{chart.count}</span>
                  </button>
                  <div className="vamsa-names">
                    {names.map((n) => {
                      const v = named(chart, n)!;
                      return (
                        v !== chart.root && (
                          <button key={n} className="link-btn small" onClick={() => onPick({ v, chart })}>
                            {n.replace(/ \(.*$/, "")}
                          </button>
                        )
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </section>
        ))}
      </div>
      <p className="muted small">{t.vamsaSource}</p>
    </div>
  );
}

// ---- the margin: who it is, its records, its whole line up to Brahmā, its children and the verses that name it
const HEAD = 4;
const TAIL = 8;
let wholeOpen = false; // the long lines, whole: kept from one name to the next
interface MarginProps {
  t: T;
  of: Step;
  title: (c: Chart) => string;
  records: { own?: PersonListItem; same: PersonListItem[] };
  onPick: (s: Step) => void;
  onNext: (v: VNode) => void;
  onPerson: (id: number) => void;
  onOpenDoc: Props["onOpenDoc"];
}
function Margin({ t, of, title, records, onPick, onNext, onPerson, onOpenDoc }: MarginProps) {
  const data = genealogies();
  const { v, chart } = of;
  const next = data.next(v);
  const rows = useMemo(() => lineRows(wholeLine(v, chart, data.from)), [v, chart, data]);
  const [whole, setWhole] = useState(wholeOpen);
  const cut = !whole && rows.length > HEAD + TAIL + 2 ? rows.length - HEAD - TAIL : 0;
  const children = v.children.flatMap((c) => (c.spouse ? c.children : [c]));
  const refs = [...new Set(twins(of, data).flatMap((s) => sbRefs[keyOf(s.chart.key, s.v)] ?? []))];
  const record = (p: PersonListItem) => (
    <button key={p.id} className="btn ghost vamsa-person" onClick={() => onPerson(p.id)}>
      <UserRound size={14} /> <span>{p.name}</span> <span className="muted small">#{p.id}</span>
    </button>
  );
  const name = (s: Step) => (
    <button key={s.v.key} className={`link-btn${s.v === v ? " on" : ""}`} onClick={() => onPick(s)}>
      {shown(s.v)}
    </button>
  );
  return (
    <aside className="lin-margin">
      <div className="vamsa-name">{shown(v)}</div>
      {v.note && <p className="small">{v.note}</p>}
      {records.own && record(records.own)}
      {next && (
        <button className="btn ghost vamsa-person" onClick={() => onNext(v)}>
          <ArrowRight size={14} /> <span>{t.vamsaGoTo(title(next))}</span>
        </button>
      )}
      {records.same.length > 0 && (
        <>
          <div className="vamsa-sub">{records.own ? t.vamsaRecordsMore : t.vamsaRecords}</div>
          {records.same.map(record)}
        </>
      )}
      <div className="vamsa-sub">
        {t.vamsaWhole} {rows[rows.length - 1].gen > 0 && <span className="muted">· {t.vamsaGen(rows[rows.length - 1].gen)}</span>}
      </div>
      <div className="vamsa-line small">
        {rows.map((r, i) => {
          if (cut && i > HEAD && i < HEAD + cut) return null;
          if (cut && i === HEAD)
            return (
              <button key="more" className="link-btn vamsa-more" onClick={() => setWhole((wholeOpen = true))}>
                {t.vamsaMore(cut)}
              </button>
            );
          return (
            <div key={r.who.v.key}>
              {(i === 0 || (cut && i === HEAD + cut) || rows[i - 1].who.chart !== r.who.chart) && <div className="vamsa-line-tree muted">{title(r.who.chart)}</div>}
              <div className="vamsa-step">
                <span className="muted">{r.gen || ""}</span>
                <span>
                  {name(r.who)} {r.by.map(name)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      {children.length > 0 && (
        <>
          <div className="vamsa-sub">{t.vamsaChildren(children.length)}</div>
          <div className="vamsa-names small">{children.map((c) => name({ v: c, chart }))}</div>
        </>
      )}
      <SbVerses t={t} refs={refs} onOpenDoc={onOpenDoc} />
    </aside>
  );
}

interface ListProps {
  t: T;
  root: VNode;
  sel: VNode;
  /** the names of its line in this tree */
  way: Set<VNode>;
  still: () => boolean;
  onSel: (v: VNode) => void;
  onNext: (v: VNode) => void;
  recsOf: (v: VNode) => PersonListItem[];
  nextOf: (v: VNode) => string;
}

// ---- the list that folds
function VList({ t, root, sel, way, still, onSel, onNext, recsOf, nextOf }: ListProps) {
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const box = useRef<HTMLDivElement>(null);
  // a name picked elsewhere: open its line and show it
  useEffect(() => {
    if (still()) return;
    setClosed((c) => {
      const n = new Set(c);
      for (let p = sel.parent; p; p = p.parent) n.delete(p.key);
      return n;
    });
    requestAnimationFrame(() => box.current?.querySelector(`[data-k="${sel.key}"]`)?.scrollIntoView({ block: "center" }));
  }, [sel]); // eslint-disable-line react-hooks/exhaustive-deps
  const keys = useMemo(() => {
    const out: string[] = [];
    const walk = (v: VNode) => (v.children.length && out.push(v.key), v.children.forEach(walk));
    walk(root);
    return out;
  }, [root]);
  // `left`: an only child moves a little to the right, brothers a whole step (forty generations fit in the window)
  const row = (v: VNode, left: number): JSX.Element => {
    const open = !closed.has(v.key);
    const recs = recsOf(v);
    const next = nextOf(v);
    return (
      <div key={v.key} className="vl-item">
        <div className={`vl-row${v.spouse || v.wife ? " spouse" : ""}${sel === v ? " on" : way.has(v) ? " way" : ""}${recs.length ? " rec" : ""}${next ? " ref" : ""}`} data-k={v.key} style={{ paddingLeft: left }}>
          {v.children.length ? (
            <button
              className="icon-btn vl-fold"
              onClick={() =>
                setClosed((c) => {
                  const n = new Set(c);
                  if (n.has(v.key)) n.delete(v.key);
                  else n.add(v.key);
                  return n;
                })
              }
            >
              {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>
          ) : (
            <span className="vl-fold" />
          )}
          <button className="vl-name" onClick={() => onSel(v)}>
            {shown(v)}
          </button>
          {v.note && <span className="muted small">— {v.note}</span>}
          {recs.length > 0 && (
            <span className="vl-rec" title={recs.map((p) => p.name).join("\n")}>
              <UserRound size={12} /> {recs.length}
            </span>
          )}
          {next && (
            <button className="link-btn small" onClick={() => onNext(v)}>
              <ArrowRight size={12} /> {next}
            </button>
          )}
        </div>
        {open && v.children.map((c) => row(c, left + (v.children.length > 1 ? 18 : 6)))}
      </div>
    );
  };
  return (
    <div className="tree-canvas vl" ref={box}>
      <div className="vl-bar">
        <button className="btn ghost small" onClick={() => setClosed(new Set())}>
          <ChevronsUpDown size={14} /> {t.vamsaExpand}
        </button>
        <button className="btn ghost small" onClick={() => setClosed(new Set(keys.filter((k) => k !== root.key)))}>
          <ChevronsDownUp size={14} /> {t.vamsaCollapse}
        </button>
      </div>
      {row(root, 0)}
    </div>
  );
}

// ---- the verses of the Bhāgavatam of one name
function SbVerses({ t, refs, onOpenDoc }: { t: T; refs: string[]; onOpenDoc: (docId: number, ordinal: number, terms?: Term[]) => void }) {
  const [all, setAll] = useState(false);
  const shown = all ? refs : refs.slice(0, 6);
  const [verses, setVerses] = useState<Map<string, Verse | null | undefined>>(new Map());
  useEffect(() => {
    let live = true;
    (async () => {
      for (const r of shown) {
        if (verses.has(r)) continue;
        const v = await verseOf(r).catch(() => null);
        if (!live) return;
        setVerses((m) => new Map(m).set(r, v));
      }
    })();
    return () => {
      live = false;
    };
  }, [shown.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  const short = (s: string) => (s.length > 320 ? s.slice(0, 319) + "…" : s);
  return (
    <>
      <div className="vamsa-sub">{t.vamsaSb}</div>
      {refs.length === 0 ? (
        <p className="muted small">{t.vamsaSbNone}</p>
      ) : (
        <>
          {shown.map((r) => {
            const v = verses.get(r);
            return (
              <div key={r} className="vamsa-verse small">
                <button className="link-btn" disabled={!v} onClick={() => v && onOpenDoc(v.docId, v.ordinal, [{ words: (r.startsWith("BG ") ? r : `SB ${r}`).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean), prefix: false }])}>
                  {r.startsWith("BG ") ? r : `SB ${r}`}
                </button>{" "}
                {v === undefined && !verses.has(r) ? <span className="muted">{t.vamsaSbLoading}</span> : v === undefined ? <span className="muted">{t.vamsaSbMissing}</span> : v === null ? "" : short(v.text)}
              </div>
            );
          })}
          {!all && refs.length > shown.length && (
            <button className="btn ghost small" onClick={() => setAll(true)}>
              {t.vamsaSbMore(refs.length)}
            </button>
          )}
        </>
      )}
    </>
  );
}
