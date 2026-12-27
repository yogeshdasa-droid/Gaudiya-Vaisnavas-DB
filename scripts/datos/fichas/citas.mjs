// node citas.mjs [--libros=4330,5883…] <loteN.md…> <db>   — every quotation «…» of the texts has to be, word for word, in the record itself or in the books of the library
import { DatabaseSync } from "node:sqlite"; import fs from "node:fs";
const args = process.argv.slice(2).filter((a) => !a.startsWith("--libros=")); const more = (process.argv.find((a) => a.startsWith("--libros="))?.slice(9) ?? "0").replace(/[^\d,]/g, ""); const db = new DatabaseSync(args.pop(), { readOnly: true });
const flat = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
let books = null; const library = () => (books ??= db.prepare(`SELECT d.id,d.title t FROM docs d WHERE coalesce(d.deleted,'')='' AND (d.id IN (5774,5775,5776,${more}) OR d.title LIKE '%aitanya-bh%gavata%' OR d.title LIKE '%ga%odde%a%')`).all().map((d) => ({ ...d, f: flat(db.prepare("SELECT text x FROM sections WHERE doc_id=? ORDER BY ordinal").all(d.id).map((x) => x.x).join(" ")) })));
let n = 0, bad = 0;
for (const file of args) for (const part of fs.readFileSync(file, "utf8").split(/^@@ /m).slice(1)) { const id = +part.match(/^\d+/)[0]; const head = part.split("\n")[0];
  const p = db.prepare("SELECT * FROM persons WHERE id=?").get(id); const own = flat([p.notes, p.works, p.aka, p.place, ...db.prepare("SELECT s.text x FROM docs d JOIN sections s ON s.doc_id=d.id WHERE d.person_id=? AND coalesce(d.deleted,'')='' ORDER BY d.id,s.ordinal").all(id).map((x) => x.x)].join(" "));
  for (const [, q] of part.matchAll(/«([^»]+)»/g)) { const bits = q.replace(/\[[^\]]*\]/g, "…").split("…").map(flat).filter((x) => x.length > 2); n++; for (const b of bits) if (!own.includes(b) && !library().some((k) => k.f.includes(b))) { bad++; console.log(`${head}: «${q.slice(0, 160)}»`); break; } } }
console.log(`${n} citas; ${bad} sin encontrar`);
