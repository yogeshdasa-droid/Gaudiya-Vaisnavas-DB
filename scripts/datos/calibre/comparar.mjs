import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
const CAL = "O:/Gaudiya Vaisnavas DB/Biblioteca/Whisper Library"; // desde el 07-12-2026 (antes en E:)
const db = new DatabaseSync(process.env.APPDATA + "/com.whispers.biodata/biodata.db", { readOnly: true });
const src = new Set(db.prepare("select source from docs where source like 'calibre:%' and deleted is null").all().map(r=>r.source));
const fold = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g," and ").replace(/[^a-z0-9]+/g," ").replace(/\b(the|a|an|of|and|sri|srila|srimad|by)\b/g," ").replace(/\s+/g," ").trim();
const titles = new Set(db.prepare("select title from docs where deleted is null").all().map(r=>fold(r.title)));
const cal = new DatabaseSync(CAL + "/metadata.db", { readOnly: true });
const books = cal.prepare("select b.id,b.title,b.path,(select group_concat(format) from data d where d.book=b.id) fmts from books b").all();
let tot={c:0,t:0,f:0}; const rows={};
for (const b of books) {
  const a = b.path.split("/")[0]; rows[a] ??= {n:0,c:0,t:0,f:[]}; const r=rows[a]; r.n++;
  if (src.has("calibre:"+b.id)) { r.c++; tot.c++; } else if (titles.has(fold(b.title))) { r.t++; tot.t++; } else { r.f.push(`${b.title} [${b.fmts}]`); tot.f++; }
}
console.log("Calibre:", books.length, "carpetas:", Object.keys(rows).length, "| cargados:", tot.c, "| ya estaban con el mismo título:", tot.t, "| faltan:", tot.f);
for (const [a,r] of Object.entries(rows).sort((x,y)=>y[1].f.length-x[1].f.length)) if (r.f.length) console.log(`${a}: ${r.n} libros, faltan ${r.f.length}`);
fs.writeFileSync(process.argv[2], Object.entries(rows).filter(([a,r])=>r.f.length).map(([a,r])=>`## ${a}\n`+r.f.map(x=>"- "+x).join("\n")).join("\n\n"));
