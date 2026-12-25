// One PDF, whatever it is made of → its clean text and its EPUB. It is what «Ajustes › Convertor PDF» of the app starts
// (convert.rs), that finds this file by «taller.json», in the folder of the workshop.
//   node uno.mjs <pdf> <folder>                 looks at it and reads it: <folder>/libro.json. Its progress, a line of JSON each time
//   node uno.mjs --epub <folder> <title> <author>   makes the EPUB of what was read, and writes it down in the list of the app
//   node uno.mjs --registrar                    writes «taller.json»
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import * as mupdf from "mupdf";
import { corrector } from "./letras.mjs";
import { shape } from "./forma.mjs";
import { epub, lost } from "./epub.mjs";
import { HOME, safeName } from "./cambia.mjs";
import { EPUBS, note } from "./indice.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), say = (o) => process.stdout.write(JSON.stringify(o) + "\n");
const [a, b, title, author] = process.argv.slice(2);
// started by the app: it stops with it
if (process.argv.includes("--app")) process.stdin.on("end", () => process.exit(1)).on("error", () => process.exit(1)).resume();

/** What is asked of the PDF itself: its title and its author. */
const about = (doc, pdf) => {
  const get = (k) => { try { return (doc.getMetaData(k) ?? "").trim(); } catch { return ""; } };
  const file = path.basename(pdf).replace(/\.pdf$/i, "").replace(/_/g, " ").trim(), t = get("info:Title"), who = get("info:Author");
  const good = (s) => s && s.length > 3 && !/^(?:untitled|microsoft word|document\d*|scan|sin t[ií]tulo|\d+$)|\.(?:docx?|pmd|indd|qxd|p65|cdr|rtf)\b/i.test(s) && !/[\ufffd]/.test(s);
  // («Título - Autor.pdf», as Calibre calls its files)
  const cut = /^(.{4,}?) - ([^-]{4,})$/.exec(file);
  return { title: good(t) ? t : (cut?.[1] ?? file).trim(), author: good(who) && !/^(?:admin|user|usuario|owner|pc|hp|dell|acer)$/i.test(who) ? who : (cut?.[2] ?? "").trim() };
};

/** Is there text in the pages, that can be seen? In a scanned book there is none, or it is hidden behind the picture. */
function isPhoto(doc) {
  const n = doc.countPages(), some = [...new Set(Array.from({ length: Math.min(n, 14) }, (_, i) => Math.floor((n * (i + 0.5)) / Math.min(n, 14))))];
  let photo = 0;
  for (const i of some) {
    const page = doc.loadPage(i), [x0, y0, x1, y1] = page.getBounds();
    let seen = 0, big = 0;
    const area = (x1 - x0) * (y1 - y0), count = (text) => text.walk({ showGlyph: () => { seen++; } });
    // (a picture of the whole page over its letters hides them)
    const picture = (_, m) => { const x = Math.abs(m[0] * m[3] - m[1] * m[2]); big = Math.max(big, x); if (x > area * 0.8) seen = 0; };
    const dev = new mupdf.Device({ fillText: (t) => count(t), strokeText: (t) => count(t), fillImage: picture, fillImageMask: picture });
    page.run(dev, mupdf.Matrix.identity);
    if (seen < 60 && big > area * 0.3) photo++;
    else if (seen < 5) photo += 0.5; // an empty page
    page.destroy();
  }
  return photo > some.length * 0.5;
}

