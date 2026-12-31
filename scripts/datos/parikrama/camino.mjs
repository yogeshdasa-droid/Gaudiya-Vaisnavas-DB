import fs from "node:fs";
const px = (la, lo, z, W, H) => { const s = (256 * 2 ** z) / 360, c = Math.cos((la * Math.PI) / 180); return ([x, y]) => [la - (y - H / 2) / (s / c), lo + (x - W / 2) / s]; };
const canal = px(27.6640, 77.2520, 16, 1000, 1100), kal = px(27.6745, 77.2625, 17, 1000, 800);
const hand = { k: [
  [[27.65165, 77.24435], ...[[175, 1095], [215, 932], [270, 825], [320, 705], [368, 600], [375, 500], [385, 380], [410, 310], [465, 225], [515, 185], [580, 155], [700, 122], [800, 95], [890, 68]].map(canal), [27.67378, 77.26205]],
  [[27.6749, 77.2619], ...[[485, 300], [510, 180], [575, 35], [600, 55], [650, 140], [700, 260], [722, 335], [745, 320], [765, 262], [790, 255], [825, 252], [870, 295], [940, 305], [990, 320]].map(kal), [27.67526, 77.26786]],
], v: [] };
const M = 111200, km = (a, b) => Math.hypot((a[0] - b[0]) * M, (a[1] - b[1]) * M * Math.cos((a[0] * Math.PI) / 180));
function graph(file, extra) {
  const N = new Map(), key = (p) => p[0].toFixed(6) + "," + p[1].toFixed(6);
  const link = (a, b, w = 1) => { for (const [x, y] of [[a, b], [b, a]]) { if (!N.has(key(x))) N.set(key(x), { p: x, to: [] }); N.get(key(x)).to.push([key(y), km(x, y) * w]); } };
  for (const e of JSON.parse(fs.readFileSync(file)).elements) for (let i = 1; i < e.geometry.length; i++) link([e.geometry[i - 1].lat, e.geometry[i - 1].lon], [e.geometry[i].lat, e.geometry[i].lon]);
  const base = [...N.values()].map((n) => n.p);
  for (const w of extra) { for (let i = 1; i < w.length; i++) link(w[i - 1], w[i]); for (const end of [w[0], w.at(-1), ...w]) { const near = base.map((p) => [km(p, end), p]).sort((a, b) => a[0] - b[0])[0]; if (near[0] < 25 || end === w[0] || end === w.at(-1)) link(end, near[1]); } }
  return { N, key };
}
function go({ N, key }, a, b) {
  const near = (q) => [...N.values()].map((n) => [km(n.p, q), key(n.p)]).sort((x, y) => x[0] - y[0])[0];
  const [da, s] = near(a), [db, t] = near(b); const D = new Map([[s, 0]]), P = new Map(), done = new Set();
  for (;;) { let u = null, best = 1e18; for (const [k, d] of D) if (!done.has(k) && d < best) { best = d; u = k; } if (u === null || u === t) break; done.add(u); for (const [v, w] of N.get(u).to) if (best + w < (D.get(v) ?? 1e18)) { D.set(v, best + w); P.set(v, u); } }
  const r = []; for (let k = t; k; k = P.get(k)) r.unshift(N.get(k).p); return { r, d: D.get(t), da, db };
}
const thin = (l, m) => { if (l.length < 3) return l; const [a, b] = [l[0], l.at(-1)], K = Math.cos((a[0] * Math.PI) / 180); let far = 0, at = 0; for (let i = 1; i < l.length - 1; i++) { const [x, y] = [(l[i][1] - a[1]) * K * M, (l[i][0] - a[0]) * M], [X, Y] = [(b[1] - a[1]) * K * M, (b[0] - a[0]) * M], L = X * X + Y * Y, t = L ? Math.max(0, Math.min(1, (x * X + y * Y) / L)) : 0, d = Math.hypot(x - t * X, y - t * Y); if (d > far) { far = d; at = i; } } return far > m ? [...thin(l.slice(0, at + 1), m).slice(0, -1), ...thin(l.slice(at), m)] : [a, b]; };
const out = {};
for (const [n, file, way] of [
  ["v", "osm-caminos-v.json", [["pueblo", 27.6490, 77.3752], ["vrsabhanu", 27.64883, 77.37966], ["vrsabhanu este", 27.6491, 77.3798], ["entrada khor", 27.64648, 77.37376], ["khor", 27.64505, 77.37013], ["cikasauli", 27.64298, 77.36920], ["dohani", 27.64105, 77.36865], ["krsna-kunda", 27.64259, 77.36765], ["mayura", 27.64407, 77.36798], ["krsna-kunda2", 27.64325, 77.36702], ["mana", 27.64340, 77.36583], ["dana", 27.64655, 77.37001], ["jaipur", 27.64748, 77.37102], ["sriji", 27.64993, 77.37291], ["bajada", 27.64813, 77.37256], ["pueblo2", 27.6490, 77.3752], ["pili", 27.65330, 77.37600], ["fin", 27.6490, 77.3752]]],
  ["k", "osm-caminos-k.json", [["vimala", 27.64260, 77.27395], ["oeste", 27.6420, 77.2693], ["laboda lanka", 27.6470, 77.2685], ["gaya", 27.6477, 77.2611], ["carana", 27.64420, 77.24012], ["luk", 27.6427, 77.2416], ["angravali", 27.6517, 77.2443], ["kalavata", 27.6735, 77.2620], ["cueva", 27.6760, 77.2611], ["bhojana", 27.6761, 77.2658], ["centro", 27.6526, 77.2690], ["caurasi", 27.6512, 77.2664], ["centro2", 27.6500, 77.2688], ["kamesvara", 27.64927, 77.2756], ["dharma", 27.6475, 77.2742], ["vimala fin", 27.64260, 77.27395]]],
]) {
  const g = graph(file, hand[n]); let all = [], tot = 0;
  for (let i = 1; i < way.length; i++) { const x = go(g, way[i - 1].slice(1), way[i].slice(1)); console.log(n, way[i - 1][0], "→", way[i][0], Math.round(x.d), "m", "a", Math.round(x.db), "m del camino"); tot += x.d; all.push(...(all.length ? x.r.slice(1) : x.r)); }
  const t = thin(all, 4); console.log(n, "TOTAL km", (tot / 1000).toFixed(2), "puntos", all.length, "→", t.length); out[n] = t.map((p) => p.map((v) => v.toFixed(5)).join(",")).join(" ");
}
fs.writeFileSync("rutas.json", JSON.stringify(out, null, 1));
