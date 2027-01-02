// node al.mjs <vol> <page…>: the lines of a page with their height in %
import { pageOf } from "file:///O:/Whispers/Bio-DataBase/scripts/datos/taller/harmonist-paginas.mjs";
const [vol, ...ps] = process.argv.slice(2);
for (const p of ps) { const g = pageOf(+vol, +p); console.log("== " + p, Object.keys(g).join(","));
  const rows = []; for (const w of g.words) { const y = w.y ?? w.top ?? w[1]; const r = rows.find((r) => Math.abs(r.y - y) < (g.h ? g.h * 0.006 : 0.006)); if (r) r.w.push(w); else rows.push({ y, w: [w] }); }
  console.log(JSON.stringify(g.words[0])); for (const r of rows.sort((a, b) => a.y - b.y)) console.log((g.h ? 100 * r.y / g.h : 100 * r.y).toFixed(1), r.w.map((w) => w.t ?? w.text ?? w.s ?? w[4]).join(" ").slice(0, 110)); }
