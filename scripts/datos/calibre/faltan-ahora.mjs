// node faltan-ahora.mjs [salida.json]
// Calibre books still not in the app (no doc with source calibre:<id>, no doc with the same folded title),
// with their PDF, page count and how much text the PDF already has (pdftotext). → faltan-ahora.json + summary.
import { DatabaseSync } from "node:sqlite";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
const out = process.argv[2] || "faltan-ahora.json";
const CAL = "O:/Gaudiya Vaisnavas DB/Biblioteca/Whisper Library";
const PDFTOTEXT = "C:/Program Files/Git/ucrt64/bin/pdftotext.exe";
const db = new DatabaseSync(process.env.APPDATA + "/com.whispers.biodata/biodata.db", { readOnly: true });
const src = new Set(db.prepare("select source from docs where source like 'calibre:%' and deleted is null").all().map((r) => r.source));
const fold = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").replace(/\b(the|a|an|of|and|sri|srila|srimad|by)\b/g, " ").replace(/\s+/g, " ").trim();
const titles = new Set(db.prepare("select title from docs where deleted is null").all().map((r) => fold(r.title)));
const cal = new DatabaseSync(CAL + "/metadata.db", { readOnly: true });
const books = cal.prepare("select b.id, b.title, b.path, (select group_concat(format) from data d where d.book=b.id) fmts from books b").all();
const res = [];
for (const b of books) {
  if (src.has("calibre:" + b.id) || titles.has(fold(b.title))) continue;
  const dir = CAL + "/" + b.path;
  const pdf = fs.existsSync(dir) ? fs.readdirSync(dir).find((f) => f.toLowerCase().endsWith(".pdf")) : null;
  const r = { id: b.id, title: b.title, author: b.path.split("/")[0], fmts: b.fmts, pdf: pdf ? dir + "/" + pdf : null, pages: 0, chars: 0 };
  if (r.pdf) {
    try {
      const t = execFileSync(PDFTOTEXT, [r.pdf, "-"], { encoding: "utf8", maxBuffer: 1 << 29 });
      const pp = t.split("\f"); r.pages = pp.length - 1;
      r.chars = pp.join("").replace(/\s+/g, "").length; r.perPage = Math.round(r.chars / Math.max(1, r.pages));
    } catch {}
  }
  res.push(r);
}
fs.writeFileSync(out, JSON.stringify(res, null, 1));
const scans = res.filter((r) => r.pdf && r.perPage < 100);
console.log("faltan:", res.length, "| sin PDF:", res.filter((r) => !r.pdf).length, "| PDF con texto:", res.filter((r) => r.pdf && r.perPage >= 100).length, "| escaneados:", scans.length, "páginas", scans.reduce((a, r) => a + r.pages, 0));
for (const r of res) console.log(`${r.id}\t${r.pages}p\t${r.perPage}c/p\t${r.fmts}\t${r.author} — ${r.title}`);
