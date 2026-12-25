// The books of the app whose text is already good → EPUB, in «O:\Gaudiya Vaisnavas DB\EPUB\<author>\<title>.epub».
// Only reads the library (the app can be open). It adds files: it does not touch the PDFs nor the texts.
//   node epubs.mjs [--solo=id,id] [--parte=0/3] [--bd=copy.db] [--a=folder]
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { epub, lost } from "./epub.mjs";
import { safeName } from "./cambia.mjs";
import { EPUBS, note } from "./indice.mjs";

const o = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const OUT = o("a") ?? EPUBS, LIB = "O:/Gaudiya Vaisnavas DB/Biblioteca/Whisper Library", NAR = "O:/Gaudiya Vaisnavas DB/Biblioteca/Sri Srimad Bhaktivedanta Narayana/Books";
const db = new DatabaseSync(o("bd") ?? path.join(process.env.APPDATA, "com.whispers.biodata", "biodata.db"), { readOnly: true, timeout: 30000 });
const only = o("solo")?.split(",").map(Number), [part, of] = (o("parte") ?? "0/1").split("/").map(Number);
const list = JSON.parse(fs.readFileSync(o("lista") ?? "O:/Gaudiya Vaisnavas DB/Taller de libros/lista.json", "utf8")); // id → "listo" | "foto" | …
const dirs = new Map();
for (const [k, root, deep] of [["calibre:", LIB, true], ["narayana:", NAR, false]]) for (const a of deep ? fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => path.join(root, d.name)) : [root])
  for (const b of fs.readdirSync(a)) { const m = /\((\d+)\)\s*$/.exec(b); if (m) dirs.set(k + m[1], path.join(a, b)); }
const docs = db.prepare("SELECT id, title, dir, source FROM docs WHERE deleted IS NULL AND (source LIKE 'calibre:%' OR source LIKE 'narayana:%') ORDER BY id").all().filter((d) => (only ? only.includes(d.id) : list[d.id] === "listo") && d.id % of === part);
const q = db.prepare("SELECT heading, text FROM sections WHERE doc_id=? ORDER BY ordinal");
const twins = new Map(); // two books of one name: with their number
for (const d of db.prepare("SELECT title, dir FROM docs WHERE deleted IS NULL AND (source LIKE 'calibre:%' OR source LIKE 'narayana:%')").all()) { const k = d.dir + "|" + d.title.replace(/ · \d+$/, "").trim(); twins.set(k, (twins.get(k) ?? 0) + 1); }
const rows = [];
for (const d of docs) {
  try {
    const sections = q.all(d.id), dir = dirs.get(d.source), opf = dir && fs.existsSync(path.join(dir, "metadata.opf")) ? fs.readFileSync(path.join(dir, "metadata.opf"), "utf8") : "";
    const un = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&");
    const authors = [...opf.matchAll(/<dc:creator[^>]*>([^<]+)</g)].map((m) => un(m[1])).filter((a) => !/^(unknown|desconocido)$/i.test(a));
    const sample = sections.slice(0, 40).map((s) => s.text).join(" "), n = (r) => (sample.match(r) ?? []).length, es = n(/\b(?:que|los|las|por|una|con|para)\b/gi) > n(/\b(?:the|and|that|with|for|was|this)\b/gi);
    const title = d.title.replace(/ · \d+$/, "").replace(/\.pdf\b/i, "").trim(), cover = dir && fs.existsSync(path.join(dir, "cover.jpg")) ? fs.readFileSync(path.join(dir, "cover.jpg")) : null;
    const r = epub(sections, { title, author: authors.join(", ") || d.dir.split("/").at(-1), lang: es ? "es" : "en", cover: cover?.length > 500 ? cover : null, note: `Vaiṣṇava-kośa · #${d.id} · ${d.source}` });
    const l = lost(sections, r.files), folder = path.join(OUT, safeName(d.dir.split("/").slice(1).join(" - ") || "Libros"));
    fs.mkdirSync(folder, { recursive: true });
    const file = path.join(folder, `${safeName(title)}.epub`), used = rows.some((x) => x.file === file) || twins.get(d.dir + "|" + title) > 1;
    const name = used ? file.replace(/\.epub$/, ` (${d.id}).epub`) : file;
    fs.writeFileSync(name + ".x", r.data); fs.renameSync(name + ".x", name); note(d.source, name, true, OUT);
    rows.push({ id: d.id, title, file: name, size: r.data.length, toc: r.toc, ...l });
  } catch (e) { rows.push({ id: d.id, title: d.title, error: String(e.stack ?? e).slice(0, 300) }); }
}
const bad = rows.filter((r) => r.error || r.less > 20 || r.less < -2000);
if (!only) fs.writeFileSync(path.join(OUT, `.hechos-${part}.json`), JSON.stringify(rows, null, 1));
console.log(`${rows.length} libros, ${(rows.reduce((s, r) => s + (r.size ?? 0), 0) / 1e6).toFixed(1)} MB; a mirar: ${bad.length}`);
for (const b of bad.slice(0, 25)) console.log(b.id, b.title.slice(0, 50), b.error ?? `faltan ${b.less} de ${b.text}`);
if (only) console.log(rows.map((r) => [r.id, r.file, r.size, r.toc, r.text, r.less].join(" | ")).join("\n"));
