// node mapa.mjs <plan.json>   (30-12-2026)
// A drawn map of the book laid over the ground: where each of its numbered places is. The drawings of the Śrī Vraja-maṇḍala Parikramā are
// turned and stretched, so they are fitted (thin-plate spline) by the points that both have: corners of the ponds, crossings.
//   plan.json: { "fixed": [[x, y, lat, lon], …], "places": { "1": [x, y], … } }     x, y: pixels of the drawing
// It says how far the drawing puts each fixed point without knowing it (that is how sure the others are) and prints the places.
// One that is not seen from the satellite too says «approximate». For Rādhā-kuṇḍa: 22 fixed points, some ten metres round the ponds.
import fs from "node:fs";
const { fixed, places } = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const LAT = fixed[0][2], LON = fixed[0][3], M = 111200, K = M * Math.cos((LAT * Math.PI) / 180), S = Math.max(...fixed.flatMap((c) => [c[0], c[1]])) / 10;
const toM = (la, lo) => [(lo - LON) * K, (la - LAT) * M], toLL = ([x, y]) => [LAT + y / M, LON + x / K];
const bend = (a, b) => { const r = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2; return r ? r * Math.log(r) : 0; };
function solve(A, b) {
  const n = A.length, m = A.map((r, i) => [...r, ...b[i]]);
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let j = i; j < n; j++) if (Math.abs(m[j][i]) > Math.abs(m[p][i])) p = j;
    [m[i], m[p]] = [m[p], m[i]];
    for (let j = 0; j < n; j++) if (j !== i) { const f = m[j][i] / m[i][i]; for (let k = i; k < m[0].length; k++) m[j][k] -= f * m[i][k]; }
  }
  return m.map((r, i) => r.slice(n).map((v) => v / r[i]));
}
function fit(l) {
  const P = l.map((c) => [c[0] / S, c[1] / S]), T = l.map((c) => toM(c[2], c[3]));
  const A = P.map((p, i) => [...P.map((q, j) => (i === j ? 0.5 : bend(p, q))), 1, ...p]);
  A.push([...P.map(() => 1), 0, 0, 0], [...P.map((p) => p[0]), 0, 0, 0], [...P.map((p) => p[1]), 0, 0, 0]);
  const w = solve(A, [...T, [0, 0], [0, 0], [0, 0]]);
  return (x, y) => { const v = [...P.map((q) => bend([x / S, y / S], q)), 1, x / S, y / S]; return [0, 1].map((k) => v.reduce((s, z, i) => s + z * w[i][k], 0)); };
}
const away = (f, c) => Math.hypot(...f(c[0], c[1]).map((v, k) => v - toM(c[2], c[3])[k]));
const all = fit(fixed);
console.log("metres off, knowing it:   ", fixed.map((c) => away(all, c).toFixed(0)).join(" "));
console.log("metres off, without it:   ", fixed.map((c, i) => away(fit(fixed.filter((_, j) => j !== i)), c).toFixed(0)).join(" "));
for (const [n, [x, y]] of Object.entries(places)) console.log(n, toLL(all(x, y)).map((v) => v.toFixed(5)).join(","));
