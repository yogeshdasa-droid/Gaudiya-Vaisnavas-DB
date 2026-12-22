// node carpeta-faltan.mjs "<carpeta>" [salida.json]
// Every PDF of a folder (and its subfolders): is it already in the app? (same folded title as a doc, or the
// title contained in a doc title and the other way round, or the same first 3.000 letters of text) and how much
// text it has (pdftotext). → list of the missing ones + JSON.
import { DatabaseSync } from "node:sqlite";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
const [, , dir, out = "carpeta-faltan.json"] = process.argv;
const PDFTOTEXT = "C:/Program Files/Git/ucrt64/bin/pdftotext.exe";
const db = new DatabaseSync(process.env.APPDATA + "/com.whispers.biodata/biodata.db", { readOnly: true });
const fold = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ")
  .replace(/\.(pdf|epub|txt)$/i, "").replace(/\(\d+\)|_web\w*|\b\d?ed\b|\b20\d\d\b/g, " ").replace(/[^a-z0-9]+/g, " ")
  .replace(/\b(the|a|an|of|and|sri|srila|srimad|by|vol|e book|ebook)\b/g, " ").replace(/\s+/g, " ").trim();
const docs = db.prepare("select id, title, dir from docs where deleted is null").all().map((d) => ({ ...d, f: fold(d.title) }));
const byTitle = new Map(docs.map((d) => [d.f, d]));
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : /\.pdf$/i.test(e.name) ? [path.join(d, e.name)] : []);
const res = [];
for (const file of walk(dir)) {
  const f = fold(path.basename(file));
  let hit = byTitle.get(f);
  if (!hit && f.length >= 12) hit = docs.find((d) => d.f.length >= 12 && (d.f.includes(f) || f.includes(d.f)));
  let pages = 0, perPage = 0, text = "";
  try {
    const t = execFileSync(PDFTOTEXT, [file, "-"], { encoding: "utf8", maxBuffer: 1 << 29, stdio: ["ignore", "pipe", "ignore"] });
    const pp = t.split("\f"); pages = pp.length - 1; text = t;
    perPage = Math.round(t.replace(/\s+/g, "").length / Math.max(1, pages));
  } catch {}
  if (!hit && text.length > 3000) {
    // same text already in the app? look for a distinctive sentence of the middle in the sections
    const mid = text.replace(/\s+/g, " ").slice(Math.floor(text.length / 2), Math.floor(text.length / 2) + 400);
    const s = (/[A-Za-z][^.?!]{60,140}[.?!]/.exec(mid) || [])[0];
    if (s) {
      const q = db.prepare("select d.id, d.title, d.dir from sections x join docs d on d.id = x.doc_id where d.deleted is null and instr(x.text, ?) > 0 limit 1").get(s.trim().slice(0, 60));
      if (q) hit = { ...q, byText: true };
    }
  }
  res.push({ file, pages, perPage, in: hit ? { id: hit.id, title: hit.title, dir: hit.dir, byText: !!hit.byText } : null });
}
fs.writeFileSync(out, JSON.stringify(res, null, 1));
const miss = res.filter((r) => !r.in);
console.log(`PDF: ${res.length} | ya en la app: ${res.length - miss.length} | faltan: ${miss.length}\n`);
for (const r of miss) console.log(`FALTA\t${r.pages}p\t${r.perPage}c/p\t${path.relative(dir, r.file)}`);
console.log("");
for (const r of res.filter((r) => r.in)) console.log(`ya\t${path.relative(dir, r.file)}  →  #${r.in.id} ${r.in.title} [${r.in.dir}]${r.in.byText ? " (por el texto)" : ""}`);
