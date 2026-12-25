// The books of the app and their files, and what the workshop leaves of each one that it reads or deciphers:
//   textos/<record>.json: { id, title, source, quality, pages, epub, sections }, ready for ../ocr/pdfjs/cargar-uno.mjs
//   EPUB/<author>/<title>.epub, and its line in the list of the app (indice.mjs)
//   node libro.mjs <folder with <record>.json of descifra.mjs> [id,id]   leaves the ones that were deciphered
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { HOME, safeName } from "./cambia.mjs";
import { epub, lost } from "./epub.mjs";
import { EPUBS, note } from "./indice.mjs";

const LIB = "O:/Gaudiya Vaisnavas DB/Biblioteca/Whisper Library", NAR = "O:/Gaudiya Vaisnavas DB/Biblioteca/Sri Srimad Bhaktivedanta Narayana/Books";
export const EPUB = process.env.TALLER_EPUB || EPUBS;

/** The books of the app that come from a PDF: id → { id, title, dir, source, folder, pdf } (the library is only read, and not kept open). */
export function books() {
  const db = new DatabaseSync(process.env.BIO_DB || path.join(process.env.APPDATA, "com.whispers.biodata", "biodata.db"), { readOnly: true, timeout: 60000 });
  const docs = db.prepare("SELECT id, title, dir, source FROM docs WHERE deleted IS NULL AND (source LIKE 'calibre:%' OR source LIKE 'narayana:%')").all();
  db.close();
  const dirs = new Map();
  for (const [k, root, deep] of [["calibre:", LIB, true], ["narayana:", NAR, false]]) for (const a of deep ? fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => path.join(root, d.name)) : [root])
    for (const b of fs.readdirSync(a)) { const m = /\((\d+)\)\s*$/.exec(b); if (m) dirs.set(k + m[1], path.join(a, b)); }
  const out = new Map();
  for (const d of docs) { const folder = dirs.get(d.source), f = folder && fs.readdirSync(folder).filter((x) => /\.pdf$/i.test(x)).sort()[0]; out.set(d.id, { ...d, folder, pdf: f && path.join(folder, f) }); }
  return out;
}

const un = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&");
const plain = (d) => d.title.replace(/ · \d+$/, "").replace(/\.pdf\b/i, "").trim();
/** Leaves the text of a book and its EPUB (if it can be read well enough). how: «leído de la foto…», what is said in the EPUB. */
export function save(all, b, { sections, quality, pages }, how) {
  const title = plain(b), opf = path.join(b.folder, "metadata.opf"), cover = path.join(b.folder, "cover.jpg");
  const author = fs.existsSync(opf) ? [...fs.readFileSync(opf, "utf8").matchAll(/<dc:creator[^>]*>([^<]+)</g)].map((m) => un(m[1])).join(", ") : "", text = sections.map((s) => s.text).join(" "), n = (x) => (text.match(x) ?? []).length;
  const e = epub(sections, { title, author, lang: n(/\b(?:que|los|las|por|una)\b/gi) > n(/\b(?:the|and|that|with|for)\b/gi) ? "es" : "en", cover: fs.existsSync(cover) ? fs.readFileSync(cover) : null, note: `Vaiṣṇava-kośa · #${b.id} · ${b.source} · ${how}` });
  const { less } = lost(sections, e.files), folder = path.join(EPUB, safeName(b.dir.split("/").slice(1).join(" - ") || "Libros"));
  const twin = [...all.values()].some((d) => d.id !== b.id && d.dir === b.dir && plain(d) === title), file = quality >= 0.8 ? path.join(folder, `${safeName(title)}${twin ? ` (${b.id})` : ""}.epub`) : undefined;
  if (file) { fs.mkdirSync(folder, { recursive: true }); fs.writeFileSync(file + ".x", e.data); fs.renameSync(file + ".x", file); note(b.source, file, false, EPUB); }
  const out = path.join(HOME, "textos", `${b.id}.json`);
  fs.writeFileSync(out + ".x", JSON.stringify({ id: b.id, title: b.title, source: b.source, quality, pages, epub: file, sections }, null, 1));
  fs.renameSync(out + ".x", out);
  return { file, less, title };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [folder, ids] = process.argv.slice(2), all = books();
  for (const id of ids ? ids.split(",").map(Number) : fs.readdirSync(folder).map((f) => parseInt(f)).filter(Boolean)) {
    const r = JSON.parse(fs.readFileSync(path.join(folder, `${id}.json`), "utf8")), b = all.get(id);
    try { const s = save(all, b, { ...r, pages: r.pages.length }, "descifrado de su PDF"); console.log(id, `${(r.quality * 100).toFixed(1)} %`, s.file ?? "sin EPUB", s.less ? `faltan ${s.less}` : ""); } catch (e) { console.log(id, "NO", String(e.message ?? e).slice(0, 200)); }
  }
}
