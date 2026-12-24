// «Linaje» (Whisper, 11-11-2026): the paramparā of one person as an interactive graph — up to 5 generations of
// gurus above and up to 10 of disciples below, with the doubtful lines (disputed: long dashes and «?») and the
// notes of each line numbered in a margin, as the hagiographies tell them. Click a box: the lineage of that person;
// double click: its ficha. Laid out by dagre (top to bottom), like the Paramparā Tree.
import { useEffect, useMemo, useRef, useState } from "react";
import { CircleHelp, GitFork, Maximize, Network, Search, UserRound, X, ZoomIn, ZoomOut } from "lucide-react";
import { isSpouse, PersonListItem } from "../api";
import { H, LineageLine, lineageGraph, relations, ROW, W } from "./lineageGraph";
import { paramparaById, PARAMPARAS, RelKind } from "./paramparas";
import { Lang, T } from "../i18n";
import { foldName } from "./Sidebar";

const ZOOM_MIN = 0.15;
const ZOOM_MAX = 2.5;

function stored(key: string, def: number, min: number, max: number): number {
  try {
    const v = Number(localStorage.getItem(key));
    return localStorage.getItem(key) !== null && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def;
  } catch {
    return def;
  }
}
function store(key: string, v: string) {
  try {
    localStorage.setItem(key, v);
  } catch {
    /* storage unavailable */
  }
}

