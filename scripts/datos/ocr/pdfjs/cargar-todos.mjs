// node cargar-todos.mjs [puerto] [--hacer] [--solo=docId,…]   (21-12-2026) Phase B of convertir-todos.mjs.
// Puts into the app every «ok» book of «O:/CHECK PDFS/estructura/<docId>.json»: put_book with the book's own
// source, so the SAME book (same id, folder, title, cover, date) gets the new sections. A book changed in the app
// after phase A (more letters, other title…) is still replaced only if its source is the same.
// Also sends to the recycle bin the test copy «Krishna is God Himself (nuevo)» (source estructura:calibre:2123).
// Needs: a backup, Whisper's app closed, the installed app with CDP on [puerto] (9336). Without --hacer: counts only.
import fs from "node:fs";
import { DatabaseSync } from "node:sqlite";

const OUT = "O:/CHECK PDFS/estructura";
const args = process.argv.slice(2);
const doIt = args.includes("--hacer");
const [port = "9336"] = args.filter((a) => !a.startsWith("--"));
const only = (args.find((a) => a.startsWith("--solo=")) || "").slice(7);
const ONLY = only ? new Set(only.split(",").map(Number)) : null;

const db = new DatabaseSync(process.env.APPDATA + "/com.whispers.biodata/biodata.db", { readOnly: true });
const meta = db.prepare("select id, collection, dir, title, date, source, deleted from docs where id = ?");
const test = db.prepare("select id from docs where source = 'estructura:calibre:2123' and deleted is null").get();
const books = [];
for (const f of fs.readdirSync(OUT).filter((f) => /^\d+\.json$/.test(f))) {
  const r = JSON.parse(fs.readFileSync(`${OUT}/${f}`, "utf8"));
  if (!r.ok || (ONLY && !ONLY.has(r.docId))) continue;
  const d = meta.get(r.docId);
  if (!d || d.deleted || !d.source.startsWith("calibre:")) continue;
  books.push({ ...d, sections: r.sections });
}
db.close();
console.log(`${books.length} libros para cargar${test ? `; copia de prueba #${test.id} a la papelera` : ""}`);
if (!doIt) process.exit(0);

const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const page = list.find((p) => p.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res) => (ws.onopen = res));
let n = 0;
const call = (expr) => new Promise((res) => {
  const id = ++n;
  const h = (m) => { const d = JSON.parse(m.data); if (d.id === id) { ws.removeEventListener("message", h); res(d.result?.result?.value); } };
  ws.addEventListener("message", h);
  ws.send(JSON.stringify({ id, method: "Runtime.evaluate", params: { expression: expr, awaitPromise: true, returnByValue: true } }));
});
const inv = (cmd, a) => call(`window.__TAURI_INTERNALS__.invoke(${JSON.stringify(cmd)}, ${JSON.stringify(a)}).catch((e) => ({ __err: String(e) }))`);
let ok = 0;
const errs = [];
for (const b of books) {
  const r = await inv("put_book", { collection: b.collection, dir: b.dir, title: b.title, date: b.date, source: b.source, sections: b.sections, cover: null });
  if (r !== b.id) errs.push(`${b.id} ${b.title}: ${JSON.stringify(r)}`); else ok++;
  if ((ok + errs.length) % 50 === 0) console.log(`  ${ok + errs.length}/${books.length}`);
}
if (test) console.log("papelera:", JSON.stringify(await inv("trash_doc", { docId: test.id })));
console.log(`Hecho: ${ok} cargados, ${errs.length} con error`);
for (const e of errs) console.log("  ✗ " + e);
ws.close();
