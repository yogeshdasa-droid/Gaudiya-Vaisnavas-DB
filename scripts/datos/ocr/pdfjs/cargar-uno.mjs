// node cargar-uno.mjs <puerto> <docId> <secciones.json>        (25-12-2026) Puts the new sections [{ heading, text }] of ONE book, or
// node cargar-uno.mjs <puerto> <id,id,…> <carpeta>             of several (<carpeta>/<id>.json: { sections }, as the workshop leaves them),
// already in the library: put_book with the book's own source, so it stays the same book (number, folder, title, cover).
// node cargar-uno.mjs <puerto> nuevo <secciones.json> <carpeta en la app> <título> <origen> [portada.jpg]    a book that is not in it yet
// Those that were read from a photo (photo: true, taller/pone.mjs) are written down in the preference «photoBooks»: in the base of verses
// their slips never go before what the other books write. And if fewer than 88 % of their words are known, they go on opening in their PDF.
// The app must be open with CDP on <puerto>: 9333 the test copy ($env:BIO_DB), 9336 the installed one (a backup first).
import fs from "node:fs";
import { inApp } from "../../taller/indice.mjs";

// --igual: only words of the book change (taller/repasa.mjs): what is written of it, read from a photo or not, its EPUB, stays as it is
const same = process.argv.includes("--igual");
const [port, ids, from, dir, title, source, cover] = process.argv.slice(2).filter((a) => a !== "--igual");
const isNew = ids === "nuevo";
if (isNew && !source) throw new Error("faltan la carpeta, el título y el origen");
const read = (id) => {
  const r = JSON.parse(fs.readFileSync(fs.statSync(from).isDirectory() ? `${from}/${id}.json` : from, "utf8")), sections = (r.sections ?? r).map((s) => ({ heading: s.heading, text: s.text }));
  if (!sections.length || sections.some((s) => typeof s.text !== "string" || !s.text.trim())) throw new Error(`${id}: secciones vacías`);
  return sections;
};
const wasPhoto = (id) => { const r = fs.statSync(from).isDirectory() ? JSON.parse(fs.readFileSync(`${from}/${id}.json`, "utf8")) : {}; return r.photo ? r.quality : undefined; };
const books = isNew ? [] : ids.split(",").map((id) => [Number(id), read(id)]); // (all of them are looked at before the first one goes in)
const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((p) => p.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res) => (ws.onopen = res));
let n = 0;
const call = (expr) => new Promise((res) => {
  const k = ++n;
  const h = (m) => { const d = JSON.parse(m.data); if (d.id === k) { ws.removeEventListener("message", h); res(d.result?.result?.value); } };
  ws.addEventListener("message", h);
  ws.send(JSON.stringify({ id: k, method: "Runtime.evaluate", params: { expression: expr, awaitPromise: true, returnByValue: true } }));
});
const inv = (cmd, a) => call(`window.__TAURI_INTERNALS__.invoke(${JSON.stringify(cmd)}, ${JSON.stringify(a)}).catch((e) => ({ __err: String(e) }))`);
let bad = 0;
const photo = new Map(); // the ones read from a photo → how well
if (isNew) {
  const sections = read("nuevo");
  const r = await inv("put_book", { collection: dir.split("/")[0], dir, title, date: null, source, sections, cover: cover ?? null });
  console.log(Number.isInteger(r) ? `#${r} «${title}»: ${sections.length} secciones puestas` : `✗ ${JSON.stringify(r)}`);
  // (what comes from the web is as what was read from a photo: in the base of verses it never goes before a book)
  if (Number.isInteger(r) && source.startsWith("web:")) await inv("set_pref", { name: "photoBooks", value: JSON.stringify([...new Set([...JSON.parse((await inv("get_prefs", {}))?.photoBooks || "[]"), source])]) });
  if (Number.isInteger(r) && port === "9336") inApp(source);
  process.exit(Number.isInteger(r) ? 0 : 1);
}
let docs; // (the app may be still starting)
for (let i = 0; i < 40 && !Array.isArray(docs); i++) { docs = await inv("list_docs", {}); if (!Array.isArray(docs)) await new Promise((r) => setTimeout(r, 1000)); }
if (!Array.isArray(docs)) throw new Error(`la app no contesta: ${JSON.stringify(docs)}`);
for (const [id] of books) { const q = wasPhoto(id); if (q !== undefined) photo.set(id, q); }
const pictures = new Set(JSON.parse((await inv("get_prefs", {}))?.photoBooks || "[]"));
const live = new Set(docs.map((d) => d.id)); // (a book in the recycle bin would come out twice)
for (const [id, sections] of books) {
  if (!live.has(id)) { console.log(`✗ #${id}: está en la papelera, o no existe`); bad++; continue; }
  const d = (await inv("get_doc", { id }))?.doc;
  if (!d?.source?.startsWith("calibre:") && !d?.source?.startsWith("narayana:")) { console.log(`✗ #${id}: no es un libro de la biblioteca (${d?.title ?? "?"})`); bad++; continue; }
  const r = await inv("put_book", { collection: d.collection, dir: d.dir, title: d.title, date: d.date ?? null, source: d.source, sections, cover: null });
  if (r !== id) bad++;
  console.log(r === id ? `#${id} «${d.title}»: ${sections.length} secciones puestas` : `✗ #${id} ${JSON.stringify(r)}`);
  // its EPUB is now the text of the app: the book opens in its text
  if (same) continue;
  if (r === id && port === "9336" && !(photo.get(id) < 0.88)) inApp(d.source);
  if (r === id) (photo.has(id) ? pictures.add(d.source) : pictures.delete(d.source));
}
if (!same) await inv("set_pref", { name: "photoBooks", value: JSON.stringify([...pictures]) });
console.log(`${books.length - bad} de ${books.length}`);
ws.close();
