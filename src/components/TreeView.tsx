// The Paramparā Tree: the whole Guru Paramparā drawn. It starts folded, down the main line, and opens by branches
// («+269» on a guru: his disciples); the search box goes to anyone, opening what is needed (24-12-2026). Who goes
// where: treeBranches.ts.
import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { save } from "@tauri-apps/plugin-dialog";
import { ArrowDown, ArrowRight, Download, Network } from "lucide-react";
import { api, Marks, PersonListItem, TreeKind } from "../api";
import { Lang, T } from "../i18n";
import { groupName } from "../treeGroups";
import { BoxName, BoxPhoto, BoxPlus, boxMeasure } from "./boxes";
import { lineWords, LIST_PHOTO, PHOTO } from "./boxText";
import { HelpDot } from "./HelpDot";
import { paramparaById, paramparaMembers, PARAMPARAS } from "./paramparas";
import { PersonSearch } from "./PersonSearch";
import { possibleRepeats } from "./Review";
import { branches, drawTree, startOpen, TreeBox, TreeDir, TreeLine, TreeStroke, wayTo } from "./treeBranches";
import { useDrawing, useSteady, ZoomBar } from "./useDrawing";

function stored<T extends string>(key: string, ok: readonly T[], def: T): T {
  try {
    const v = localStorage.getItem(key) as T | null;
    return v && ok.includes(v) ? v : def;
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
/** The branches open, and the ways down to those looked for (see TreeOptions). */
interface OpenTree {
  open: Set<number>;
  way: Set<number>;
}
/** Those left open the last time (null: never touched). */
function storedOpen(line: TreeLine): OpenTree | null {
  try {
    const v = JSON.parse(localStorage.getItem(`bio.treeOpen.${line}`) ?? "null") as { open: number[]; way: number[] } | null;
    return v ? { open: new Set(v.open), way: new Set(v.way) } : null;
  } catch {
    return null;
  }
}

/** The Guru Paramparā drawn: guru → disciples, top to bottom or left to right.
 *  A slider fades the dīkṣā line and brings out the śikṣā (and associate) relations. */
export function TreeView({
  tabs,
  t,
  persons,
  onPerson,
  marks,
  onMark,
  focus,
  lang,
  ppFocus,
}: {
  /** Linaje, the Tree and Vaṁśa, in place of the name of the screen */
  tabs: ReactNode;
  t: T;
  persons: PersonListItem[];
  onPerson: (id: number) => void;
  marks: Marks;
  onMark: (id: number) => void;
  /** a record to bring to the middle and light up (from its ficha); n: a new request */
  focus?: { id: number; n: number };
  lang: Lang;
  /** a paramparā to light up (from «Linaje»); n: a new request */
  ppFocus?: { id: string; n: number };
}) {
  // 0 = only the dīkṣā Paramparā … 100 = the śikṣā relations stand out
  const [mix, setMix] = useState(0);
  // records that may be repeated: their names in red, as in the panel
  const [distinct, setDistinct] = useState<[number, number][]>([]);
  useEffect(() => void api.listDistinct().then(setDistinct, () => {}), [persons]);
  const repeats = useMemo(() => possibleRepeats(persons, distinct), [persons, distinct]);
  const [line, setLineState] = useState<TreeLine>(() => stored("bio.treeLine", ["all", "diksa", "siksa"] as const, "all"));
  const setLine = (l: TreeLine) => {
    setLineState(l);
    store("bio.treeLine", l);
  };
  // (until 0.23 it was drawn left to right unless chosen otherwise: top to bottom fits in the window)
  const [dir, setDirState] = useState<TreeDir>(() => stored("bio.treeWay", ["lr", "tb"] as const, "tb"));
  const setDir = (d: TreeDir) => {
    setDirState(d);
    store("bio.treeWay", d);
  };
  const [exported, setExported] = useState("");
  const svgRef = useRef<SVGSVGElement>(null);

  // ---- the branches: which are open
  const tree = useMemo(() => branches(persons, line), [persons, line]);
  const first = useMemo((): OpenTree => ({ open: startOpen(tree), way: new Set() }), [tree]);
  const [openOf, setOpenOf] = useState<Record<TreeLine, OpenTree | null>>(() => ({ all: storedOpen("all"), diksa: storedOpen("diksa"), siksa: storedOpen("siksa") }));
  const { open, way } = openOf[line] ?? first;
  const setOpen = (of: OpenTree | null) => {
    setOpenOf((o) => ({ ...o, [line]: of }));
    store(`bio.treeOpen.${line}`, of ? JSON.stringify({ open: [...of.open], way: [...of.way] }) : "null");
  };
  const everyone = open.size > first.open.size && [...tree.size].every(([id, n]) => n === 0 || open.has(id));

  const { canvas, zoom, setZoom, pan, room, goTo, fit } = useDrawing("bio.treeSize", persons.length > 0);
  const { boxes, lines, groups, width: drawnWidth, height, at, hidden, count } = useMemo(() => drawTree(tree, { open, way, dir, width: room, measure: boxMeasure }), [tree, open, way, dir, room]);
  // another way of drawing, or another line: whoever is in the middle of the view stays in view
  const [stay, setStay] = useState<number | null>(null);
  const keepMiddle = () => {
    const el = canvas.current;
    if (!el) return;
    const [x, y] = [(el.scrollLeft + el.clientWidth / 2) / zoom, (el.scrollTop + el.clientHeight / 2) / zoom];
    const far = (id: number) => Math.hypot(at.get(id)!.x + at.get(id)!.w / 2 - x, at.get(id)!.y + at.get(id)!.h / 2 - y);
    setStay([...at.keys()].reduce((a, b) => (far(b) < far(a) ? b : a)));
  };
  useEffect(() => {
    const r = stay !== null && at.get(stay);
    if (r) goTo(r);
    else if (stay !== null) canvas.current?.scrollTo(0, 0);
    setStay(null);
  }, [dir, line]); // eslint-disable-line react-hooks/exhaustive-deps
  const hold = useSteady(canvas, zoom, (id) => at.get(id), at);
  const toggle = (id: number) => {
    hold(id);
    const all = !hidden.get(id); // all his disciples are seen: fold them, also those that came by a way of their own
    const mine = new Set((tree.kids.get(id) ?? []).map((p) => p.id));
    setOpen(all ? { open: new Set([...open].filter((x) => x !== id)), way: new Set([...way].filter((x) => !mine.has(x))) } : { open: new Set([...open, id]), way });
  };
  /** the way down to all of them, for them to be seen (true: something has been opened) */
  const uncover = (ids: number[]) => {
    const missing = ids.flatMap((id) => [id, ...wayTo(tree, id)]).filter((id) => !at.has(id));
    if (missing.length) setOpen({ open, way: new Set([...way, ...missing]) });
    return missing.length > 0;
  };

  // ---- to one person: from the search box, or «Ver en el Paramparā Tree» of a ficha. In the middle, lit up for a while
  const [lit, setLit] = useState<number | null>(null);
  const [notHere, setNotHere] = useState(false);
  const [found, setFound] = useState<{ id: number; n: number } | null>(null);
  const seek = found && (!focus || found.n > focus.n) ? found : focus;
  const seekDone = useRef(0);
  useEffect(() => {
    if (!seek || seekDone.current === seek.n) return;
    if (!tree.under.has(seek.id)) {
      if (line !== "all") return setLine("all"); // not in this line view: the whole tree
      seekDone.current = seek.n;
      setNotHere(true);
      return;
    }
    if (uncover([seek.id])) return; // its branch opens first, and then here again
    seekDone.current = seek.n;
    setNotHere(false);
    goTo(at.get(seek.id)!);
    setLit(seek.id);
    const timer = setTimeout(() => setLit(null), 6000);
    return () => clearTimeout(timer);
  }, [seek, at, line, tree]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- a paramparā lit up (13-11-2026): its people stand out, the rest of the tree fades
  const [ppId, setPpIdState] = useState<string | null>(() => {
    try {
      return paramparaById(localStorage.getItem("bio.treePp"))?.id ?? null;
    } catch {
      return null;
    }
  });
  const [ppGo, setPpGo] = useState(0); // a new paramparā chosen: go to it
  const setPp = (id: string | null) => {
    setPpIdState(id);
    store("bio.treePp", id ?? "");
    if (id) setPpGo((n) => n + 1);
  };
  const ppDone = useRef(0);
  useEffect(() => {
    if (ppFocus && ppDone.current !== ppFocus.n) {
      ppDone.current = ppFocus.n;
      if (line !== "all") setLine("all");
      setPp(ppFocus.id);
    }
  }, [ppFocus]); // eslint-disable-line react-hooks/exhaustive-deps
  const pp = paramparaById(ppId);
  const hi = useMemo(() => (pp ? paramparaMembers(pp, persons, pp.down) : null), [pp, persons]);
  const hiSet = useMemo(() => (hi ? new Set(hi.gen.keys()) : null), [hi]);
  // the view goes to the last step of the chain (or the first one drawn), with the branches of the chain open
  const ppGoDone = useRef(0);
  useEffect(() => {
    if (!pp || !hi || ppGoDone.current === ppGo || !ppGo) return;
    const chain = [...pp.steps.map((s) => s.id), ...(hi.last === undefined ? [] : [hi.last])].filter((id) => tree.under.has(id));
    if (uncover(chain)) return;
    ppGoDone.current = ppGo;
    const r = [hi.last, ...hi.gen.keys()].map((id) => id !== undefined && at.get(id)).find(Boolean);
    if (r) goTo(r);
  }, [ppGo, hi, at]); // eslint-disable-line react-hooks/exhaustive-deps

  // the śikṣā side: śikṣā / associate lines, and the records they join
  const siksa = (l: TreeStroke) => l.kind !== "diksa" && l.kind !== "family";
  const inSiksa = useMemo(() => new Set(lines.filter(siksa).flatMap((l) => [l.from, l.to])), [lines]);
  const hasSiksa = inSiksa.size > 0;
  // the slider is for the whole tree; a line view draws its own lines plainly
  const m = line === "all" ? mix / 100 : line === "siksa" ? 1 : 0;
  const diksaOpacity = 1 - 0.8 * m;
  // the other gurus' lines are always there, faint, and stand out with the slider (Whisper, 04-11)
  const siksaOpacity = hasSiksa ? 0.35 + 0.65 * Math.max(m, 0) : 0;
  const nodeOpacity = (id: number) => (line !== "all" || inSiksa.has(id) ? 1 : 1 - 0.7 * m);
  const [over, setOver] = useState<number | null>(null); // the person under the pointer: the lines are lit
  const overLine = (l: TreeStroke) => over !== null && (l.from === over || l.to === over || (!l.extra && boxes.some((b) => b.names[0].id === l.to && b.names.some((n) => n.id === over))));
  const cls = (l: TreeStroke, strong = false) =>
    `tree-link ${l.kind}${l.disputed ? " disputed" : ""}${strong || overLine(l) ? " strong" : ""}${hiSet && !(hiSet.has(l.from) && hiSet.has(l.to)) ? " pp-dim" : ""}`;
  // the word on a line: its note («Gayā 1508», «son»), or «?» when the sources disagree
  const short = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
  const word = (l: TreeStroke) => (l.note ? short(l.note, dir === "tb" ? 21 : 18) : l.disputed ? "?" : "");
  // from top to bottom they go at the right of the line: a narrow drawing is made wider for them to be read whole
  const words = lineWords(dir === "tb" ? lines.filter(word).map((l) => ({ x: l.mx + 6, text: word(l) })) : [], drawnWidth, room, boxMeasure);
  const width = words.width;
  const label = (l: TreeStroke) =>
    word(l) && (
      <text
        key={`w${l.key}`}
        className={`tree-word ${l.kind}${l.disputed ? " disputed" : ""}`}
        x={dir === "tb" ? l.mx + 6 : l.mx}
        y={dir === "tb" ? l.my + 4 : l.my - 3}
        textAnchor={dir === "tb" ? "start" : "middle"}
      >
        <title>{l.note || t.treeDisputed}</title>
        {dir === "tb" ? words.cut(l.mx + 6, word(l)) : word(l)}
      </text>
    );
  const personTitle = (p: PersonListItem, kind: TreeKind | null) => {
    const all = tree.size.get(p.id) ?? 0;
    return [
      kind ? `${p.name} · ${t.treeKinds[kind]}` : p.name,
      p.tree && groupName(p.tree.group, lang),
      all > 0 && t.treeBranch((tree.kids.get(p.id) ?? []).length, all),
      repeats.has(p.id) && t.maybeRepeated(repeats.get(p.id)!.map((x) => x.name).join(", ")),
    ]
      .filter(Boolean)
      .join("\n");
  };
  const nodeClass = (id: number) =>
    `tree-node${marks[id] ? ` mark-${marks[id]}` : ""}${repeats.has(id) ? " repeated" : ""}${lit === id ? " lit" : ""}${hiSet ? (hiSet.has(id) ? " pp-hi" : " pp-dim") : ""}`;
  const onBox = (id: number) => ({
    "data-ctx": "person",
    "data-id": id,
    opacity: nodeOpacity(id),
    onClick: (e: React.MouseEvent) => e.detail === 1 && onPerson(id),
    onDoubleClick: () => onMark(id),
    onMouseEnter: () => setOver(id),
    onMouseLeave: () => setOver(null),
  });
  /** «+12»: his disciples; «−»: folds them */
  const plus = (id: number, x: number, y: number) => {
    const n = hidden.get(id);
    if (!n && !tree.kids.has(id)) return null;
    return <BoxPlus n={n ?? 0} open={!n} x={x} y={y} title={n ? t.treePlus(n, tree.size.get(id)!) : t.lineageMinusDown} onClick={() => toggle(id)} />;
  };
  const drawOne = (n: TreeBox) => {
    const { p, text, h } = n.names[0];
    const left = p.hasPhoto ? 14 + PHOTO : 10;
    const sub = n.kind && t.treeKindShort[n.kind];
    const top = (h - (text.length * 16 + (sub ? 14 : 0))) / 2 + 12.5;
    return (
      <g key={n.key} {...onBox(p.id)} className={`${nodeClass(p.id)} lin-node`} transform={`translate(${n.x},${n.y})`}>
        <title>{personTitle(p, n.kind)}</title>
        <rect width={n.w} height={h} rx={6} />
        {p.hasPhoto && <BoxPhoto id={p.id} x={8} y={(h - PHOTO) / 2} size={PHOTO} />}
        <BoxName text={text} x={left} y={top} step={16} />
        {sub && (
          <text className="lin-sub" x={left} y={top + text.length * 16 - 2}>
            {sub}
          </text>
        )}
        {dir === "tb" ? plus(p.id, n.w / 2, h) : plus(p.id, n.w, h / 2)}
      </g>
    );
  };
  // a list of disciples, or a chain of one guru – one disciple
  const drawList = (n: TreeBox) => {
    const last = n.names[n.names.length - 1];
    return (
      <g key={n.key} className={`tree-list lin-list${n.sort === "chain" ? " chain" : ""}`} transform={`translate(${n.x},${n.y})`}>
        <rect width={n.w} height={n.h} rx={7} />
        {n.group && (
          <text className="tree-list-title" x={10} y={17}>
            {short(groupName(n.group, lang), 30)}
          </text>
        )}
        {n.names.map(({ id, p, kind, y, h, text, sub }) => {
          const left = p.hasPhoto ? 14 + LIST_PHOTO : 10;
          const top = y + h / 2 + 4 - (text.length - 1) * 7.25 - (sub ? 6 : 0);
          return (
            <g key={id} {...onBox(id)} className={`${nodeClass(id)} lin-row`}>
              <title>{personTitle(p, kind)}</title>
              <rect className="tree-list-row" x={3} y={y} width={n.w - 6} height={h} rx={3} />
              {p.hasPhoto && <BoxPhoto id={id} x={8} y={y + (h - LIST_PHOTO) / 2} size={LIST_PHOTO} />}
              <BoxName text={text} x={left} y={top} step={14.5} />
              {sub && kind && (
                <text className={`tree-kind ${kind}`} x={left} y={top + text.length * 14.5 - 1.5}>
                  {t.treeKindShort[kind]}
                </text>
              )}
              {(n.sort === "list" || (id !== last.id && hidden.has(id))) && plus(id, n.w - 21, y + h / 2)}
            </g>
          );
        })}
        {n.sort === "chain" && (dir === "tb" ? plus(last.id, n.w / 2, n.h) : plus(last.id, n.w, last.y + last.h / 2))}
      </g>
    );
  };

  /** The drawing as an .svg file: the lines and boxes with their colours written in (no app needed to open it). */
  const exportSvg = async () => {
    const svg = svgRef.current;
    if (!svg) return;
    const copy = svg.cloneNode(true) as SVGSVGElement;
    const src = svg.querySelectorAll("*");
    const dst = copy.querySelectorAll("*");
    const props = ["fill", "stroke", "stroke-width", "stroke-dasharray", "stroke-opacity", "fill-opacity", "opacity", "font-size", "font-weight", "font-style", "font-family"];
    src.forEach((el, i) => {
      const cs = getComputedStyle(el);
      const style = props.map((p) => `${p}:${cs.getPropertyValue(p)}`).join(";");
      (dst[i] as SVGElement).setAttribute("style", style);
      dst[i].removeAttribute("class");
    });
    copy.querySelectorAll("[data-app]").forEach((el) => el.remove()); // the photos and the «+»: only inside the app
    copy.setAttribute("width", String(width));
    copy.setAttribute("height", String(height));
    copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const bg = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    bg.setAttribute("x", "-10");
    bg.setAttribute("y", "-10");
    bg.setAttribute("width", String(width + 20));
    bg.setAttribute("height", String(height + 20));
    bg.setAttribute("fill", getComputedStyle(canvas.current ?? document.body).backgroundColor || "#ffffff");
    copy.insertBefore(bg, copy.firstChild);
    const text = `<?xml version="1.0" encoding="UTF-8"?>\n` + new XMLSerializer().serializeToString(copy);
    const day = new Date().toISOString().slice(0, 10);
    const path = await save({
      defaultPath: `Parampara Tree ${t.treeLine[line]} ${day}.svg`.replace(/[\\/:*?"<>|]/g, "-"),
      filters: [{ name: "SVG", extensions: ["svg"] }],
    });
    if (!path) return;
    await api.saveTreeSvg(path.toLowerCase().endsWith(".svg") ? path : path + ".svg", text);
    setExported(path);
  };

  return (
    <div className="reader">
      <div className="reader-scroll">
        <div className="tree-view tree-page lineage">
          <header className="lin-head">
            <div className="lin-line">
              <h1>
                <Network size={20} /> {tabs}
              </h1>
              <PersonSearch t={t} persons={persons} onPick={(id) => setFound({ id, n: Date.now() })} sub={(p) => (p.tree ? "" : ` · ${t.lineageNotInTree}`)} />
              <label className="lin-pick" title={t.treePpHint}>
                <span>{t.treePp}</span>
                <select value={ppId ?? ""} onChange={(e) => setPp(e.target.value || null)}>
                  <option value="">{t.treePpNone}</option>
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
              <div className="lin-zoom">
                <ZoomBar t={t} zoom={zoom} setZoom={setZoom} onFit={() => fit(width, height)} />
                <button className="icon-btn" title={`${t.treeExport}. ${t.treeExportHint}`} onClick={() => void exportSvg().catch((e) => setExported(`⚠ ${e}`))}>
                  <Download size={17} />
                </button>
                <HelpDot
                  title={t.lineageHelp}
                  lines={[t.treeViewHint, t.treeLineHint[line], t.treeDirHint[dir], line === "all" ? (hasSiksa ? t.treeSliderHint : t.treeNoLinks) : "", t.treeZoomHint, t.treeLegend].filter(Boolean)}
                />
              </div>
            </div>
            <div className="lin-line lin-opts">
              <div className="seg small tree-line">
                {(["all", "diksa", "siksa"] as TreeLine[]).map((l) => (
                  <button key={l} className={line === l ? "on" : ""} title={t.treeLineHint[l]} onClick={() => (keepMiddle(), setLine(l))}>
                    {t.treeLine[l]}
                  </button>
                ))}
              </div>
              <div className="seg small tree-dir">
                <button className={dir === "tb" ? "on" : ""} title={t.treeDirHint.tb} onClick={() => (keepMiddle(), setDir("tb"))}>
                  <ArrowDown size={14} /> {t.treeDir.tb}
                </button>
                <button className={dir === "lr" ? "on" : ""} title={t.treeDirHint.lr} onClick={() => (keepMiddle(), setDir("lr"))}>
                  <ArrowRight size={14} /> {t.treeDir.lr}
                </button>
              </div>
              {line === "all" && (
                <div className="tree-mix" title={t.treeSliderHint}>
                  <span className={mix < 50 ? "on" : ""}>{t.treeSliderDiksa}</span>
                  <input type="range" min={0} max={100} value={mix} onChange={(e) => setMix(Number(e.target.value))} />
                  <span className={mix >= 50 ? "on" : ""}>{t.treeSliderSiksa}</span>
                </div>
              )}
              {openOf[line] && (
                <button className="btn ghost small" title={t.treeFoldHint} onClick={() => (setOpen(null), canvas.current?.scrollTo(0, 0))}>
                  {t.collapseAll}
                </button>
              )}
              {!everyone && (
                <button className="btn ghost small" title={t.treeUnfoldHint} onClick={() => setOpen({ open: new Set([...tree.size].filter(([, n]) => n > 0).map(([id]) => id)), way: new Set() })}>
                  {t.expandAll}
                </button>
              )}
              <span className="muted small">{t.treeCount(count, tree.under.size, lang)}</span>
              {pp && hi && (
                <span className="muted small" title={t.treePpOn(pp.title[lang], hi.gen.size)}>
                  {t.treePpShort(hi.gen.size)}
                </span>
              )}
              {exported && <span className="muted small">{exported.startsWith("⚠") ? exported : t.treeExported(exported)}</span>}
              {notHere && <span className="small lin-warn">{t.showInTreeMissing}</span>}
            </div>
          </header>
          {boxes.length === 0 ? (
            <p className="muted">{t.paramparaEmpty}</p>
          ) : (
            <div className="lin-body alone">
              <div className="tree-canvas" ref={canvas} onMouseDown={pan}>
                <svg ref={svgRef} className={dir === "lr" ? "from-left" : ""} width={width * zoom} height={height * zoom} viewBox={`-10 -10 ${width} ${height}`}>
                  {/* the groups: a frame around their members, with the name on top */}
                  {groups.map((g, i) => (
                    <g key={i} className="tree-group">
                      <rect x={g.x} y={g.y} width={g.w} height={g.h} rx={10} />
                      <text x={g.x + 10} y={g.y + 14}>
                        {groupName(g.name, lang)}
                      </text>
                    </g>
                  ))}
                  <g opacity={line === "all" ? diksaOpacity : 1}>
                    {lines
                      .filter((l) => l.kind === "diksa" && !l.extra)
                      .map((l) => (
                        <path key={l.key} className={cls(l)} d={l.d} />
                      ))}
                  </g>
                  {/* a record placed under a śikṣā guru keeps its line always */}
                  {lines
                    .filter((l) => !l.extra && siksa(l))
                    .map((l) => (
                      <path key={l.key} className={cls(l)} d={l.d} />
                    ))}
                  {/* the other gurus: faint, brought out by the slider or by the pointer */}
                  {lines
                    .filter((l) => l.kind !== "family" && (l.extra || (siksa(l) && m > 0)))
                    .map((l) => (
                      <path key={`s${l.key}`} className={cls(l, siksa(l))} d={l.d} opacity={overLine(l) ? 1 : siksa(l) ? siksaOpacity : 0.6 * diksaOpacity} />
                    ))}
                  {/* family: a green dotted line, always */}
                  {lines
                    .filter((l) => l.kind === "family")
                    .map((l) => (
                      <path key={l.key} className={cls(l)} d={l.d} />
                    ))}
                  {boxes.map((n) => (n.sort === "one" ? drawOne(n) : drawList(n)))}
                  {/* the words on the lines, over everything */}
                  {lines.map(label)}
                </svg>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
