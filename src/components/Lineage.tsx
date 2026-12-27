// «Linaje» (Whisper, 11-11-2026): the paramparā of one person as an interactive graph — up to 5 generations of
// gurus above and up to 10 of disciples below, with the doubtful lines (disputed: long dashes and «?») and the
// notes of each line numbered in a margin, as the hagiographies tell them. Click a box: the lineage of that person;
// double click: its ficha; «+»: the gurus or disciples of that person, there and then. It always fits in the width of
// the window, in rows (lineageGraph.ts, rowLayout.ts; 24-12-2026).
import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { GitFork, Network, Pencil, UserRound } from "lucide-react";
import { isSpouse, PersonListItem } from "../api";
import { BoxName, BoxPhoto, BoxPlus, boxMeasure } from "./boxes";
import { lineWords, LIST_PHOTO, PHOTO } from "./boxText";
import { LineageLine, lineageGraph, NOTHING_OPENED, Opened, W } from "./lineageGraph";
import { paramparaById, PARAMPARAS, RelKind } from "./paramparas";
import { Lang, T } from "../i18n";
import { FavFace, useFavorites } from "./favorites";
import { HelpDot } from "./HelpDot";
import { PersonSearch } from "./PersonSearch";
import { useDrawing, useSteady, ZoomBar } from "./useDrawing";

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

/** Who is being looked at: a person, or a whole paramparā. */
export interface LineagePlace {
  id: number | null;
  pp: string | null;
}
// what was opened by hand in each lineage, while the app is open: going back finds it as it was
const openedAt = new Map<string, Opened>();

