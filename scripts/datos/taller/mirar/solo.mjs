// only words added? node solo.mjs <before.db> <after.db> <folder with the json>
import fs from "node:fs"; import { DatabaseSync } from "node:sqlite";
const [a, b, dir] = process.argv.slice(2), A = new DatabaseSync(a, { readOnly: true, timeout: 30000 }), B = new DatabaseSync(b, { readOnly: true, timeout: 30000 });
const g = (d, id) => d.prepare("SELECT heading, text FROM sections WHERE doc_id=? ORDER BY ordinal").all(id), W = (t) => t.match(/[\p{L}\p{M}\p{N}]+/gu) ?? []; let more = 0, gone = 0, books = 0; const odd = [];
const same = (x, i, y, j, n) => { for (let q = 0; q < n; q++) if (x[i + q] !== y[j + q]) return false; return true; };
for (const f of fs.readdirSync(dir).filter((f) => /^\d+\.json$/.test(f))) { const id = +f.slice(0, -5), x = g(A, id), y = g(B, id); books++; if (x.length !== y.length || x.some((s, i) => s.heading !== y[i].heading)) console.log(id, "títulos", x.length, y.length, x.filter((s, i) => s.heading !== y[i]?.heading).slice(0, 3).map((s) => s.heading));
  const p = W(x.map((s) => s.text).join("\n")), q = W(y.map((s) => s.text).join("\n")); let i = 0, j = 0;
  while (i < p.length && j < q.length) { if (p[i] === q[j]) { i++; j++; continue; } let best = null; for (let sum = 1; sum < 400 && !best; sum++) for (let n = 0; n <= Math.min(sum, 40); n++) if (same(p, i + n, q, j + sum - n, 4)) { best = [n, sum - n]; break; } if (!best) { console.log(id, "se pierde en", i, p.slice(i, i + 8).join(" "), "/", q.slice(j, j + 8).join(" ")); break; } if (best[0]) { gone += best[0]; odd.push(`${id}: ${p.slice(i, i + best[0]).join(" ")} → ${q.slice(j, j + Math.min(best[1], 12)).join(" ")}`); } i += best[0]; j += best[1]; }
  more += q.length - p.length; }
console.log(`${books} libros, +${more} palabras; ${gone} palabras cambiadas en ${odd.length} sitios`); console.log(odd.filter((l) => l.split(" → ")[0].split(" ").length > 3).join("\n"));
