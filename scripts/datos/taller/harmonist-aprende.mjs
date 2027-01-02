// what our reading writes for what the web says: how many times each word of ours is another one there
import fs from "node:fs";
const T = "file:///O:/Whispers/Bio-DataBase/scripts/datos/taller/", H = "O:/Gaudiya Vaisnavas DB/Taller de libros/harmonist/";
const { align } = await import(T + "harmonist-web.mjs"), { known } = await import(T + "harmonist-paginas.mjs");
const W = (t) => [...t.matchAll(/[\p{L}\p{N}\p{M}]+(?:['’][\p{L}]+)*/gu)].map((m) => ({ w: m[0], k: m[0].normalize("NFD").replace(/[^\p{L}\p{N}]/gu, "").toLowerCase() })).filter((x) => x.k);
const same = new Map(), other = new Map(), add = (m, k) => m.set(k, (m.get(k) ?? 0) + 1);
for (const f of fs.readdirSync(H + "con-web").filter((f) => f.endsWith(".json"))) {
  const w = JSON.parse(fs.readFileSync(H + "con-web/" + f)), o = JSON.parse(fs.readFileSync(H + "cortado/" + f));
  w.sections.forEach((s, k) => {
    if (!s.web) return;
    const a = W(o.sections[k].text), b = W(s.text), to = align(a, b);
    for (let i = 0; i < a.length; i++) {
      if (to[i] >= 0) { add(same, a[i].w.toLowerCase()); continue; }
      if (i && to[i - 1] >= 0 && to[i + 1] >= 0) { const n = to[i + 1] - to[i - 1] - 1; if (n > 0 && n < 4) add(other, a[i].w.toLowerCase() + "\t" + b.slice(to[i - 1] + 1, to[i + 1]).map((x) => x.w.toLowerCase()).join(" ")); }
    }
  });
}
const by = new Map(); for (const [k, n] of other) { const [a, b] = k.split("\t"); (by.get(a) ?? by.set(a, []).get(a)).push([b, n]); }
const near = (a, b) => { const x = a.replace(/ /g, ""), y = b.replace(/ /g, ""); if (Math.abs(x.length - y.length) > 2) return false; const d = Array.from({ length: x.length + 1 }, (_, i) => [i]); for (let j = 1; j <= y.length; j++) d[0][j] = j; for (let i = 1; i <= x.length; i++) for (let j = 1; j <= y.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1)); return d[x.length][y.length] <= (y.length < 5 ? 1 : 2); };
const out = [];
for (const [a, l] of by) {
  const all = l.reduce((n, x) => n + x[1], 0) + (same.get(a) ?? 0), [b, n] = l.sort((x, y) => y[1] - x[1])[0];
  if (/\d/.test(a + b) || !near(a, b) || n / all < 0.9) continue;
  // (seen once: only if ours is no word and the other one is well known)
  if (n > 2 || (n > 1 && known(a) < 30) || (known(a) < 3 && a.length > 4 && b.split(" ").every((w) => known(w) > 30))) out.push([a, b, n]);
}
fs.writeFileSync(H + "web/aprendido.json", JSON.stringify(Object.fromEntries(out.map(([a, b]) => [a, b]))));
out.sort((x, y) => y[2] - x[2]); console.log(out.length, "·", out.filter((x) => x[2] > 1).length, "más de una vez"); console.log(out.slice(0, 260).map(([a, b, n]) => `${a}→${b}${n > 1 ? ":" + n : ""}`).join("  ")); console.log("\nuna vez:", out.filter((x) => x[2] === 1).slice(0, 120).map(([a, b]) => `${a}→${b}`).join("  "));
