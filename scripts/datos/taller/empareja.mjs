// Two translations of the same book, in two languages, one by verses and the other in prose: which sentences are of which verses. The words that go
// together are learned from the book itself (IBM model 1), from a first try by their lengths and their names; then the best way is looked for in
// order, chapter by chapter, and it is learned again.   (1-1-2027)
//   align([{ en: [text of each verse], es: [each sentence] }, …])  →  for each chapter, [{ i, n, j, m, s }]: the verses i…i+n-1 are the sentences j…j+m-1,
//   and s says how well they go together (more than 1, well; less than 0.4, doubtful)
const plain = (t) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const name = (w) => w.replace(/ch/g, "c").replace(/sh/g, "s").replace(/w/g, "v").replace(/([a-z])\1/g, "$1").replace(/h/g, "");
const words = (t) => plain(t).match(/[a-z]+/g) ?? [];
const SHAPES = [[1, 1], [1, 2], [2, 1], [1, 3], [3, 1], [2, 2], [4, 1], [1, 4], [2, 3], [3, 2], [5, 1], [6, 1], [1, 0], [0, 1]];
const COST = [0, 1.5, 1.5, 3, 3, 3.5, 4.5, 4.5, 5, 5, 6, 7.5, 7, 7];

export function align(chapters, rounds = 5, say = () => {}) {
  const ids = [new Map(), new Map()], text = [[], []], freq = [[], []];
  const id = (k, w) => { let n = ids[k].get(w); if (n === undefined) { ids[k].set(w, (n = text[k].length)); text[k].push(w); freq[k].push(0); } freq[k][n]++; return n; };
  const C = chapters.map((c) => ({ A: c.en.map((t) => words(t).map((w) => id(0, w))), B: c.es.map((t) => words(t).map((w) => id(1, w))), la: c.en.map((t) => t.length), lb: c.es.map((t) => t.length) }));
  const total = [freq[0].reduce((a, b) => a + b, 0), freq[1].reduce((a, b) => a + b, 0)];
  const KEY = text[1].length;
  // what is written almost the same in both (names, and words of the same root)
  let T = new Map();
  const roots = new Map();
  text[1].forEach((w, b) => { if (w.length > 4) { const r = name(w).slice(0, 5); (roots.get(r) ?? roots.set(r, []).get(r)).push(b); } });
  text[0].forEach((w, a) => { if (w.length > 4) for (const b of roots.get(name(w).slice(0, 5)) ?? []) T.set(a * KEY + b, name(w) === name(text[1][b]) ? 0.6 : 0.25); });
  let out;
  for (let round = 0; round <= rounds; round++) {
    out = C.map((c) => way(c, round));
    say(round, out);
    if (round === rounds) break;
    T = learn(C, out);
  }
  return out;

  /** the best way through a chapter */
  function way(c, round) {
    const N = c.A.length, M = c.B.length, ratio = c.lb.reduce((a, b) => a + b, 0) / c.la.reduce((a, b) => a + b, 1);
    const pa = [0], pb = [0]; c.la.forEach((l) => pa.push(pa.at(-1) + l)); c.lb.forEach((l) => pb.push(pb.at(-1) + l));
    const band = round === 0 ? 0.08 : 0.05;
    // for each sentence, how much each verse says each of its words; and the other way
    const near = (i, j) => Math.abs(pa[i] / pa[N] - pb[j] / pb[M]) < band + 25 / Math.max(N, M);
    const W = new Map();
    const pair = (i, j) => {
      const k = i * M + j; let w = W.get(k); if (w) return w;
      const a = c.A[i], b = c.B[j], x = new Float64Array(b.length), y = new Float64Array(a.length);
      for (let p = 0; p < a.length; p++) for (let q = 0; q < b.length; q++) { const t = T.get(a[p] * KEY + b[q]); if (t) { x[q] += t; if (t > y[p]) y[p] = t; } }
      W.set(k, (w = [x, y])); return w;
    };
    const fit = (i, n, j, m) => {
      let la = 0, s = 0, cnt = 0;
      for (let k = i; k < i + n; k++) la += c.A[k].length;
      for (let q = j; q < j + m; q++) { const b = c.B[q]; const xs = []; for (let k = i; k < i + n; k++) xs.push(pair(k, q)[0]); for (let z = 0; z < b.length; z++) { let t = 0; for (const x of xs) t += x[z]; s += Math.max(-1.2, Math.min(5, Math.log((t / (la + 1) + 1e-5) / (freq[1][b[z]] / total[1])))); cnt++; } }
      for (let k = i; k < i + n; k++) { const a = c.A[k]; const ys = []; for (let q = j; q < j + m; q++) ys.push(pair(k, q)[1]); for (let z = 0; z < a.length; z++) { let t = 0; for (const y of ys) if (y[z] > t) t = y[z]; s += t > 0.02 ? Math.min(2, Math.log(t / 0.02) * 0.5) : -0.5; cnt++; } }
      const d = Math.log(((pb[j + m] - pb[j] + 15) / ratio + 0) / (pa[i + n] - pa[i] + 15));
      return [s - 6 * d * d, cnt];
    };
    const S = new Float64Array((N + 1) * (M + 1)).fill(-1e18), F = new Int8Array((N + 1) * (M + 1)).fill(-1), Q = new Float32Array((N + 1) * (M + 1)); S[0] = 0;
    for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
      const at = i * (M + 1) + j; if (S[at] < -1e17) continue;
      SHAPES.forEach(([n, m], k) => {
        if (i + n > N || j + m > M || !near(i + n, j + m)) return;
        let g, q = 0;
        if (n && m) { const [s, cnt] = fit(i, n, j, m); g = s - COST[k]; q = s / cnt; } else g = -COST[k] - 0.35 * (n ? c.A[i].length : c.B[j].length);
        const to = (i + n) * (M + 1) + j + m, v = S[at] + g;
        if (v > S[to]) { S[to] = v; F[to] = k; Q[to] = q; }
      });
    }
    const beads = []; let i = N, j = M;
    if (F[N * (M + 1) + M] < 0) throw new Error(`no hay camino (${N} versos, ${M} frases)`);
    while (i || j) { const at = i * (M + 1) + j, [n, m] = SHAPES[F[at]]; i -= n; j -= m; beads.push({ i, n, j, m, s: +Q[at].toFixed(2) }); }
    return beads.reverse();
  }
  function learn(C, out) {
    const pairs = [];
    C.forEach((c, k) => out[k].forEach((b) => { if (b.n && b.m) pairs.push([c.A.slice(b.i, b.i + b.n).flat(), c.B.slice(b.j, b.j + b.m).flat()]); }));
    let t = null;
    for (let it = 0; it < 5; it++) {
      const cnt = new Map(), sum = new Float64Array(text[0].length + 1), NUL = text[0].length;
      for (const [a0, b] of pairs) { const a = [...a0, NUL]; for (const w of b) { let z = 0; const p = a.map((e) => { const v = t ? t.get(e * KEY + w) ?? 0 : 1; z += v; return v; }); if (!z) continue; a.forEach((e, q) => { if (p[q]) { const v = p[q] / z; if (v < 0.002) return; cnt.set(e * KEY + w, (cnt.get(e * KEY + w) ?? 0) + v); sum[e] += v; } }); } }
      t = new Map(); for (const [k, v] of cnt) { const e = Math.floor(k / KEY), x = v / sum[e]; if (x > 0.003) t.set(k, x); }
    }
    for (const k of [...t.keys()]) if (Math.floor(k / KEY) === text[0].length) t.delete(k);
    return t;
  }
}
