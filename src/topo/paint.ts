// How the map is drawn (31-12-2026, Whisper: «me gusta más el MAP IGN»): the colours and the signs of the topographic maps of the Spanish
// Instituto Geográfico, over the shapes of OpenStreetMap. White villages with their houses in red, woods with their little trees, blue
// kuṇḍas and canals, brown contour lines and the shadows of the hills. It is drawn again at every zoom: it never goes blurred.
import { type Layer, trace } from "./mvt";

/** What is drawn of a piece, each kind of thing in one path (in parts of the piece: 0 to 1). */
export interface Drawing {
  /** the zoom of the piece it was made from */
  z: number;
  paths: Map<Kind, Path2D>;
}
type Kind =
  | "earth" | "farm" | "barren" | "grass" | "scrub" | "wood" | "town" | "home" | "park" | "public" | "sand"
  | "water" | "river" | "canal" | "house"
  | "motorway" | "primary" | "secondary" | "tertiary" | "street" | "service" | "track" | "foot" | "steps" | "rail";

const LAND: Record<string, Kind> = {
  // (the map of the whole world has only these)
  barren: "barren", farmland: "farm", forest: "wood", grassland: "grass", scrub: "scrub", urban_area: "town",
  // the uses of the ground
  wood: "wood", residential: "home", park: "park", garden: "park", grass: "grass", meadow: "grass", recreation_ground: "park", golf_course: "park", pitch: "park", village_green: "park", nature_reserve: "park", orchard: "farm", cemetery: "park",
  school: "public", university: "public", college: "public", hospital: "public", commercial: "public", industrial: "public", railway: "public", military: "public", pedestrian: "public", pier: "public",
  beach: "sand", sand: "sand", bare_rock: "barren", quarry: "barren",
};
const LINES: Record<string, Kind> = { river: "river", canal: "canal", stream: "canal", drain: "canal", ditch: "canal" };

function roadOf(p: Record<string, unknown>): Kind | null {
  const d = String(p.kind_detail ?? "");
  switch (p.kind) {
    case "highway":
      return "motorway";
    case "major_road":
      return /^(trunk|primary)/.test(d) ? "primary" : /^secondary/.test(d) ? "secondary" : "tertiary";
    case "minor_road":
      return d === "service" ? "service" : "street";
    case "rail":
      return "rail";
    case "path":
      return d === "track" ? "track" : d === "steps" ? "steps" : "foot";
    case "other":
      return d === "living_street" ? "street" : d === "pedestrian" ? "service" : null;
    default:
      return null;
  }
}

/** The shapes of a piece as paths, ready to be drawn at any size. */
export function drawing(layers: Record<string, Layer>, z: number): Drawing {
  const paths = new Map<Kind, Path2D>();
  const add = (k: Kind, layer: Layer, geometry: number[]) => {
    let p = paths.get(k);
    if (!p) paths.set(k, (p = new Path2D()));
    const e = layer.extent, to = p;
    trace(geometry, { moveTo: (x, y) => to.moveTo(x / e, y / e), lineTo: (x, y) => to.lineTo(x / e, y / e), closePath: () => to.closePath() });
  };
  for (const [name, layer] of Object.entries(layers))
    for (const s of layer.shapes) {
      let k: Kind | null | undefined = null;
      if (s.type === 3) k = name === "earth" ? "earth" : name === "landcover" || name === "landuse" ? LAND[String(s.props.kind)] : name === "water" ? "water" : name === "buildings" ? "house" : null;
      else if (s.type === 2) k = name === "water" ? LINES[String(s.props.kind)] : name === "roads" ? roadOf(s.props) : null;
      if (k) add(k, layer, s.geometry);
    }
  return { z, paths };
}

/** the contour lines of a piece: [height, the line: where it begins and each step] in 1/16384 of it */
export type Contours = [number, number[]][];
export const contourPaths = (lines: Contours): { thin: Path2D; thick: Path2D } => {
  const thin = new Path2D(), thick = new Path2D(), U = 16384;
  for (const [height, d] of lines) {
    const p = height % 50 ? thin : thick;
    let x = d[0], y = d[1];
    p.moveTo(x / U, y / U);
    for (let i = 2; i < d.length; i += 2) p.lineTo((x += d[i]) / U, (y += d[i + 1]) / U);
  }
  return { thin, thick };
};

