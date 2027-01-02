// the running titles of a volume, page by page, only where they change: node corrido.mjs <vol>
import { linesOf, pageOf } from "file:///O:/Whispers/Bio-DataBase/scripts/datos/taller/harmonist-paginas.mjs"; import fs from "node:fs";
const v = process.argv[2], n = fs.readdirSync(`O:/Gaudiya Vaisnavas DB/Taller de libros/harmonist/paginas/${v}`).filter((f) => /^\d+\.json$/.test(f)).length; const out = [];
for (let p = 1; p <= n; p++) { const q = pageOf(v, p); if (!q) { out.push(`${p} —`); continue; } const all = linesOf(q.all ?? q.words, q.tall).filter((l) => l.y < q.H * 0.12).map((l) => l.text).join(" ~ "); out.push(`${p} ${all.slice(0, 70)}`); }
console.log(out.join("\n"));
