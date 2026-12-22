// node cargar-estructura.mjs <pdf> --dir="Libros/X" --titulo="…" --source="…" [--portada=cover.jpg] [puerto] [--hacer]
// (21-12-2026) A PDF read «with its shape» (estructura.mjs: headings, verses, boxes, whole paragraphs, footnotes)
// into the app as a book: one section per chapter (the «## » headings; a long chapter is cut at a paragraph near
// every ≈ 20,000 letters), so the reader's contents list is the book's own. put_book replaces a book with the
// same source. Without --hacer: writes the plan and the Markdown next to this script, touches nothing.
// Needs the installed app with CDP on [puerto] (9336) and Whisper's app closed; make a backup first.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { estructura } from "./estructura.mjs";
import { chapters } from "./capitulos.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const val = (k) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3);
const [pdf, port = "9336"] = args.filter((a) => !a.startsWith("--"));
const doIt = args.includes("--hacer");
const dir = val("dir"), title = val("titulo"), source = val("source"), cover = val("portada") || null;
if (!pdf || !dir || !title || !source) { console.error("Faltan: <pdf> --dir= --titulo= --source="); process.exit(1); }

const r = await estructura(pdf);
const sections = chapters(r.text, title);
fs.writeFileSync(path.join(here, "ultimo.md"), r.text);
console.log(`${title}: ${r.pages} páginas → ${sections.length} capítulos`);
for (const s of sections) console.log(`  · ${s.heading || "(inicio)"} — ${s.text.length} letras`);
if (!doIt) process.exit(0);

const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const page = list.find((p) => p.url.includes("localhost:1421") || p.url.includes("tauri.localhost"));
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res) => (ws.onopen = res));
const run = (expr) => new Promise((res) => {
  ws.onmessage = (m) => res(JSON.parse(m.data).result?.result?.value);
  ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression: expr, awaitPromise: true, returnByValue: true } }));
});
const id = await run(`window.__TAURI_INTERNALS__.invoke("put_book", ${JSON.stringify({ collection: dir.split("/")[0], dir, title, date: null, source, sections, cover })}).catch((e) => ({ err: String(e) }))`);
console.log("put_book →", JSON.stringify(id));
ws.close();
