// what is different between two copies of the library, row by row (read only): node compara.mjs <before.db> <after.db>   (≈ 20 s)
import { DatabaseSync } from "node:sqlite"; import { createHash } from "node:crypto";
const [a, b] = process.argv.slice(2).map((f) => new DatabaseSync(f, { readOnly: true }));
const DER = /^(sections_fts|docs_fts|persons_fts|verse_index|sqlite_|doc_chapters)/;
const names = (d) => d.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => r.name).filter((n) => !DER.test(n)).sort();
const na = names(a), nb = names(b); console.log("tablas:", na.length, "iguales:", na.join() === nb.join());
const hash = (r) => createHash("md5").update(JSON.stringify(Object.values(r), (k, v) => (v instanceof Uint8Array ? createHash("md5").update(v).digest("hex") : typeof v === "bigint" ? String(v) : v))).digest("base64");
const rows = (d, t) => { const cols = d.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name); const m = new Map();
  if (t === "sections") { for (const r of d.prepare("SELECT doc_id, ordinal, heading, text FROM sections ORDER BY doc_id, ordinal").iterate()) { const h = m.get(r.doc_id) ?? createHash("md5"); h.update(`${r.ordinal}\0${r.heading}\0${r.text}\0`); m.set(r.doc_id, h); } for (const [k, h] of m) m.set(k, h.digest("base64")); return m; }
  const sql = t === "files" ? `SELECT rowid rid, ${cols.filter((c) => c !== "data").join()}, length(data) n FROM files` : `SELECT rowid rid, * FROM ${t}`;
  let st; try { st = d.prepare(sql); } catch { st = d.prepare(`SELECT * FROM ${t}`); }
  let i = 0; for (const r of st.iterate()) m.set(r.rid ?? `${i++}`, hash(r)); return m; };
for (const t of na) { const x = rows(a, t), y = rows(b, t); const gone = [...x.keys()].filter((k) => !y.has(k)), neu = [...y.keys()].filter((k) => !x.has(k)), dif = [...x.keys()].filter((k) => y.has(k) && y.get(k) !== x.get(k));
  if (gone.length + neu.length + dif.length) console.log(`${t}: ${x.size} → ${y.size}; faltan ${gone.length} [${gone.slice(0, 6)}]; nuevas ${neu.length} [${neu.slice(0, 6)}]; distintas ${dif.length} [${dif.slice(0, 6)}]`); }
console.log("fin");