const FILL: [Kind, string][] = [
  ["earth", "#fdf9e9"], ["barren", "#f3ead0"], ["farm", "#f7f0d2"], ["grass", "#e6f0cd"], ["town", "#f6e6e0"], ["home", "#ffffff"], ["public", "#f6eee9"], ["sand", "#f5e8c2"], ["park", "#d9edcb"], ["scrub", "#e2edc6"], ["wood", "#c9e4c5"],
];
/** The trees of the woods and the bushes, in a square that goes on from each piece to the next. */
type Signs = Partial<Record<Kind, CanvasPattern>>;
function sign(ctx: Ctx, side: number, draw: (c: OffscreenCanvasRenderingContext2D) => void): CanvasPattern {
  const c = new OffscreenCanvas(side * 2, side * 2), g = c.getContext("2d")!;
  g.scale(2, 2);
  g.lineWidth = 0.9;
  g.lineCap = "round";
  draw(g);
  return ctx.createPattern(c, "repeat")!;
}
export type Ctx = OffscreenCanvasRenderingContext2D;
const signs = (ctx: Ctx): Signs => ({
  wood: sign(ctx, 64, (g) => {
    g.strokeStyle = "#4e9d62";
    for (const [x, y] of [[13, 18], [45, 50]]) {
      g.beginPath();
      g.moveTo(x, y - 7); g.lineTo(x - 3.2, y + 2); g.lineTo(x + 3.2, y + 2); g.closePath();
      g.moveTo(x, y + 2); g.lineTo(x, y + 5);
      g.stroke();
    }
  }),
  scrub: sign(ctx, 64, (g) => {
    g.strokeStyle = "#8fb266";
    for (const [x, y] of [[14, 14], [46, 30], [22, 50]]) {
      g.beginPath();
      g.arc(x, y, 2.2, Math.PI, 0);
      g.moveTo(x - 3.4, y); g.lineTo(x + 3.4, y);
      g.stroke();
    }
  }),
  park: sign(ctx, 64, (g) => {
    g.strokeStyle = "#6fb070";
    for (const [x, y] of [[16, 22], [48, 54]]) {
      g.beginPath();
      g.arc(x, y - 3, 2.8, 0, Math.PI * 2);
      g.moveTo(x, y - 0.2); g.lineTo(x, y + 4);
      g.stroke();
    }
  }),
});

/** the width of a road (in dots of the screen) at each zoom: at 15 so much, and half as much again with each step closer */
const wide = (at15: number, z: number, least = 0.8) => Math.max(least, at15 * 1.5 ** (z - 15));
const ROADS: { kind: Kind; from: number; at15: number; line: string; edge?: string }[] = [
  { kind: "service", from: 14, at15: 2.1, line: "#ffffff", edge: "#c98b86" },
  { kind: "street", from: 12, at15: 3.4, line: "#ffffff", edge: "#d5655f" },
  { kind: "tertiary", from: 10, at15: 4.6, line: "#ffe566", edge: "#a88a1c" },
  { kind: "secondary", from: 8, at15: 5.6, line: "#f9ab4e", edge: "#a8641a" },
  { kind: "primary", from: 6, at15: 6.6, line: "#ee6a5e", edge: "#9c2f27" },
  { kind: "motorway", from: 5, at15: 7.4, line: "#5f9fdc", edge: "#1f5a94" },
];

export interface Piece {
  z: number;
  x: number;
  y: number;
}
/** the part of a piece that a smaller one is: how many times bigger, and where it begins */
export const partOf = (t: Piece, z: number) => {
  const k = 2 ** (t.z - z);
  return { k, x: t.x / k - Math.floor(t.x / k), y: t.y / k - Math.floor(t.y / k) };
};

