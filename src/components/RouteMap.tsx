// The map of a parikramā (29-12-2026): its path over the topographic map or the satellite, with its stops numbered. The wheel comes closer to where
// the pointer is, and dragging moves it. Without internet, the path and the stops are still there, on a plain ground.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Maximize, Minus, Plus } from "lucide-react";
import type { T } from "../i18n";
import type { Point, Stop } from "../parikramas";
import { tileUrl, useMapLook, worldX, worldY } from "../tiles";
import { type Piece, useMapNames, useTopoPicture } from "../topo";
import { mapNamesThatFit } from "../topo/fit";
import { LookButtons } from "./LookButtons";

/** the middle of what is seen (parts of the world, 0 to 1) and how close it is, as the pictures count it */
interface View {
  x: number;
  y: number;
  z: number;
}
/** the satellite pictures of these places go no further; the topographic map is drawn at any zoom */
const CLOSEST = { sat: 18, topo: 20 };
/** how close it comes to a stop that is chosen in the list */
const CLOSE = 16;
const TILE = 256;
/** the size of a stop with its number, and of its name */
const DOT = 21;
const NAME = 15;
/** what is over the map: its buttons (from the right, down to), and the line of its credit (each letter, and how high it is) */
const BUTTONS = [56, 132];
const CREDIT = [5.6, 26];
/** (and the two buttons of how it is seen, from the left) */
const LOOKS = [170, 44];

type Rect = [left: number, top: number, right: number, bottom: number];
const meets = (a: Rect, l: Rect[]) => l.some((b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]);

/** a day whose path is to be seen whole (another one each time it is asked for) */
export interface Fit {
  day: number;
}
interface Props {
  t: T;
  /** the path of each day */
  paths: Point[][];
  stops: Stop[];
  /** the number of the stop that is chosen */
  on: number;
  fit: Fit | null;
  onPick: (n: number) => void;
  credit: string;
}

/** One square of the map. */
function Picture({ topo, piece, style }: { topo: boolean; piece: Piece; style: React.CSSProperties }) {
  const drawn = useTopoPicture(topo, piece);
  const src = topo ? drawn : tileUrl(piece.z, piece.x, piece.y);
  return src ? <img src={src} alt="" draggable={false} style={style} onError={(e) => (e.currentTarget.style.visibility = "hidden")} /> : null;
}

