// The books that the workshop read from a photo and are already in the app: their words again through «acute» and «withP» (acentos.mjs), on the
// text that the app has now. Nothing else of the book changes: not its titles, its chapters, nor a word that the list does not show.   (01-01-2027)
//   node repasa.mjs <library.db> <folder> [id,id]    writes <folder>/<id>.json of each book that changes, for ../ocr/pdfjs/cargar-uno.mjs,
//                                                     and <folder>/cambios.json: { "from → to": { id: times } }, to be looked at first
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { HOME } from "./cambia.mjs";
import { SOME_P, SPANISH, TALL_P, acute, withP } from "./acentos.mjs";

// printed with «á»: Wilson's Viṣṇu Purāṇa («Puráńa»), another one, the Garuḍa of Dutt, and the Messenger Poems (where it is the stress): so they stay
const PRINTED = new Set([6304, 6314, 6971, 6307, 6842]);
const [file, out, ids] = process.argv.slice(2);
if (!out) throw new Error("node repasa.mjs <biblioteca.db> <carpeta> [ficha,ficha]");
fs.mkdirSync(out, { recursive: true });
const db = new DatabaseSync(file, { readOnly: true }), photo = fs.readdirSync(path.join(HOME, "paginas")).filter((f) => /^\d+$/.test(f)).map(Number);
const changes = {}, WORD = /[\p{L}\p{M}]+/gu;
let books = 0, words = 0;
for (const id of ids ? ids.split(",").map(Number) : photo) {
  const doc = db.prepare("SELECT title, source FROM docs WHERE id = ? AND deleted IS NULL").get(id);
  if (!doc || PRINTED.has(id)) continue;
  let n = 0;
  const fix = (text) => {
    const now = acute(TALL_P.has(id) || SOME_P.has(id) ? withP(text, SOME_P.has(id)) : text, SPANISH.has(id));
    if (now === text) return text;
    const a = text.match(WORD), b = now.match(WORD);
    if (a.length !== b.length) throw new Error(`${id}: no son las mismas palabras`);
    a.forEach((w, i) => { if (w !== b[i]) { n++; const k = `${w} → ${b[i]}`; (changes[k] ??= {})[id] = (changes[k][id] ?? 0) + 1; } });
    return now;
  };
  const sections = db.prepare("SELECT heading, text FROM sections WHERE doc_id = ? ORDER BY ordinal").all(id).map((s) => ({ heading: fix(s.heading ?? ""), text: fix(s.text) }));
  if (!n) continue;
  books++; words += n;
  fs.writeFileSync(path.join(out, `${id}.json`), JSON.stringify({ id, title: doc.title, source: doc.source, changed: n, sections }));
}
fs.writeFileSync(path.join(out, "cambios.json"), JSON.stringify(changes, null, 1));
console.log(`${books} libros, ${words} palabras, ${Object.keys(changes).length} cambios distintos`);
