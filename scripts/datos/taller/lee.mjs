// Reads the pages of a PDF with Tesseract, one after another, and keeps each page in a file. The model is Shreeshrii's IAST (Apache-2.0,
// github.com/Shreeshrii/tess5training-sanskrit-iast): 94 % of the words with signs right, against 61 % with «Latin», and four times faster.
// (25-12-2026, three pages of the Govinda-līlāmṛta against its exact text)
// if it is stopped, it goes on from the page where it was. Several can read one book: each page is for the one that takes it first.
// node lee.mjs <pdf> <folder> [--solo: only when nobody is at the computer] [--de=1] [--a=9999]
import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import * as mupdf from "mupdf";
import { corrector } from "./letras.mjs";
import { HOME } from "./cambia.mjs";

export const TESS = "C:/Program Files/Tesseract-OCR/tesseract.exe";
export const TESSDATA = path.join(HOME, "modelos");
const DPI = 420, MOST = 3600; // the size matters: at 300 dots an inch, 88 % instead of 93 %

const run = (args) => new Promise((res, rej) =>
  execFile(TESS, args, { env: { ...process.env, OMP_THREAD_LIMIT: "1" }, windowsHide: true, maxBuffer: 1 << 26, timeout: 240000 }, (e, out) => (e ? rej(e) : res(out))));

/** One word as it is kept: [x, y, width, height, text, sure 0–100, line, paragraph], in points of the page. */
export function words(tsv, k) {
  const out = [];
  let line = -1, par = -1, lk = "", pk = "";
  for (const row of tsv.split(/\r?\n/).slice(1)) {
    const c = row.split("\t");
    if (c[0] !== "5" || !c[11]?.trim()) continue;
    const p = c.slice(2, 4).join(), l = c.slice(2, 5).join();
    if (p !== pk) (par++, (pk = p));
    if (l !== lk) (line++, (lk = l));
    out.push([...[6, 7, 8, 9].map((i) => Math.round((+c[i] / k) * 10) / 10), c[11].trim().normalize("NFC"), Math.round(+c[10]), line, par]);
  }
  return out;
}

let fixer = null;
export async function readPage(doc, n, tmp) {
  const page = doc.loadPage(n), [x0, y0, x1, y1] = page.getBounds();
  const long = Math.max(x1 - x0, y1 - y0), scale = Math.max(1700 / long, Math.min(DPI / 72, MOST / long));
  const pix = page.toPixmap(mupdf.Matrix.concat(mupdf.Matrix.translate(-x0, -y0), mupdf.Matrix.scale(scale, scale)), mupdf.ColorSpace.DeviceGray, false, true);
  const file = path.join(tmp, `p${process.pid}.png`);
  fs.writeFileSync(file, pix.asPNG());
  pix.destroy(); page.destroy();
  const tsv = await run([file, "stdout", "--tessdata-dir", TESSDATA, "-l", "IAST+IASTuned", "--psm", "3", "--dpi", String(Math.round(scale * 72)), "-c", "tessedit_create_tsv=1"]);
  fs.unlinkSync(file);
  const w = words(tsv, scale);
  let fixed = 0;
  fixer ??= corrector();
  for (const x of w) { x[8] = x[4]; const r = fixer.fix(x[4]); fixed += r.changed; x[4] = r.text; }
  for (const x of w) if (x[8] === x[4]) x.length = 8; // [8]: what Tesseract said, when it has been changed
  return { page: n + 1, size: [x1 - x0, y1 - y0].map((v) => Math.round(v * 10) / 10), fixed, words: w };
}

if (path.resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) {
  const [pdf, dir] = process.argv.slice(2), alone = process.argv.includes("--solo"), o = (k, d) => +(process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=")[1] ?? d);
  fs.mkdirSync(dir, { recursive: true });
  const doc = mupdf.Document.openDocument(fs.readFileSync(pdf), "application/pdf"), total = doc.countPages();
  fs.writeFileSync(path.join(dir, "total.txt"), String(total));
  const last = Math.min(total, o("a", 1e9)), left = () => { for (let n = o("de", 1); n <= last; n++) { const f = path.join(dir, String(n).padStart(5, "0") + ".json"); if (!fs.existsSync(f) && !fs.existsSync(f + ".toma")) return true; } return false; };
  for (let n = o("de", 1) - 1; n < last; n++) {
    const f = path.join(dir, String(n + 1).padStart(5, "0") + ".json");
    while (fs.existsSync(path.join(HOME, ".pausa")) || (alone && !fs.existsSync(path.join(HOME, ".solo")))) { if (!left()) process.exit(0); await new Promise((r) => setTimeout(r, 5000)); }
    if (fs.existsSync(f)) continue;
    try { fs.writeFileSync(f + ".toma", "", { flag: "wx" }); } catch { continue; }
    let r;
    try { r = await readPage(doc, n, dir); } catch (e) { r = { page: n + 1, error: String(e).slice(0, 300), words: [] }; }
    fs.writeFileSync(f + ".x", JSON.stringify(r));
    fs.renameSync(f + ".x", f);
    fs.unlinkSync(f + ".toma");
    process.stdout.write(".");
  }
}