/** Draws one piece of the map, `side` dots wide on the screen and `sharp` times as many in the picture. */
export function paint(ctx: Ctx, side: number, sharp: number, tile: Piece, d: Drawing, land: { shade: ImageBitmap | null; contours: { thin: Path2D; thick: Path2D } | null; z: number } | null) {
  const { z } = tile, own = signs(ctx);
  /** everything after this is drawn in parts of the piece it comes from; a dot of the screen is worth `dot` */
  const frame = (from: number) => {
    const { k, x, y } = partOf(tile, from), s = side * sharp * k;
    ctx.setTransform(s, 0, 0, s, -x * s, -y * s);
    return 1 / (side * k);
  };
  const flat = () => ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
  flat();
  ctx.fillStyle = "#b5def3";
  ctx.fillRect(0, 0, side, side);
  let dot = frame(d.z);
  ctx.lineJoin = ctx.lineCap = "round";
  const line = (k: Kind, color: string, width: number, dash: number[] = []) => {
    const p = d.paths.get(k);
    if (!p) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = width * dot;
    ctx.setLineDash(dash.map((v) => v * dot));
    ctx.stroke(p);
    ctx.setLineDash([]);
  };
  for (const [k, color] of FILL) {
    const p = d.paths.get(k);
    if (!p) continue;
    ctx.fillStyle = color;
    ctx.fill(p);
    if (own[k] && z >= 14) {
      ctx.save();
      ctx.clip(p);
      flat();
      own[k].setTransform(new DOMMatrix([0.5, 0, 0, 0.5, 0, 0]));
      ctx.fillStyle = own[k];
      ctx.fillRect(0, 0, side, side);
      ctx.restore();
    }
  }
  // the hills
  if (land) {
    dot = frame(land.z);
    if (land.shade) {
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.5;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(land.shade, 0, 0, 1, 1);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
    if (land.contours && z >= 12) {
      ctx.strokeStyle = "#b98a5e";
      ctx.lineWidth = 0.7 * dot;
      if (z >= 13) ctx.stroke(land.contours.thin);
      ctx.lineWidth = 1.2 * dot;
      ctx.stroke(land.contours.thick);
    }
    dot = frame(d.z);
  }
  // the water
  const water = d.paths.get("water");
  if (water) {
    ctx.fillStyle = "#a9daf5";
    ctx.fill(water);
    if (z >= 11) line("water", "#3f8fca", z >= 14 ? 1.2 : 0.7);
  }
  line("river", "#6db7e3", wide(3, z, 1));
  if (z >= 13) line("canal", "#4b9bd3", wide(1.5, z, 0.7), z >= 14 ? [9, 3] : []);
  // the houses
  const house = d.paths.get("house");
  if (house && z >= 14) {
    ctx.fillStyle = "#f4a097";
    ctx.fill(house);
    if (z >= 15) line("house", "#d4605a", z >= 17 ? 1.1 : 0.7);
  }
  // the ways, from the smallest to the biggest: first all the edges, so that those that meet are open to each other
  if (z >= 14) line("foot", "#8a5a34", wide(1, z, 1), [5, 3]);
  if (z >= 14) line("steps", "#8a3a34", wide(2.2, z, 1.6), [1.6, 1.8]);
  if (z >= 13) line("track", "#9a6b3e", wide(1.3, z, 0.9), [9, 3]);
  const ways = ROADS.filter((r) => z >= r.from);
  for (const r of ways) if (z >= 13 && r.edge) line(r.kind, r.edge, wide(r.at15, z) + (z >= 15 ? 2 : 1.4));
  for (const r of ways) line(r.kind, z < 13 && r.line === "#ffffff" ? "#dba29d" : r.line, wide(r.at15, z));
  if (z >= 9) {
    line("rail", "#4a4a4a", wide(2.4, z, 1.2));
    if (z >= 13) {
      ctx.lineCap = "butt";
      line("rail", "#ffffff", wide(1.3, z, 0.6), [7, 7]);
      ctx.lineCap = "round";
    }
  }
}
