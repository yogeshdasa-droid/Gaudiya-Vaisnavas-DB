// The words of the good texts of the library, and how many times each is written so: to know how a badly read word is written.
//   node vocabulario.mjs [--bd=copy.db]   → «Taller de libros\vocabulario.json» { word: times } (only reads the library)
// Only texts with real diacritics (or in plain English and Spanish) teach; never the ones that were read from a photo.
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { HOME } from "./cambia.mjs";

const o = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const db = new DatabaseSync(o("bd") ?? path.join(process.env.APPDATA, "com.whispers.biodata", "biodata.db"), { readOnly: true, timeout: 30000 });
const list = JSON.parse(fs.readFileSync(path.join(HOME, "lista.json"), "utf8"));
const photo = (id) => list[id] && list[id] !== "listo";
const q = db.prepare("SELECT text FROM sections WHERE doc_id=?"), count = new Map();
const [part, of] = (o("parte") ?? "0/1").split("/").map(Number);
for (const d of db.prepare("SELECT id, collection FROM docs WHERE deleted IS NULL").all()) {
  if (photo(d.id) || d.id % of !== part) continue;
  const t = q.all(d.id).map((s) => s.text).join("\n").normalize("NFC"), dia = (t.match(/[āīūṛṝḷṇṣśṭḍḥṁṅ]/gi) ?? []).length;
  if (dia / Math.max(1, t.length) < 0.004) continue; // «Krsna», «Radha» would teach to write without them
  for (const [w] of t.matchAll(/\p{L}[\p{L}\p{M}]+/gu)) { const l = w.toLowerCase(); if (/^[a-zāīūṛṝḷḹṇṣśṭḍḥṁṃṅñáéíóúü’]+$/.test(l)) count.set(l, (count.get(l) ?? 0) + 1); }
}
const file = path.join(HOME, `vocabulario${of > 1 ? "-" + part : ""}.json`);
fs.writeFileSync(file, JSON.stringify(Object.fromEntries([...count].filter(([, n]) => n > 1 || of > 1))));
console.log(count.size, "palabras →", file);