if (a === "--registrar") {
  fs.writeFileSync(path.join(HOME, "taller.json"), JSON.stringify({ node: process.execPath, uno: fileURLToPath(import.meta.url) }, null, 1));
  console.log(path.join(HOME, "taller.json"));
} else if (a === "--epub") {
  const r = JSON.parse(fs.readFileSync(path.join(b, "libro.json"), "utf8")), sample = r.sections.slice(0, 40).map((s) => s.text).join(" "), n = (x) => (sample.match(x) ?? []).length;
  const cover = path.join(b, "portada.jpg"), lang = n(/\b(?:que|los|las|por|una|con|para)\b/gi) > n(/\b(?:the|and|that|with|for|was|this)\b/gi) ? "es" : "en";
  const e = epub(r.sections, { title, author: author || "—", lang, cover: fs.existsSync(cover) ? fs.readFileSync(cover) : null, note: `Vaiṣṇava-kośa · ${path.basename(r.pdf)}${r.kind === "foto" ? " · leído de la foto de sus páginas: puede tener erratas" : ""}` });
  const l = lost(r.sections, e.files), folder = path.join(process.env.TALLER_EPUB || EPUBS, safeName(author || "Libros"));
  if (l.less > 20) throw new Error(`faltan letras en el EPUB: ${l.less}`);
  fs.mkdirSync(folder, { recursive: true });
  // (another book with the same name keeps its own)
  let file = path.join(folder, `${safeName(title)}.epub`);
  const mine = path.join(b, "epub.txt");
  if (fs.existsSync(file) && !(fs.existsSync(mine) && fs.readFileSync(mine, "utf8") === file)) file = file.replace(/\.epub$/, ` (${createHash("md5").update(r.pdf).digest("hex").slice(0, 4)}).epub`);
  fs.writeFileSync(file + ".x", e.data);
  fs.renameSync(file + ".x", file);
  fs.writeFileSync(mine, file);
  note(r.pdf, file, true, process.env.TALLER_EPUB || EPUBS);
  say({ epub: file, size: e.data.length });
} else {
  const pdf = path.resolve(a), t0 = Date.now(), data = fs.readFileSync(pdf);
  let doc; try { doc = mupdf.Document.openDocument(data, "application/pdf"); } catch { throw new Error("Este archivo está dañado, o no es un PDF"); }
  if (doc.needsPassword()) throw new Error("Este PDF pide una contraseña");
  const pages = doc.countPages(), who = about(doc, pdf), photo = isPhoto(doc);
  fs.mkdirSync(b, { recursive: true });
  // its first page, for the cover
  const first = doc.loadPage(0), [x0, y0, x1, y1] = first.getBounds(), z = 900 / Math.max(x1 - x0, y1 - y0);
  fs.writeFileSync(path.join(b, "portada.jpg"), first.toPixmap(mupdf.Matrix.concat(mupdf.Matrix.translate(-x0, -y0), mupdf.Matrix.scale(z, z)), mupdf.ColorSpace.DeviceRGB, false, true).asJPEG(82, false));
  first.destroy(); doc.destroy();
  say({ step: "look", pages, kind: photo ? "foto" : "letras", ...who });
  let r, kind = photo ? "foto" : "letras";
  if (!photo) {
    const { decipher } = await import("./descifra.mjs");
    r = await decipher(pdf, { most: 10, step: (done, of) => say({ step: "read", done, of }) });
    // no signs of its own and nothing to put right: the letters were good already
    if (!Object.values(r.table).some(([was, is, n]) => n > 2 && was.normalize("NFKC") !== is)) kind = "listo";
  }
  // the letters of some scanned books are the ones that another program read, badly: read again, and the best one stays
  if (photo || r.quality < 0.9) {
    const other = r;
    if (!photo) say({ step: "look", pages, kind: "foto", ...who });
    const dir = path.join(b, "paginas"), at = 3, count = () => fs.readdirSync(dir).filter((f) => /^\d+\.json$/.test(f)).length;
    fs.mkdirSync(dir, { recursive: true });
    for (const f of fs.readdirSync(dir)) if (/\.(?:toma|png|x)$/.test(f)) fs.unlinkSync(path.join(dir, f));
    let alive = at, err = "";
    const kids = Array.from({ length: at }, () => spawn(process.execPath, ["--max-old-space-size=3000", path.join(here, "lee.mjs"), pdf, dir], { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] }));
    process.on("exit", () => kids.forEach((k) => k.kill()));
    for (const k of kids) { os.setPriority(k.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); k.stderr.on("data", (x) => (err += x)); k.on("exit", () => alive--); }
    while (alive) { await new Promise((res) => setTimeout(res, 1500)); say({ step: "read", done: count(), of: pages }); }
    const files = fs.readdirSync(dir).filter((f) => /^\d+\.json$/.test(f)).sort();
    if (files.length < pages) throw new Error(`faltan páginas: ${files.length} de ${pages}. ${err.slice(-200)}`);
    r = shape(files.map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"))).filter((p) => !p.error), corrector().has);
    if (other && other.quality >= r.quality) r = other; else kind = "foto";
  }
  if (!r.sections.length) throw new Error("No hay texto en sus páginas");
  const out = { pdf, kind, pages, ...who, quality: r.quality, verses: r.verses, words: r.words, seconds: Math.round((Date.now() - t0) / 1000), sections: r.sections };
  fs.writeFileSync(path.join(b, "libro.json"), JSON.stringify(out));
  say({ step: "done", file: path.join(b, "libro.json") });
  process.exit(0);
}
