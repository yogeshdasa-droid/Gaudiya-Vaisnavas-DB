// The books that the workshop has read and are not in the app yet (it only reads).   (26-12-2026)
//   node nuevos.mjs             which ones, with their pages, and whether the user has bookmarks in them (those, looked at one by one)
//   node nuevos.mjs --fichas    only their numbers, with commas, for pone.mjs and cargar-uno.mjs
//   node nuevos.mjs <folder>    the texts that pone.mjs has left there against those of the app: words, how many are known, and the same piece of both
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const HOME = "O:/Gaudiya Vaisnavas DB/Taller de libros", rd = (f) => JSON.parse(fs.readFileSync(`${HOME}/${f}`, "utf8"));
// left as they were on purpose (#6725: The Harmonist, 77 % against 90 %; #6525, #6629: the photo loses the ends of the lines; #6842: its verses have the signs of the edition, «krīḍā|vāpyaḥ»; #6862: one page that cannot be read): the text of the app is better (#6294, song by song: cancioneros.mjs); trees, better in their PDF; the sheets of the initiation mantras
const LEFT = [6639, 6749, 7004, 7003, 6994, 6954, 6574, 6638, 6957, 6650, 7010, 7014, 6294, 6542, 6953, 6842, 6862, 6525, 6629, 6725];
// put before there was a list of them (0.29.0 and 0.30.0)
const BEFORE = [6447, 6477, 6499, 6998, 6999];
const db = new DatabaseSync(path.join(process.env.APPDATA, "com.whispers.biodata", "biodata.db"), { readOnly: true, timeout: 30000 });
const put = new Set(JSON.parse(db.prepare("SELECT value FROM meta WHERE key = 'pref:photoBooks'").get()?.value ?? "[]"));
const doc = db.prepare("SELECT title, source FROM docs WHERE id = ? AND deleted IS NULL"), secs = db.prepare("SELECT text FROM sections WHERE doc_id = ? ORDER BY ordinal"), marks = db.prepare("SELECT count(*) n FROM bookmarks WHERE doc_id = ?");
const state = rd("estado.json"), arg = process.argv[2];
// the pages that Tesseract failed on (28-12-2026: 4 in 244 books; read again, all of them went well): without them the book would lose them in the app
const failed = (id) => { const d = `${HOME}/paginas/${id}`, l = fs.existsSync(d) ? fs.readdirSync(d).filter((f) => /^\d+\.json$/.test(f) && fs.statSync(`${d}/${f}`).size < 600 && JSON.parse(fs.readFileSync(`${d}/${f}`, "utf8")).error) : []; return l.length ? ` · ¡FALTAN PÁGINAS: ${l.map((f) => +f.slice(0, 5)).join(", ")}! (borrar su .json y pasar lee.mjs otra vez)` : ""; };
const all = Object.entries(state).map(([id, b]) => ({ id: +id, ...b, doc: doc.get(+id) })).filter((b) => b.doc && !put.has(b.doc.source) && !LEFT.includes(b.id) && !BEFORE.includes(b.id));
const ready = all.filter((b) => b.done && !b.error);
if (arg === "--fichas") console.log(ready.map((b) => b.id).join());
else if (!arg) {
  for (const b of ready) console.log(`#${b.id} «${b.doc.title}» · ${b.pages} páginas · calidad ${b.quality?.toFixed(2)}${marks.get(b.id).n ? ` · ¡${marks.get(b.id).n} MARCADORES SUYOS!` : ""}${failed(b.id)}`);
  for (const b of all.filter((b) => !b.done)) console.log(`(a medias #${b.id} «${b.doc.title}»: ${b.read} de ${b.pages})`);
  console.log(`${ready.length} leídos y sin poner; puestos ${put.size + BEFORE.length}, dejados a propósito ${LEFT.length}`);
} else {
  const known = new Set(Object.keys(rd("vocabulario.json"))), piece = (s) => s.slice(Math.floor(s.length * 0.42)).slice(0, 380).replace(/\n+/g, " / ");
  const count = (s) => { const w = (s.toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? []).filter((x) => x.length > 2); return `${w.length} palabras, ${((w.filter((x) => known.has(x)).length * 100) / (w.length || 1)).toFixed(1)} % conocidas`; };
  for (const b of ready.filter((b) => fs.existsSync(`${arg}/${b.id}.json`))) {
    const was = secs.all(b.id).map((s) => s.text).join("\n"), now = JSON.parse(fs.readFileSync(`${arg}/${b.id}.json`, "utf8")).sections.map((s) => s.text).join("\n");
    console.log(`\n#${b.id} «${b.doc.title}»\n  antes: ${count(was)}\n    ${piece(was)}\n  ahora: ${count(now)}\n    ${piece(now)}`);
  }
}
