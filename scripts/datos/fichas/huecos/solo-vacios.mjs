import { DatabaseSync } from "node:sqlite"; import path from "node:path";
const real = path.join(process.env.APPDATA, "com.whispers.biodata", "biodata.db");
const [a, b] = [process.argv[2], real].map((f) => new DatabaseSync(f, { readOnly: true }));
const cols = b.prepare("PRAGMA table_info(persons)").all().map((c) => c.name); const A = new Map(a.prepare("SELECT * FROM persons").all().map((r) => [r.id, r]));
const n = {}; let bad = 0; for (const r of b.prepare("SELECT * FROM persons").all()) if (!A.has(r.id)) console.log("ficha nueva", r.id, r.name); else for (const c of cols) { const x = A.get(r.id)[c], y = r[c]; if (String(x) !== String(y)) { n[c] = (n[c] ?? 0) + 1; if (!/updated|modified/.test(c) && String(x ?? "").trim()) { bad++; console.log("no estaba vacía", r.id, c, x, "→", y); } } }
console.log(n, "mal:", bad); const t = (d) => d.prepare("SELECT person_id||'|'||tag x FROM person_tags ORDER BY 1").all().map((r) => r.x).join("\n"); console.log("etiquetas iguales:", t(a) === t(b));
