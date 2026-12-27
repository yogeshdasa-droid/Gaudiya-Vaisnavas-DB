// The titles of the written lectures that were cut («…Of Śrīla Bhaktisiddha») or had lost their «am» and «pm» («The Fily»),
// as the lecture itself says them. node titulos-plan.mjs <biodata.db> → titulos.json: [{ id, old, title }] for titulos-pon.mjs
import { DatabaseSync } from "node:sqlite"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
const db = new DatabaseSync(process.argv[2], { readOnly: true });
const names = new Map(fs.readFileSync(`${here}/titulos.txt`, "utf8").split(/\r?\n/).filter(Boolean).map((l) => [+l.slice(0, l.indexOf(" ")), l.slice(l.indexOf(" ") + 1).trim()]));
const fold = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
// the « S » that was an apostrophe
for (const d of db.prepare("SELECT id, title FROM docs WHERE dir LIKE 'Lectures Gurudeva/%'").all())
  if (!names.has(d.id) && (/ S /.test(d.title) || / T /.test(d.title))) names.set(d.id, d.title.replace(/^[^·]+· /, "").replace(/ S /g, "'s ").replace(/\bDon T\b/g, "Don't"));
const plan = [];
for (const [id, name] of names) {
  const d = db.prepare("SELECT id, title, dir, collection FROM docs WHERE id=?").get(id);
  if (!d || !d.dir.startsWith("Lectures Gurudeva/")) { console.log("no es una charla:", id); continue; }
  const [, head, old] = d.title.match(/^(\d{4}(?:-\d\d){0,2} · )(.*)$/) ?? [];
  if (!head) { console.log("sin fecha:", id, d.title); continue; }
  if (old === name) continue;
  // the beginning has to be the same: a wrong number is seen
  const a = fold(old).slice(0, 6), b = fold(name);
  if (!b.includes(a.slice(0, 4))) console.log("mirar:", id, "|", old, "→", name);
  plan.push({ id, old: d.title, title: head + name });
}
fs.writeFileSync(`${here}/titulos.json`, JSON.stringify(plan, null, 1));
console.log(plan.length, "títulos");
