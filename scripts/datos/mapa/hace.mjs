// node hace.mjs <folder> <biodata-topo.db>        (31-12-2026) Makes the map that is on the PC whole, from the cut-out pieces in <folder> (LEEME.md):
//   mundo.pmtiles, india.pmtiles, zonas.pmtiles   the shapes (Protomaps, from OpenStreetMap): the world to z4, India to z8, the zones to z15
//   relieve.pmtiles                               the heights of the land (Mapterhorn, from Copernicus GLO-30): the zones, z12
// It leaves: vector (as they come), shade (the shadows of the hills: a grey picture, only where there are hills) and contour (every 10 m).
// Needs, in <folder>: npm i pmtiles sharp d3-contour
import fs from "node:fs";
import zlib from "node:zlib";
import path from "node:path";
import { createRequire } from "node:module";
import { DatabaseSync } from "node:sqlite";

const [dir, out] = process.argv.slice(2).map((p) => path.resolve(p));
const need = createRequire(dir + "/");
const { PMTiles } = need("pmtiles"), sharp = need("sharp");
const { contours } = await import("file://" + need.resolve("d3-contour").replaceAll("\\", "/"));

class Disk {
  constructor(p) { this.p = p; this.fd = fs.openSync(p); }
  getKey() { return this.p; }
  async getBytes(o, l) { const b = Buffer.alloc(l); fs.readSync(this.fd, b, 0, l, o); return { data: b.buffer.slice(b.byteOffset, b.byteOffset + l) }; }
}
/** every piece of a file: [z, x, y, where, how long] */
async function* pieces(name) {
  const file = path.join(dir, name + ".pmtiles"), pm = new PMTiles(new Disk(file)), h = await pm.getHeader(), fd = fs.openSync(file);
  const { tileIdToZxy } = need("pmtiles");
  const walk = async function* (offset, length) {
    for (const e of await pm.cache.getDirectory(pm.source, offset, length, h)) {
      if (e.runLength === 0) yield* walk(h.leafDirectoryOffset + e.offset, e.length);
      else for (let i = 0; i < e.runLength; i++) { const b = Buffer.alloc(e.length); fs.readSync(fd, b, 0, e.length, h.tileDataOffset + e.offset); yield [...tileIdToZxy(e.tileId + i), b]; }
    }
  };
  yield* walk(h.rootDirectoryOffset, h.rootDirectoryLength);
}

fs.rmSync(out, { force: true });
const db = new DatabaseSync(out);
db.exec("PRAGMA journal_mode = OFF; PRAGMA synchronous = OFF; " + ["vector", "shade", "contour"].map((t) => `CREATE TABLE ${t}(z INTEGER NOT NULL, x INTEGER NOT NULL, y INTEGER NOT NULL, data BLOB NOT NULL, PRIMARY KEY (z, x, y)) WITHOUT ROWID`).join("; "));
const put = Object.fromEntries(["vector", "shade", "contour"].map((t) => [t, db.prepare(`INSERT OR REPLACE INTO ${t} VALUES (?, ?, ?, ?)`)]));

db.exec("BEGIN");
for (const name of ["mundo", "india", "zonas"]) { let n = 0; for await (const [z, x, y, b] of pieces(name)) { put.vector.run(z, x, y, b); n++; } console.log(name, n); }

