// The list by which the app finds the EPUB of each book: «indice.jsonl» in the folder of the EPUBs, a line per book,
//   {"source":"calibre:2309","file":"Bhānu Svāmī/Ujjvala-nīlamaṇi.epub","app":true}
// app: the text of the app is the one of this EPUB, so the book can be opened in its text. Without it, the EPUB has been read
// from the pictures of its pages and the app still has the old text: the book goes on opening in its PDF.
// Lines are only added: the last one of a book is the good one (library.rs, epub_of).
//   node indice.mjs   makes the list again, from what epubs.mjs and the workshop wrote down
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

export const EPUBS = "O:/Gaudiya Vaisnavas DB/EPUB";
const line = (out, source, file, app) => JSON.stringify({ source, file: path.relative(out, file).replace(/\\/g, "/"), app }) + "\n";

export function note(source, file, app, out = EPUBS) {
  fs.appendFileSync(path.join(out, "indice.jsonl"), line(out, source, file, app));
}

/** the text of a book that has gone into the app: its EPUB, if it has one, is now the same */
export function inApp(source, out = EPUBS) {
  const list = path.join(out, "indice.jsonl");
  const last = fs.existsSync(list) ? fs.readFileSync(list, "utf8").split("\n").filter((l) => l.includes(JSON.stringify(source))).at(-1) : null;
  if (last) fs.appendFileSync(list, JSON.stringify({ ...JSON.parse(last), app: true }) + "\n");
  return !!last;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const db = new DatabaseSync(path.join(process.env.APPDATA, "com.whispers.biodata", "biodata.db"), { readOnly: true, timeout: 30000 });
  const source = new Map(db.prepare("SELECT id, source FROM docs WHERE deleted IS NULL").all().map((d) => [d.id, d.source]));
  const read = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : null);
  const TEXTS = "O:/Gaudiya Vaisnavas DB/Taller de libros/textos", state = read("O:/Gaudiya Vaisnavas DB/Taller de libros/estado.json") ?? {};
  // the texts that went into the app since then (inApp)
  const list = path.join(EPUBS, "indice.jsonl"), was = new Map((fs.existsSync(list) ? fs.readFileSync(list, "utf8").split("\n").filter(Boolean) : []).map((l) => JSON.parse(l)).map((l) => [l.source, l.app]));
  const rows = [
    ...fs.readdirSync(EPUBS).filter((f) => /^\.hechos-\d+\.json$/.test(f)).flatMap((f) => read(path.join(EPUBS, f)).map((r) => [r.id, r.file, true])),
    ...fs.readdirSync(TEXTS).filter((f) => /^\d+\.json$/.test(f)).map((f) => read(path.join(TEXTS, f))).map((r) => [r.id, r.epub ?? state[r.id]?.epub, !!was.get(r.source)]),
  ].filter(([id, file]) => source.has(id) && file && fs.existsSync(file));
  fs.writeFileSync(list + ".x", rows.map(([id, file, app]) => line(EPUBS, source.get(id), file, app)).join(""));
  fs.renameSync(list + ".x", list);
  console.log(`${rows.length} EPUB en la lista`);
}