export function RouteMap({ t, paths, stops, on, fit, onPick, credit }: Props) {
  const [chosen, setLook] = useMapLook();
  const look = chosen === "sat" ? "sat" : "topo"; // (the plain drawing of the big map says nothing this close)
  const box = useRef<HTMLDivElement>(null);
  const [[w, h], setSize] = useState<[number, number]>([0, 0]);
  const [view, setView] = useState<View | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = box.current!;
    const read = () => setSize([el.clientWidth, el.clientHeight]);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ---- all the path in sight
  const lines = useMemo(() => paths.map((path) => path.map(([la, lo]) => [worldX(lo), worldY(la)] as const)), [paths]);
  /** (that of one day, or of all) */
  const whole = (day?: number): View | null => {
    if (!w || !h) return null;
    const line = day ? lines[day - 1] : lines.flat();
    const xs = line.map((p) => p[0]), ys = line.map((p) => p[1]);
    const [l, r, u, d] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    return { x: (l + r) / 2, y: (u + d) / 2, z: Math.log2(Math.min((w - 50) / (r - l), (h - 60) / (d - u)) / TILE) };
  };
  // (until it is moved, all of it, whatever the size of the window)
  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current || !view) setView(whole());
  }, [w, h]); // eslint-disable-line react-hooks/exhaustive-deps

  const scale = view ? TILE * 2 ** view.z : 1;
  const px = (x: number) => (x - (view?.x ?? 0)) * scale + w / 2;
  const py = (y: number) => (y - (view?.y ?? 0)) * scale + h / 2;
  // (a short path fills the map with the last pictures: it can still come closer, for its stops to have room)
  const closest = Math.max(CLOSEST[look] + 0.6, (whole()?.z ?? 0) + 2);
  const kept = (v: View): View => ({ ...v, z: Math.min(closest, Math.max(9, v.z)) });
  /** closer or farther, with that point of the screen staying where it is */
  const zoom = (by: number, cx = w / 2, cy = h / 2) => {
    moved.current = true;
    setView((v) => {
      if (!v) return v;
      const next = kept({ ...v, z: v.z + by });
      const k = 1 / (TILE * 2 ** v.z) - 1 / (TILE * 2 ** next.z);
      return { ...next, x: v.x + (cx - w / 2) * k, y: v.y + (cy - h / 2) * k };
    });
  };

  // ---- a stop chosen in the list: the map goes to it (one that is chosen on the map is already in sight)
  const mine = useRef(false);
  const last = useRef(on);
  useEffect(() => {
    if (last.current === on) return;
    last.current = on;
    if (mine.current) return void (mine.current = false);
    const at = stops[on]?.point;
    if (!at) return;
    moved.current = true;
    setView((v) => (v ? { x: worldX(at[1]), y: worldY(at[0]), z: Math.max(v.z, CLOSE) } : v));
  }, [on]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const v = fit && whole(fit.day);
    if (!v) return;
    moved.current = true;
    setView(v);
  }, [fit]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- the wheel (React's own does not let the page be held still) and the hand
  const wheel = useRef<(e: WheelEvent) => void>(() => {});
  wheel.current = (e) => {
    e.preventDefault();
    const r = box.current!.getBoundingClientRect();
    zoom(e.deltaY < 0 ? 0.4 : -0.4, e.clientX - r.left, e.clientY - r.top);
  };
  useEffect(() => {
    const el = box.current!;
    const f = (e: WheelEvent) => wheel.current(e);
    el.addEventListener("wheel", f, { passive: false });
    return () => el.removeEventListener("wheel", f);
  }, []);
  const drag = useRef<{ x: number; y: number; from: View; moved: boolean } | null>(null);
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    if (!d.moved) e.currentTarget.setPointerCapture(e.pointerId);
    d.moved = moved.current = true;
    setView({ ...d.from, x: d.from.x - dx / scale, y: d.from.y - dy / scale });
  };
  const closer = (e: React.MouseEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    zoom(1, e.clientX - r.left, e.clientY - r.top);
  };
  // (the click that comes after a drag chooses nothing)
  const drop = () => void window.setTimeout(() => (drag.current = null), 0);
  const pick = (n: number) => {
    if (drag.current?.moved || n === on) return;
    mine.current = true;
    onPick(n);
  };

  // ---- the pictures, once it stops moving; a coarse layer under them, so that there is something while they come
  const [still, setStill] = useState<View | null>(null);
  useEffect(() => {
    const id = window.setTimeout(() => setStill(view), still ? 120 : 0);
    return () => window.clearTimeout(id);
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps
  const tiles = useMemo(() => {
    if (!still || !w || !h) return [];
    const layer = (z: number) => {
      const n = 2 ** z, half = [w / 2 / (TILE * 2 ** still.z), h / 2 / (TILE * 2 ** still.z)];
      const out: { z: number; x: number; y: number }[] = [];
      for (let y = Math.floor((still.y - half[1]) * n); y <= Math.floor((still.y + half[1]) * n); y++) for (let x = Math.floor((still.x - half[0]) * n); x <= Math.floor((still.x + half[0]) * n); x++) out.push({ z, x, y });
      return out;
    };
    const z = Math.min(CLOSEST[look], Math.max(4, Math.round(still.z)));
    return [...layer(z - 3), ...layer(z)];
  }, [still, w, h, look]);

  // ---- the stops: the chosen one first, and the ones that would be over another only as a dot until there is room
  const says = look === "sat" ? `Esri, Maxar · ${credit}` : `${credit} · Copernicus`;
  const dots: Rect[] = [];
  // (no name goes under the buttons or the credit)
  const names: Rect[] = [[0, 0, LOOKS[0], LOOKS[1]], [w - BUTTONS[0], 0, w, BUTTONS[1]], [w - says.length * CREDIT[0] - 24, h - CREDIT[1], w, h]];
  // (of several days, that of the stop that is chosen before the others)
  const day = stops[on]?.day;
  const today = (s: Stop) => !day || !s.day || s.day === day;
  const order = [...stops].filter((s) => s.point).sort((a, b) => Number(b.n === on) - Number(a.n === on) || Number(b.n === hover) - Number(a.n === hover) || Number(today(b)) - Number(today(a)) || Number(!!a.off) - Number(!!b.off) || a.n - b.n);
  const drawn = order.map((s) => {
    const x = px(worldX(s.point![1])), y = py(worldY(s.point![0]));
    const r: Rect = [x - DOT / 2, y - DOT / 2, x + DOT / 2, y + DOT / 2];
    const big = s.n === on || s.n === hover || !meets(r, dots);
    if (big) dots.push(r);
    return { s, x, y, big };
  });
  const named = drawn.map((d) => {
    const { s, x, y, big } = d;
    const wide = s.name.length * 7.1 + 6;
    const right: Rect = [x + DOT / 2 + 2, y - NAME / 2, x + DOT / 2 + 2 + wide, y + NAME / 2];
    const left: Rect = [x - DOT / 2 - 2 - wide, y - NAME / 2, x - DOT / 2 - 2, y + NAME / 2];
    const must = s.n === on || s.n === hover;
    const free = (r: Rect) => r[0] > 2 && r[2] < w - 2 && !meets(r, names) && !meets(r, dots);
    const at = !big ? null : free(right) ? right : free(left) ? left : must ? (right[2] < w ? right : left) : null;
    if (at) names.push(at);
    return { ...d, name: at && { x: at === right ? at[0] : at[2], end: at === left } };
  });
  // (then, the names of the map itself, where there is room: villages, kuṇḍas, temples)
  const close = tiles[tiles.length - 1]?.z;
  const mapNames = useMapNames(useMemo(() => (look === "topo" ? tiles.filter((p) => p.z === close) : []), [tiles, look])); // eslint-disable-line react-hooks/exhaustive-deps
  // (nor under the path: a dot of it every few steps)
  const path: Rect[] = [];
  for (const line of lines)
    for (let i = 1; i < line.length; i++) {
      const [x0, y0, x1, y1] = [px(line[i - 1][0]), py(line[i - 1][1]), px(line[i][0]), py(line[i][1])];
      if (Math.max(x0, x1) < 0 || Math.max(y0, y1) < 0 || Math.min(x0, x1) > w || Math.min(y0, y1) > h) continue;
      const steps = Math.min(60, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 14));
      for (let k = 0; k <= steps; k++) path.push([x0 + ((x1 - x0) * k) / steps - 4, y0 + ((y1 - y0) * k) / steps - 4, x0 + ((x1 - x0) * k) / steps + 4, y0 + ((y1 - y0) * k) / steps + 4]);
    }
  const said = mapNamesThatFit(mapNames, (n) => [px(worldX(n.lon)), py(worldY(n.lat))], [w, h], [...names, ...dots, ...path], drawn.map((d) => ({ text: d.s.name, x: d.x, y: d.y })));

  return (
    <div className={`route-map ${look}`} ref={box} onPointerDown={(e) => e.button === 0 && view && (drag.current = { x: e.clientX, y: e.clientY, from: view, moved: false })} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop} onDoubleClick={closer}>
      {view &&
        tiles.map(({ z, x, y }) => {
          const side = scale / 2 ** z;
          return <Picture key={`${look}/${z}/${x}/${y}`} topo={look === "topo"} piece={{ z, x, y }} style={{ left: px(x / 2 ** z), top: py(y / 2 ** z), width: side + 0.6, height: side + 0.6 }} />;
        })}
      {view && (
        <svg width={w} height={h}>
          {said.map((m) => (
            <text key={`${m.text}${m.x}${m.y}`} className={`map-name ${m.kind}`} x={m.x} y={m.y} textAnchor="middle" fontSize={m.size} strokeWidth={3}>
              {m.text}
            </text>
          ))}
          {lines
            .map((line, i) => ({ i, other: !!day && day !== i + 1, points: line.map(([x, y]) => `${px(x).toFixed(1)},${py(y).toFixed(1)}`).join(" ") }))
            .sort((a, b) => Number(b.other) - Number(a.other))
            .flatMap(({ i, other, points }) => ["under", "over"].map((k) => <polyline key={`${i}${k}`} className={`route-path ${k}${other ? " other" : ""}`} points={points} />))}
          {/* (the chosen one is drawn last, over the others) */}
          {[...named].reverse().map(({ s, x, y, big, name }) => (
            <g key={s.n} className={`route-stop${s.n === on ? " on" : ""}${s.off ? " off" : ""}${big ? "" : " small"}${today(s) ? "" : " other"}`} onClick={() => pick(s.n)} onPointerEnter={() => setHover(s.n)} onPointerLeave={() => setHover((v) => (v === s.n ? null : v))}>
              <circle cx={x} cy={y} r={big ? DOT / 2 : 4.5} />
              {big && (
                <text className="n" x={x} y={y}>
                  {s.n || "★"}
                </text>
              )}
              {name && (
                <text className="name" x={name.x} y={y} textAnchor={name.end ? "end" : "start"}>
                  {s.name}
                </text>
              )}
              <title>{s.name}</title>
            </g>
          ))}
        </svg>
      )}
      <div className="map-looks" onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
        <LookButtons t={t} look={look} onLook={setLook} />
      </div>
      <div className="map-zoom" onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
        <button className="icon-btn" title={t.mapZoomIn} onClick={() => zoom(1)}>
          <Plus size={16} />
        </button>
        <button className="icon-btn" title={t.mapZoomOut} onClick={() => zoom(-1)}>
          <Minus size={16} />
        </button>
        <button className="icon-btn" title={t.parikrama.whole} onClick={() => ((moved.current = false), setView(whole()))}>
          <Maximize size={15} />
        </button>
      </div>
      <div className="map-credit">{says}</div>
    </div>
  );
}