// ---- the heights: each piece with a rim of its neighbours, so that a line goes on from one to the next
const S = 512, RIM = 16, W = S + 2 * RIM, UNITS = 16384;
const raw = new Map();
for await (const [z, x, y, b] of pieces("relieve")) if (z === 12) raw.set(`${x}/${y}`, b);
const known = new Map();
const heights = async (x, y) => {
  const k = `${x}/${y}`; if (known.has(k)) return known.get(k);
  let h = null;
  if (raw.has(k)) { const { data, info } = await sharp(raw.get(k)).removeAlpha().raw().toBuffer({ resolveWithObject: true }); if (info.width !== S) throw new Error("size " + info.width); h = new Float32Array(S * S); for (let i = 0; i < h.length; i++) h[i] = data[i * 3] * 256 + data[i * 3 + 1] + data[i * 3 + 2] / 256 - 32768; }
  known.set(k, h); if (known.size > 60) known.delete(known.keys().next().value);
  return h;
};
/** (the heights see the roofs and the trees too: a little softness takes them away) */
const soften = (g, sigma) => {
  const r = Math.ceil(sigma * 2.5), k = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma * sigma))), sum = k.reduce((a, b) => a + b);
  const pass = (a, dx, dy) => { const o = new Float32Array(W * W); for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { let v = 0; for (let i = -r; i <= r; i++) v += k[i + r] * a[Math.min(W - 1, Math.max(0, y + i * dy)) * W + Math.min(W - 1, Math.max(0, x + i * dx))]; o[y * W + x] = v / sum; } return o; };
  return pass(pass(g, 1, 0), 0, 1);
};
let shades = 0, lines = 0, done = 0;
for (const k of raw.keys()) {
  const [X, Y] = k.split("/").map(Number), g = new Float32Array(W * W);
  const own = await heights(X, Y);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const h = dx || dy ? await heights(X + dx, Y + dy) : own;
    for (let y = Math.max(0, dy * S + RIM); y < Math.min(W, (dy + 1) * S + RIM); y++) for (let x = Math.max(0, dx * S + RIM); x < Math.min(W, (dx + 1) * S + RIM); x++) {
      const px = x - RIM - dx * S, py = y - RIM - dy * S;
      // (beyond the zone, the last height goes on)
      g[y * W + x] = h ? h[py * S + px] : own[Math.min(S - 1, Math.max(0, y - RIM)) * S + Math.min(S - 1, Math.max(0, x - RIM))];
    }
  }
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (Y + 0.5)) / 4096))) * 180) / Math.PI, metre = (40075016 * Math.cos((lat * Math.PI) / 180)) / 4096 / S;
  // the shadows, with the light from the north-west; in the plains there are none
  const s = soften(g, 1.1), grey = Buffer.alloc(S * S); let dark = 0;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y + RIM) * W + x + RIM, zx = ((s[i + 1] - s[i - 1]) / (2 * metre)) * 2.2, zy = ((s[i + W] - s[i - W]) / (2 * metre)) * 2.2;
    const l = (0.7071 + (0.5 * zx + 0.5 * zy)) / Math.sqrt(1 + zx * zx + zy * zy) / 0.7071;
    const v = Math.min(255, Math.max(0, Math.round(255 * Math.min(1, l + 0.06)))); grey[y * S + x] = v; if (v < 205) dark++;
  }
  if (dark > 60) { put.shade.run(12, X, Y, await sharp(grey, { raw: { width: S, height: S, channels: 1 } }).webp({ quality: 55 }).toBuffer()); shades++; }
  // the contour lines
  const c = soften(g, 2.6); let lo = Infinity, hi = -Infinity; for (const v of c) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const levels = []; for (let l = Math.ceil(lo / 10) * 10; l <= hi; l += 10) if (l > 0) levels.push(l);
  const found = [];
  for (const m of contours().size([W, W]).thresholds(levels)([...c])) for (const poly of m.coordinates) for (const ring of poly) {
    const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]);
    // (a ring as small as a house is a house)
    if (Math.max(...xs) - Math.min(...xs) < 9 && Math.max(...ys) - Math.min(...ys) < 9) continue;
    // (the ring goes round the piece along its rim: that is no line of the land)
    let run = []; const runs = [run];
    for (const [x, y] of ring) if (x <= 0.6 || y <= 0.6 || x >= W - 0.6 || y >= W - 0.6) { if (run.length) runs.push((run = [])); } else run.push([Math.round(((x - RIM) / S) * UNITS), Math.round(((y - RIM) / S) * UNITS)]);
    for (const r of runs) if (r.length > 2) { const flat = [...r[0]]; for (let i = 1; i < r.length; i++) flat.push(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); found.push([m.value, flat]); }
  }
  if (found.length) { put.contour.run(12, X, Y, zlib.gzipSync(JSON.stringify(found), { level: 9 })); lines += found.length; }
  if (++done % 200 === 0) console.log(`heights ${done}/${raw.size}`);
}
db.exec("COMMIT");
const size = (t) => (db.prepare(`SELECT COALESCE(SUM(LENGTH(data)), 0) n FROM ${t}`).get().n / 1e6).toFixed(1);
console.log(`shadows ${shades} (${size("shade")} MB) · contour lines ${lines} (${size("contour")} MB) · shapes ${size("vector")} MB`);
db.close();