export function Lineage({
  tabs,
  t,
  lang,
  persons,
  onPerson,
  focus,
  onPlace,
  onTreePp,
  onLines,
}: {
  /** Linaje, the Tree and Vaṁśa, in place of the name of the screen */
  tabs: ReactNode;
  t: T;
  lang: Lang;
  persons: PersonListItem[];
  onPerson: (id: number) => void;
  /** «Resaltar en el árbol»: the Paramparā Tree with that paramparā lit */
  onTreePp: (id: string) => void;
  /** what is said on the line that comes to `id` from `guru`, to change it */
  onLines: (id: number, guru: number) => void;
  /** «Ver linaje» from a ficha, or a step back: that person or paramparā; n: a new request */
  focus?: LineagePlace & { n: number };
  /** someone else is being looked at: the back arrow returns to the one before */
  onPlace: (at: LineagePlace) => void;
}) {
  const byId = useMemo(() => new Map(persons.map((p) => [p.id, p])), [persons]);
  const [favorites] = useFavorites(persons);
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
  const showPp = (id: string | null) => {
    if (id === ppId) return;
    setPpIdState(id);
    store("bio.lineagePp", id ?? "");
    const p = paramparaById(id);
    if (p) setDown(p.down);
  };
  const setPp = (id: string | null) => {
    showPp(id);
    onPlace({ id: center, pp: id });
  };
  /** one person in the middle (a click on a box, a search) */
  const toPerson = (id: number) => {
    showPp(null);
    setCenter(id);
    onPlace({ id, pp: null });
  };
  const focusDone = useRef(-1);
  useEffect(() => {
    // opened from the menu: the last one looked at
    if (!focus) return onPlace({ id: center, pp: ppId });
    if (focusDone.current === focus.n) return;
    focusDone.current = focus.n;
    showPp(focus.pp);
    if (focus.id !== null) setCenter(focus.id);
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

  // ---- the graph: gurus up to `up` generations, disciples down to `down`, and what has been opened with the «+»
  const placeKey = ppId ?? String(center);
  const [openedNow, setOpenedNow] = useState({ key: "", of: NOTHING_OPENED });
  const opened = openedNow.key === placeKey ? openedNow.of : (openedAt.get(placeKey) ?? NOTHING_OPENED);
  const setOpened = (of: Opened) => {
    openedAt.set(placeKey, of);
    setOpenedNow({ key: placeKey, of });
  };
  // whether there is a drawing is known before it is made: the canvas gives the width to make it for
  const [ready, setReady] = useState(false);
  const { canvas, zoom, setZoom, pan, room, goTo, fit } = useDrawing("bio.lineageSize", ready);
  const graph = useMemo(
    () => lineageGraph({ persons, byId, center, up, down, line, pp, ppSteps, withFamily, opened, width: room, measure: boxMeasure }),
    [center, persons, byId, up, down, line, pp, ppSteps, withFamily, opened, room],
  );

  const drawn = graph !== null && (graph.nodes.length > 1 || graph.lists.length > 0 || !!pp || graph.hiddenUp.size + graph.hiddenDown.size > 0);
  useEffect(() => setReady(drawn), [drawn]);
  const whereIs = (id: number) => {
    const n = graph?.nodes.find((n) => n.id === id);
    if (n) return { x: n.x, y: n.y };
    const l = graph?.lists.find((l) => l.items.includes(id));
    return l && { x: l.x, y: l.y + l.names.find((n) => n.id === id)!.y };
  };
  const hold = useSteady(canvas, zoom, whereIs, graph);
  const toggle = (id: number, side: "up" | "down", open: boolean) => {
    hold(id);
    const [mine, shut] = [new Set(opened[side]), new Set(opened.shut)];
    if (open) (mine.add(id), side === "down" && shut.delete(id));
    else {
      mine.delete(id);
      if (side === "down") shut.add(id);
    }
    setOpened({ ...opened, [side]: mine, shut });
  };
  // a new person: in the middle of the view (a little above: there are more people below)
  useEffect(() => {
    const me = pp ? graph?.nodes.find((n) => n.gen === 1) : graph?.nodes.find((n) => n.id === center);
    if (me) goTo({ ...me, w: W }, pp ? 0.12 : 0.4);
  }, [center, ppId, graph === null]); // eslint-disable-line react-hooks/exhaustive-deps

  const [hot, setHot] = useState<number | null>(null); // a note lit from the margin
  const [over, setOver] = useState<number | null>(null); // the person under the pointer: his lines are lit
  const overBox = over === null ? null : (graph?.lists.find((l) => l.items.includes(over))?.key ?? `P${over}`);
  const short = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
  // the words beside the lines, whole: a narrow drawing is made wider for them
  type Drawn = NonNullable<typeof graph>["lines"][number];
  const numbered = (l: Drawn) => !!l.n && showNotes && (!!l.rel.note || l.rel.disputed);
  const wordAt = (l: Drawn) => ({ x: l.mx + (l.n ? 12 : 5), text: l.rel.note ? short(l.rel.note, 24) : "?" });
  const isFamilyWord = (l: Drawn) => !l.n && l.rel.kind === "family" && !!l.rel.note && !isSpouse(l.rel.note);
  const words = lineWords((graph?.lines ?? []).filter((l) => numbered(l) || isFamilyWord(l)).map(wordAt), graph?.width ?? 0, room, boxMeasure);
  const wordOf = (l: Drawn) => words.cut(wordAt(l).x, wordAt(l).text);
  const me = !pp && center !== null ? byId.get(center) : undefined;
  const genLabel = (g: number) =>
    pp ? (g <= ppSteps ? String(g) : t.lineageGenDown(g - ppSteps)) : g === 0 ? t.lineageGenSelf : g < 0 ? t.lineageGenUp(-g) : t.lineageGenDown(g);
  const kindName = (k: RelKind) => (k === "family" ? t.lineageFamily : t.treeKinds[k]);
  const kindShort = (k: RelKind) => (k === "family" ? t.lineageFamilyShort : t.treeKindShort[k]);
  // a guru who is of the family too: «dīkṣā · daughter» under the name (27-12-2026)
  const withKin = (r: { kin?: string }) => (r.kin ? ` · ${r.kin}` : "");
  // in a box of names there is no line of each one to write its word on: «family · son»
  const inBox = (r: { kin?: string; kind: RelKind; note: string }) => (r.kind === "family" && r.note ? ` · ${r.note}` : withKin(r));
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
                <GitFork size={20} /> {tabs}
              </h1>
              <PersonSearch t={t} persons={persons} onPick={toPerson} sub={(p) => (p.tree ? "" : ` · ${t.lineageNotInTree}`)} />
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
                <ZoomBar t={t} zoom={zoom} setZoom={setZoom} onFit={graph ? () => fit(words.width, graph.height) : undefined} />
                <HelpDot title={t.lineageHelp} lines={[t.lineageHint, t.lineageClickHint, t.lineageLegend]} />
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
              <label className="pick" title={t.lineageNotesHint}>
                <input type="checkbox" checked={showNotes} onChange={(e) => setShowNotes(e.target.checked)} /> {t.lineageNotes}
              </label>
              {!pp && (
                <label className="pick" title={t.lineageFamilyHint}>
                  <input type="checkbox" checked={withFamily} disabled={autoFamily} onChange={(e) => setShowFamily(e.target.checked)} /> {t.lineageFamily}
                </label>
              )}
              {me && (
                <button className="btn ghost small" onClick={() => onPerson(me.id)} title={t.lineageOpenHint}>
                  <UserRound size={14} /> {t.lineageOpen(me.name)}
                </button>
              )}
              {graph && <span className="muted small">{t.lineageCount(graph.count, lang)}</span>}
              {graph?.cut && <span className="small lin-warn">{t.lineageTooMany(graph.count)}</span>}
              {graph?.folded && (
                <span className="muted small">
                  {t.lineageFolded}{" "}
                  <button className="link-btn" onClick={() => setOpened({ ...opened, all: true })}>
                    {t.lineageOpenAll}
                  </button>
                </span>
              )}
            </div>
          </header>
          {!graph ? (
            <div className="lin-start">
              <p className="muted">{t.lineageEmpty}</p>
              {favorites.length > 0 && (
                <>
                  <h2>{t.favorites}</h2>
                  <div className="fav-grid">
                    {favorites.map((f) => (
                      <button key={f.id} className="fav-card" onClick={() => toPerson(f.id)} title={f.name}>
                        <FavFace p={f} />
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          ) : !drawn ? (
            <p className="muted">{t.lineageAlone(me?.name ?? "", line)}</p>
          ) : (
            <div className={`lin-body${pp || graph.notes.length ? "" : " alone"}`}>
              <div className="tree-canvas" ref={canvas} onMouseDown={pan}>
                <svg width={words.width * zoom} height={graph.height * zoom} viewBox={`-10 -10 ${words.width} ${graph.height}`}>
                  {/* the generations, on the left */}
                  {graph.rows.map(({ gen: g, y, h }) => (
                    <g key={`r${g}`} className={`lin-gen${g === 0 && !pp ? " self" : ""}`}>
                      <title>{genLabel(g)}</title>
                      <rect x={-6} y={y} width={3} height={h} rx={1.5} />
                      <text x={2} y={y + 13}>
                        {g === 0 && !pp ? "•" : genLabel(g)}
                      </text>
                    </g>
                  ))}
                  {graph.lines.map((l) => (
                    <path
                      key={l.key}
                      className={`tree-link ${l.rel.kind}${l.rel.kind === "family" && isSpouse(l.rel.note) ? " wed" : ""}${l.rel.disputed ? " disputed" : ""}${l.rel.list ? " pp-list" : ""}${(hot !== null && hot === l.n) || (over !== null && (l.rel.from === over || l.also === over || l.to === overBox)) ? " strong" : ""}`}
                      d={l.d}
                    >
                      <title>{`${byId.get(l.rel.from)?.name}${l.also === undefined ? "" : ` ═ ${byId.get(l.also)?.name}`} → ${byId.get(l.rel.to)?.name} · ${l.rel.list ? t.lineagePpListLine : kindName(l.rel.kind)}${withKin(l.rel)}${l.rel.disputed ? ` · ${t.treeDisputed}` : ""}${l.rel.note ? `\n${l.rel.note}` : ""}`}</title>
                    </path>
                  ))}
                  {/* a line is thin to be clicked: a wide one over it, that is not seen (not those of the lists, which are of several) */}
                  {graph.lines
                    .filter((l) => !l.rel.list && l.to === `P${l.rel.to}`)
                    .map((l) => (
                      <path key={`h${l.key}`} className="lin-hit" d={l.d} onClick={() => onLines(l.rel.to, l.rel.from)}>
                        <title>{`${byId.get(l.rel.from)?.name} → ${byId.get(l.rel.to)?.name} · ${kindName(l.rel.kind)}${withKin(l.rel)}${l.rel.disputed ? ` · ${t.treeDisputed}` : ""}${l.rel.note ? `\n${l.rel.note}` : ""}\n${t.lines.click}`}</title>
                      </path>
                    ))}
                  {/* the notes and doubts: their number (and, if wished, a short word) on the line */}
                  {graph.lines
                    .filter((l) => l.n)
                    .map((l) => (
                      <g key={`n${l.key}`} className={`lin-note${hot === l.n ? " hot" : ""}`} onMouseEnter={() => setHot(l.n!)} onMouseLeave={() => setHot(null)} onClick={() => onLines(l.rel.to, l.rel.from)}>
                        <title>{(l.rel.disputed ? `${t.treeDisputed}. ` : "") + (l.rel.note || "") + `\n${t.lines.click}`}</title>
                        <circle cx={l.mx} cy={l.my} r={8} className={l.rel.disputed ? "disputed" : ""} />
                        <text x={l.mx} y={l.my + 3.5} textAnchor="middle">
                          {l.n}
                        </text>
                        {numbered(l) && (
                          <text className={`tree-word ${l.rel.kind}${l.rel.disputed ? " disputed" : ""}`} x={wordAt(l).x} y={l.my + 3.5}>
                            {wordOf(l)}
                          </text>
                        )}
                      </g>
                    ))}
                  {/* family lines: their word («son», «daughter»…) on the line, without a number */}
                  {graph.lines
                    .filter(isFamilyWord)
                    .map((l) => (
                      <text key={`f${l.key}`} className="tree-word family" x={wordAt(l).x} y={l.my + 3.5}>
                        {wordOf(l)}
                      </text>
                    ))}
                  {/* disciples with no disciples, one under the other in a box */}
                  {graph.lists.map((l) => (
                    <g key={l.key} className="tree-list lin-list" transform={`translate(${l.x},${l.y})`}>
                      <rect width={W} height={l.h} rx={7} />
                      {l.names.map(({ id, y, h, text, sub }) => {
                        const p = byId.get(id)!;
                        const more = graph.hiddenDown.get(id);
                        const left = p.hasPhoto ? 14 + LIST_PHOTO : 10;
                        const top = y + h / 2 + 4 - (text.length - 1) * 7.25 - (sub ? 6 : 0);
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
                            onMouseEnter={() => (setOver(id), n && setHot(n))}
                            onMouseLeave={() => (setOver(null), n && setHot(null))}
                          >
                            <title>{`${p.name}${p.aka ? `\n${p.aka}` : ""}${rel ? `\n${kindName(rel.kind)}${withKin(rel)}${rel.disputed ? ` · ${t.treeDisputed}` : ""}${rel.note ? `\n${rel.note}` : ""}` : ""}\n${t.lineageClickHint}`}</title>
                            <rect className="tree-list-row" x={3} y={y} width={W - 6} height={h} rx={3} />
                            {p.hasPhoto && <BoxPhoto id={id} x={8} y={y + (h - LIST_PHOTO) / 2} size={LIST_PHOTO} />}
                            <BoxName text={text} x={left} y={top} step={14.5} />
                            {/* the number of his note, a doubt, and the kind when it is not that of the line that comes to the box */}
                            {sub && (
                              <text className={`tree-kind ${rel?.kind ?? ""}`} x={left} y={top + text.length * 14.5 - 1.5}>
                                {[n && `(${n})`, rel && (rel.kind !== l.kind || rel.disputed || inBox(rel)) && `${kind}${inBox(rel)}${rel.disputed ? " ?" : ""}`].filter(Boolean).join(" ")}
                              </text>
                            )}
                            {more && <BoxPlus n={more} open={false} x={W - 21} y={y + h / 2} title={t.lineagePlusDown(more)} onClick={() => toggle(id, "down", true)} />}
                          </g>
                        );
                      })}
                    </g>
                  ))}
                  {graph.nodes.map((n) => {
                    const rel = graph.relOf.get(n.id);
                    const [above, below] = [graph.hiddenUp.get(n.id), graph.hiddenDown.get(n.id)];
                    const left = n.p.hasPhoto ? 14 + PHOTO : 10;
                    const sub = pp
                      ? rel
                        ? (rel.list ? t.lineagePpListShort : kindShort(rel.kind)) + withKin(rel) + (rel.disputed ? " · ?" : "")
                        : ""
                      : [rel && kindShort(rel.kind) + withKin(rel) + (rel.disputed ? " · ?" : ""), n.gen === 0 && n.id === center && genLabel(0)].filter(Boolean).join(" · ");
                    // the name and what is under it, in the middle of the height
                    const top = (n.h - (n.text.length * 16 + (sub ? 14 : 0))) / 2 + 12.5;
                    return (
                      <g
                        key={n.id}
                        data-ctx="person"
                        data-id={n.id}
                        className={`tree-node lin-node${!pp && n.id === center ? " lit-self" : ""}${pp && n.gen <= ppSteps ? " pp-step" : ""}${rel?.disputed ? " doubtful" : ""}`}
                        transform={`translate(${n.x},${n.y})`}
                        onClick={(e) => e.detail === 1 && (pp || n.id !== center) && toPerson(n.id)}
                        onDoubleClick={() => onPerson(n.id)}
                        onMouseEnter={() => setOver(n.id)}
                        onMouseLeave={() => setOver(null)}
                      >
                        <title>{`${n.p.name}${n.p.aka ? `\n${n.p.aka}` : ""}\n${t.lineageClickHint}`}</title>
                        <rect width={W} height={n.h} rx={6} />
                        {n.p.hasPhoto && <BoxPhoto id={n.id} x={8} y={(n.h - PHOTO) / 2} size={PHOTO} />}
                        <BoxName text={n.text} x={left} y={top} step={16} />
                        {sub && (
                          <text className="lin-sub" x={left} y={top + n.text.length * 16 - 2}>
                            {sub}
                          </text>
                        )}
                        {/* «+»: his gurus or his disciples that are not drawn */}
                        {(above || opened.up.has(n.id)) && (
                          <BoxPlus n={above ?? 0} open={!above} x={W - 24} y={0} title={above ? t.lineagePlusUp(above) : t.lineageMinusUp} onClick={() => toggle(n.id, "up", !!above)} />
                        )}
                        {(below || graph.canShut.has(n.id)) && (
                          <BoxPlus n={below ?? 0} open={!below} x={W / 2} y={n.h} title={below ? t.lineagePlusDown(below) : t.lineageMinusDown} onClick={() => toggle(n.id, "down", !!below)} />
                        )}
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
                    <button className="icon-btn" title={t.lines.click} onClick={() => onLines(rel.to, rel.from)}>
                      <Pencil size={13} />
                    </button>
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