export function Lineage({
  t,
  lang,
  persons,
  onPerson,
  focus,
  onTreePp,
}: {
  t: T;
  lang: Lang;
  persons: PersonListItem[];
  onPerson: (id: number) => void;
  /** «Resaltar en el árbol»: the Paramparā Tree with that paramparā lit */
  onTreePp: (id: string) => void;
  /** «Ver linaje» from a ficha: that person; n: a new request */
  focus?: { id: number; n: number };
}) {
  const byId = useMemo(() => new Map(persons.map((p) => [p.id, p])), [persons]);
  const [center, setCenterState] = useState<number | null>(() => {
    const v = stored("bio.lineageId", 0, 0, 1e9);
    return v > 0 ? v : null;
  });
  const setCenter = (id: number | null) => {
    setCenterState(id);
    store("bio.lineageId", String(id ?? 0));
  };
  // a whole paramparā (13-11-2026) instead of one person in the middle
  const [ppId, setPpIdState] = useState<string | null>(() => {
    try {
      return paramparaById(localStorage.getItem("bio.lineagePp"))?.id ?? null;
    } catch {
      return null;
    }
  });
  const pp = paramparaById(ppId);
  const ppSteps = pp ? pp.steps.filter((s) => byId.has(s.id)).length : 0;
  const setPp = (id: string | null) => {
    setPpIdState(id);
    store("bio.lineagePp", id ?? "");
    const p = paramparaById(id);
    if (p) setDown(p.down);
  };
  /** one person in the middle again (a click on a box, a search) */
  const toPerson = (id: number) => {
    if (ppId) setPp(null);
    setCenter(id);
  };
  const focusDone = useRef(0);
  useEffect(() => {
    if (focus && focusDone.current !== focus.n) {
      focusDone.current = focus.n;
      toPerson(focus.id);
    }
  }, [focus]); // eslint-disable-line react-hooks/exhaustive-deps
  const [up, setUpState] = useState(() => stored("bio.lineageUp", 3, 0, 5));
  const [down, setDownState] = useState(() => stored("bio.lineageDown", 3, 0, 10));
  const setUp = (n: number) => (setUpState(n), store("bio.lineageUp", String(n)));
  const setDown = (n: number) => (setDownState(n), store("bio.lineageDown", String(n)));
  const [line, setLineState] = useState<LineageLine>(() => {
    try {
      const v = localStorage.getItem("bio.lineageLine");
      return v === "diksa" || v === "siksa" ? v : "all";
    } catch {
      return "all";
    }
  });
  const setLine = (l: LineageLine) => (setLineState(l), store("bio.lineageLine", l));
  const [showNotes, setShowNotesState] = useState(() => stored("bio.lineageNotes", 1, 0, 1) === 1);
  const setShowNotes = (b: boolean) => (setShowNotesState(b), store("bio.lineageNotes", b ? "1" : "0"));
  // family lines (16-11-2026): by choice, and always for a record outside the tree with no gurus (the family of Vraja)
  const [showFamily, setShowFamilyState] = useState(() => stored("bio.lineageFamily", 0, 0, 1) === 1);
  const setShowFamily = (b: boolean) => (setShowFamilyState(b), store("bio.lineageFamily", b ? "1" : "0"));
  const centerP = center !== null ? byId.get(center) : undefined;
  const autoFamily =
    !!centerP &&
    !centerP.tree &&
    centerP.links.length === 0 &&
    (centerP.family.length > 0 || persons.some((p) => p.family.some((f) => f.relative === centerP.id)));
  const withFamily = showFamily || autoFamily;

  // ---- the search box: the records whose name or other names have all the words typed
  const [query, setQuery] = useState("");
  const [listOpen, setListOpen] = useState(false);
  // how many gurus and disciples each record has: the best known first in the list
  const degree = useMemo(() => {
    const d = new Map<number, number>();
    for (const r of relations(persons)) {
      d.set(r.from, (d.get(r.from) ?? 0) + 1);
      d.set(r.to, (d.get(r.to) ?? 0) + 1);
    }
    return d;
  }, [persons]);
  const matches = useMemo(() => {
    const words = foldName(query).split(" ").filter(Boolean);
    if (!words.length) return [];
    const scored: { p: PersonListItem; s: number }[] = [];
    for (const p of persons) {
      const name = ` ${foldName(p.name)}`;
      const all = `${name} ${foldName(p.aka)}`;
      if (!words.every((w) => all.includes(` ${w}`))) continue;
      // in the name first, in the tree first, then the ones with most relations, shorter names first
      const rel = Math.min(degree.get(p.id) ?? 0, 99);
      scored.push({ p, s: (words.every((w) => name.includes(` ${w}`)) ? 0 : 4) + (p.tree ? 0 : 2) + (99 - rel) / 100 + p.name.length / 10000 });
    }
    return scored.sort((a, b) => a.s - b.s).slice(0, 14).map((x) => x.p);
  }, [query, persons, degree]);
  const pick = (id: number) => {
    toPerson(id);
    setQuery("");
    setListOpen(false);
  };

  // ---- the graph: gurus up to `up` generations, disciples down to `down`
  const graph = useMemo(
    () => lineageGraph({ persons, byId, center, up, down, line, pp, ppSteps, withFamily }),
    [center, persons, byId, up, down, line, pp, ppSteps, withFamily],
  );

  // ---- zoom and moving around (as in the Paramparā Tree)
  const canvas = useRef<HTMLDivElement>(null);
  const [zoom, setZoomState] = useState(() => stored("bio.lineageZoom", 1, ZOOM_MIN, ZOOM_MAX));
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const setZoom = (z: number, cx?: number, cy?: number) => {
    const el = canvas.current;
    const next = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));
    const old = zoomRef.current;
    if (!el || next === old) return;
    const px = cx ?? el.clientWidth / 2;
    const py = cy ?? el.clientHeight / 2;
    const [x, y] = [(el.scrollLeft + px) / old, (el.scrollTop + py) / old];
    zoomRef.current = next;
    setZoomState(next);
    store("bio.lineageZoom", String(next));
    requestAnimationFrame(() => {
      el.scrollLeft = x * next - px;
      el.scrollTop = y * next - py;
    });
  };
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      setZoom(zoomRef.current * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  });
  const pan = (e: React.MouseEvent) => {
    const el = canvas.current;
    if (!el || e.button !== 0 || (e.target as Element).closest(".tree-node, .lin-note")) return;
    e.preventDefault();
    const [sx, sy, l, t0] = [e.clientX, e.clientY, el.scrollLeft, el.scrollTop];
    el.classList.add("panning");
    const move = (m: MouseEvent) => {
      el.scrollLeft = l - (m.clientX - sx);
      el.scrollTop = t0 - (m.clientY - sy);
    };
    const stop = () => {
      el.classList.remove("panning");
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", stop);
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", stop);
  };
  // a new person: the person in the middle of the view
  useEffect(() => {
    const el = canvas.current;
    const me = pp ? graph?.nodes.find((n) => n.gen === 1) : graph?.nodes.find((n) => n.gen === 0);
    if (!el || !me) return;
    requestAnimationFrame(() => {
      el.scrollLeft = (me.x + W / 2 + 10) * zoomRef.current - el.clientWidth / 2;
      el.scrollTop = (me.y + H / 2 + 10) * zoomRef.current - el.clientHeight / 2;
    });
  }, [center, ppId, graph === null]); // eslint-disable-line react-hooks/exhaustive-deps

  const [hot, setHot] = useState<number | null>(null); // a note lit from the margin
  // what the lines and clicks mean, behind «?»
  const [help, setHelp] = useState(false);
  const helpBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!help) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !helpBox.current?.contains(e.target as Node)) setHelp(false);
    };
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", close);
    };
  }, [help]);
  const short = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
  const me = !pp && center !== null ? byId.get(center) : undefined;
  const genLabel = (g: number) =>
    pp ? (g <= ppSteps ? String(g) : t.lineageGenDown(g - ppSteps)) : g === 0 ? t.lineageGenSelf : g < 0 ? t.lineageGenUp(-g) : t.lineageGenDown(g);
  const kindName = (k: RelKind) => (k === "family" ? t.lineageFamily : t.treeKinds[k]);
  const kindShort = (k: RelKind) => (k === "family" ? t.lineageFamilyShort : t.treeKindShort[k]);
  const steps = (max: number, val: number, set: (n: number) => void, name: string, title: string) => (
    <label className="lin-steps" title={title}>
      <span>{name}</span>
      <select value={val} onChange={(e) => set(Number(e.target.value))}>
        {Array.from({ length: max + 1 }, (_, i) => (
          <option key={i} value={i}>
            {i}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="reader">
      <div className="reader-scroll">
        <div className="tree-view tree-page lineage">
          <header className="lin-head">
            <div className="lin-line">
              <h1>
                <GitFork size={20} /> {t.lineage}
              </h1>
              <div className="lin-search">
                <Search size={15} />
                <input
                  value={query}
                  placeholder={t.lineageSearch}
                  spellCheck={false}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setListOpen(true);
                  }}
                  onFocus={() => setListOpen(true)}
                  onBlur={() => setTimeout(() => setListOpen(false), 150)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && matches[0]) pick(matches[0].id);
                    if (e.key === "Escape") setQuery("");
                  }}
                />
                {query && (
                  <button className="icon-btn" onClick={() => setQuery("")}>
                    <X size={13} />
                  </button>
                )}
                {listOpen && query && (
                  <div className="lin-matches">
                    {matches.length === 0 && <div className="muted small lin-none">{t.lineageNoMatch}</div>}
                    {matches.map((p) => (
                      <button key={p.id} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(p.id)} title={p.aka || p.name}>
                        <span className="name">{p.name}</span>
                        <span className="muted small">
                          #{p.id}
                          {p.tree ? "" : ` · ${t.lineageNotInTree}`}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <label className="lin-pick">
                <span>{t.lineagePp}</span>
                <select value={ppId ?? ""} onChange={(e) => setPp(e.target.value || null)}>
                  <option value="">{t.lineagePpNone}</option>
                  {(["gaudiya", "iskcon", "matha", "family"] as const).map((g) => (
                    <optgroup key={g} label={t.lineagePpGroup[g]}>
                      {PARAMPARAS.filter((p) => p.group === g).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title[lang]}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
              {pp && (
                <button className="btn ghost" title={t.lineagePpTreeHint} onClick={() => onTreePp(pp.id)}>
                  <Network size={15} /> {t.lineagePpTree}
                </button>
              )}
              <div className="lin-zoom">
                <button className="icon-btn" title={t.treeZoomOut} onClick={() => setZoom(zoom / 1.25)}>
                  <ZoomOut size={18} />
                </button>
                <button className="link-btn" title={t.treeZoomReset} onClick={() => setZoom(1)}>
                  {Math.round(zoom * 100)} %
                </button>
                <button className="icon-btn" title={t.treeZoomIn} onClick={() => setZoom(zoom * 1.25)}>
                  <ZoomIn size={18} />
                </button>
                <button
                  className="icon-btn"
                  title={t.treeFit}
                  disabled={!graph}
                  onClick={() => {
                    const el = canvas.current;
                    if (!el || !graph) return;
                    setZoom(Math.min(1, (el.clientWidth - 20) / graph.width, (el.clientHeight - 20) / graph.height));
                    requestAnimationFrame(() => el.scrollTo(0, 0));
                  }}
                >
                  <Maximize size={17} />
                </button>
                <div className="lin-help" ref={helpBox}>
                  <button className={`icon-btn ${help ? "on" : ""}`} title={t.lineageHelp} aria-expanded={help} onClick={() => setHelp(!help)}>
                    <CircleHelp size={18} />
                  </button>
                  {help && (
                    <div className="lin-help-box">
                      <p>{t.lineageHint}</p>
                      <p>{t.lineageClickHint}</p>
                      <p>{t.lineageLegend}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="lin-line lin-opts">
              {!pp && steps(5, up, setUp, t.lineageUpShort, t.lineageUp)}
              {steps(10, down, setDown, pp ? t.lineagePpDown : t.lineageDownShort, pp ? t.lineagePpDown : t.lineageDown)}
              <div className="seg small tree-line">
                {(["all", "diksa", "siksa"] as LineageLine[]).map((l) => (
                  <button key={l} className={line === l ? "on" : ""} title={t.lineageLineHint[l]} onClick={() => setLine(l)}>
                    {t.lineageLine[l]}
                  </button>
                ))}
              </div>
              <label className="lin-check" title={t.lineageNotesHint}>
                <input type="checkbox" checked={showNotes} onChange={(e) => setShowNotes(e.target.checked)} /> {t.lineageNotes}
              </label>
              {!pp && (
                <label className="lin-check" title={t.lineageFamilyHint}>
                  <input type="checkbox" checked={withFamily} disabled={autoFamily} onChange={(e) => setShowFamily(e.target.checked)} /> {t.lineageFamily}
                </label>
              )}
              {me && (
                <button className="btn small" onClick={() => onPerson(me.id)} title={t.lineageOpenHint}>
                  <UserRound size={14} /> {t.lineageOpen(me.name)}
                </button>
              )}
              {graph && <span className="muted small">{t.lineageCount(graph.count, lang)}</span>}
              {graph?.cut && <span className="small lin-warn">{t.lineageTooMany(graph.count)}</span>}
              {graph && (graph.moreUp || graph.moreDown) && (
                <span className="muted small">{[graph.moreUp && t.lineageMoreUp, graph.moreDown && t.lineageMoreDown].filter(Boolean).join(" · ")}</span>
              )}
            </div>
          </header>
          {!graph ? (
            <p className="muted">{t.lineageEmpty}</p>
          ) : graph.nodes.length === 1 && !pp ? (
            <p className="muted">{t.lineageAlone(me?.name ?? "", line)}</p>
          ) : (
            <div className={`lin-body${pp || graph.notes.length ? "" : " alone"}`}>
              <div className="tree-canvas" ref={canvas} onMouseDown={pan}>
                <svg width={graph.width * zoom} height={graph.height * zoom} viewBox={`-10 -10 ${graph.width} ${graph.height}`}>
                  {/* the generations, on the left */}
                  {graph.rows.map(([g, y]) => (
                    <text key={`r${g}`} className={`lin-gen${g === 0 ? " self" : ""}`} x={0} y={y + H / 2 + 4}>
                      {genLabel(g)}
                    </text>
                  ))}
                  {graph.lines.map((l) => (
                    <path
                      key={l.key}
                      className={`tree-link ${l.rel.kind}${l.rel.kind === "family" && isSpouse(l.rel.note) ? " wed" : ""}${l.rel.disputed ? " disputed" : ""}${l.rel.list ? " pp-list" : ""}${hot !== null && hot === l.n ? " strong" : ""}`}
                      d={l.d}
                    >
                      <title>{`${byId.get(l.rel.from)?.name} → ${byId.get(l.rel.to)?.name} · ${l.rel.list ? t.lineagePpListLine : kindName(l.rel.kind)}${l.rel.disputed ? ` · ${t.treeDisputed}` : ""}${l.rel.note ? `\n${l.rel.note}` : ""}`}</title>
                    </path>
                  ))}
                  {/* the notes and doubts: their number (and, if wished, a short word) on the line */}
                  {graph.lines
                    .filter((l) => l.n)
                    .map((l) => (
                      <g key={`n${l.key}`} className={`lin-note${hot === l.n ? " hot" : ""}`} onMouseEnter={() => setHot(l.n!)} onMouseLeave={() => setHot(null)}>
                        <title>{(l.rel.disputed ? `${t.treeDisputed}. ` : "") + (l.rel.note || "")}</title>
                        <circle cx={l.mx} cy={l.my} r={8} className={l.rel.disputed ? "disputed" : ""} />
                        <text x={l.mx} y={l.my + 3.5} textAnchor="middle">
                          {l.n}
                        </text>
                        {showNotes && (l.rel.note || l.rel.disputed) && (
                          <text className={`tree-word ${l.rel.kind}${l.rel.disputed ? " disputed" : ""}`} x={l.mx + 12} y={l.my + 3.5}>
                            {l.rel.note ? short(l.rel.note, 34) : "?"}
                          </text>
                        )}
                      </g>
                    ))}
                  {/* family lines: their word («son», «daughter»…) on the line, without a number */}
                  {graph.lines
                    .filter((l) => !l.n && l.rel.kind === "family" && l.rel.note && !isSpouse(l.rel.note))
                    .map((l) => (
                      <text key={`f${l.key}`} className="tree-word family" x={l.mx} y={l.my + 3.5} textAnchor="middle">
                        {short(l.rel.note, 24)}
                      </text>
                    ))}
                  {/* disciples with no disciples, one under the other in a box */}
                  {graph.lists.map((l) => (
                    <g key={l.key} className="tree-list lin-list" transform={`translate(${l.x},${l.y})`}>
                      <rect width={W} height={l.h} rx={7} />
                      {l.items.map((id, i) => {
                        const p = byId.get(id)!;
                        const rel = graph.relOf.get(id);
                        const n = graph.noteOf.get(`${rel?.from}-${id}`);
                        const kind = rel ? (pp && rel.list ? t.lineagePpListShort : kindShort(rel.kind)) : "";
                        return (
                          <g
                            key={id}
                            data-ctx="person"
                            data-id={id}
                            className={`tree-node lin-row${rel?.disputed ? " doubtful" : ""}${hot !== null && hot === n ? " hot" : ""}`}
                            onClick={(e) => e.detail === 1 && toPerson(id)}
                            onDoubleClick={() => onPerson(id)}
                            onMouseEnter={() => n && setHot(n)}
                            onMouseLeave={() => n && setHot(null)}
                          >
                            <title>{`${p.name}${p.aka ? `\n${p.aka}` : ""}${rel ? `\n${kindName(rel.kind)}${rel.disputed ? ` · ${t.treeDisputed}` : ""}${rel.note ? `\n${rel.note}` : ""}` : ""}\n${t.lineageClickHint}`}</title>
                            <rect className="tree-list-row" x={3} y={6 + i * ROW} width={W - 6} height={ROW} rx={3} />
                            <text x={10} y={6 + i * ROW + 12.5}>
                              {short(p.name, n ? 21 : 24)}
                            </text>
                            <text className={`tree-kind ${rel?.kind ?? ""}`} x={W - 8} y={6 + i * ROW + 12.5} textAnchor="end">
                              {n ? `${n} · ` : ""}
                              {rel?.disputed ? "? " : ""}
                              {kind}
                            </text>
                          </g>
                        );
                      })}
                    </g>
                  ))}
                  {graph.nodes.map((n) => {
                    const rel = graph.relOf.get(n.id);
                    return (
                      <g
                        key={n.id}
                        data-ctx="person"
                        data-id={n.id}
                        className={`tree-node lin-node${!pp && n.gen === 0 ? " lit-self" : ""}${pp && n.gen <= ppSteps ? " pp-step" : ""}${rel?.disputed ? " doubtful" : ""}`}
                        transform={`translate(${n.x},${n.y})`}
                        onClick={(e) => e.detail === 1 && (pp || n.id !== center) && toPerson(n.id)}
                        onDoubleClick={() => onPerson(n.id)}
                      >
                        <title>{`${n.p.name}${n.p.aka ? `\n${n.p.aka}` : ""}\n${t.lineageClickHint}`}</title>
                        <rect width={W} height={H} rx={6} />
                        <text x={10} y={17}>
                          {short(n.p.name, 26)}
                        </text>
                        <text className="lin-sub" x={10} y={32}>
                          {pp
                            ? rel
                              ? (rel.list ? t.lineagePpListShort : kindShort(rel.kind)) + (rel.disputed ? " · ?" : "")
                              : ""
                            : rel
                              ? kindShort(rel.kind) + (rel.disputed ? " · ?" : "") + (n.gen === 0 ? ` · ${genLabel(0)}` : "")
                              : n.gen === 0
                                ? genLabel(0)
                                : ""}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
              {/* the margin: the paramparā chosen, and the notes and doubts of the lines drawn, as the sources give them */}
              {(pp || graph.notes.length > 0) && (
              <aside className="lin-margin">
                {pp && (
                  <p className="small lin-pp-about">
                    {pp.about[lang]}
                    {pp.source && <span className="muted"> — {pp.source}</span>}
                  </p>
                )}
                {graph.notes.length > 0 && <div className="lin-margin-title">{t.lineageMargin}</div>}
                {graph.notes.map(({ n, rel }) => (
                  <div key={n} className={`lin-margin-item${hot === n ? " hot" : ""}`} onMouseEnter={() => setHot(n)} onMouseLeave={() => setHot(null)}>
                    <span className={`lin-num${rel.disputed ? " disputed" : ""}`}>{n}</span>
                    <div>
                      <div className="small">
                        <button className="link-btn" onClick={() => toPerson(rel.from)}>
                          {byId.get(rel.from)?.name}
                        </button>{" "}
                        →{" "}
                        <button className="link-btn" onClick={() => toPerson(rel.to)}>
                          {byId.get(rel.to)?.name}
                        </button>
                      </div>
                      <div className="muted small">
                        {kindName(rel.kind)}
                        {rel.disputed && <b className="lin-doubt"> · {t.treeDisputed}</b>}
                      </div>
                      {rel.note && <div className="small">{rel.note}</div>}
                    </div>
                  </div>
                ))}
              </aside>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
