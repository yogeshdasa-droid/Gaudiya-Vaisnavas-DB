// node charlas-08.mjs [puerto] [--dry]   (21-12-2026)
// The 2 lectures of Gurudeva from «O:\CHECK PDFS\08 Spiritual Books» that were not in the app → «Lectures Gurudeva/<year>»,
// like snm/gurudeva.mjs did (create_doc + save_section): «**TITLE**», date and place, paragraphs.
// Diacritics with the OCR corrector (it learns from the database how each word is written).
import { execFileSync } from "node:child_process";
import { corregir } from "../ocr/corregir-ocr.mjs";
const args = process.argv.slice(2);
const dry = args.includes("--dry");
const port = args.find((a) => /^\d{4,5}$/.test(a)) || "9336";
const PDFTOTEXT = "C:/Program Files/Git/ucrt64/bin/pdftotext.exe";
const DIR = "O:/CHECK PDFS/08 Spiritual Books/";
const CHARLAS = [
  { file: "Many Kinds of Bhakti.pdf", date: "2003-06-09", title: "Many Kinds of Bhakti", line: "June 9, 2003, Holland" },
  { file: "Radha-Kunda Glories.pdf", date: "1996-11-05", title: "Rādhā-kuṇḍa Glories", line: "November 5, 1996, Mathurā" },
];

function texto(c) {
  const raw = execFileSync(PDFTOTEXT, ["-layout", DIR + c.file, "-"], { encoding: "utf8" }).replace(/\r/g, "").replace(/\f/g, "\n");
  let lines = raw.split("\n").map((l) => l.trim());
  // the header (Srila Gurudeva / title / date / place / volume) goes: it is written again above
  const start = lines.findIndex((l) => /^Srila Gurudeva:/.test(l));
  lines = lines.slice(start);
  const paras = [];
  let cur = "";
  for (const l of lines) {
    if (!l) { if (cur) paras.push(cur), (cur = ""); continue; }
    if (/^\d{1,3}$/.test(l)) continue; // page numbers
    cur = !cur ? l : /[^\s]-$/.test(cur) && !/--$/.test(cur) ? cur + l : cur + " " + l;
  }
  if (cur) paras.push(cur);
  const body = corregir(paras.join("\n\n"));
  return { text: `**${c.title.toUpperCase()}**\n\n${c.line}\n\n${body.text}`, changed: body.changed };
}

const out = CHARLAS.map((c) => ({ ...c, ...texto(c), folder: "Lectures Gurudeva/" + c.date.slice(0, 4), full: `${c.date} · ${c.title}` }));
for (const c of out) console.log(`${c.folder} › ${c.full}: ${c.text.length} letras, ${c.changed} palabras con diacríticos\n${c.text.slice(0, 600)}\n…`);
if (dry) process.exit(0);

const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const page = list.find((p) => p.type === "page" && /tauri.localhost|localhost:1421/.test(p.url));
if (!page) { console.error("No hay app con CDP en el puerto " + port); process.exit(1); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let n = 0;
const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
const inv = (cmd, a) => new Promise((resolve) => {
  const id = ++n;
  pending.set(id, (d) => resolve(d.result?.result?.value));
  ws.send(JSON.stringify({ id, method: "Runtime.evaluate", params: { awaitPromise: true, returnByValue: true, expression: `(async()=>{try{return await window.__TAURI_INTERNALS__.invoke(${JSON.stringify(cmd)},${JSON.stringify(a)})}catch(e){return {__err:String(e)}}})()` } }));
});
const have = new Set((await inv("list_docs", {})).map((d) => d.dir + "|" + d.title));
for (const c of out) {
  if (have.has(c.folder + "|" + c.full)) { console.log("ya está: " + c.full); continue; }
  const doc = await inv("create_doc", { personId: null, title: c.full, collection: c.folder });
  if (typeof doc !== "number") { console.log(`✗ ${c.full}: ${JSON.stringify(doc)}`); continue; }
  const s = await inv("save_section", { docId: doc, ordinal: 0, text: c.text });
  console.log(s?.__err ? `✗ ${c.full}: ${s.__err}` : `✓ #${doc} ${c.folder} › ${c.full}`);
}
ws.close();
