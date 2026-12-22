// node lote-pdfjs.mjs [--a-la-vez=3] [--solo=id,id] [--esperar]
// Second OCR pass for scans that ocr-tesseract.ps1 read almost empty (< 20 words a page): Internet Archive PDFs keep
// the text as a transparent high-resolution image (JBIG2 mask) over a pale background, and the Windows PDF engine
// draws only the background. Here pdf.js takes that image out (pdfjs/extraer.mjs, alpha → white) and Tesseract reads
// it with «Devanagari+Latin» (the Upaniṣads have Sanskrit in devanāgarī). Result over «ocr-tess\corregido\<id>.txt»
// (the first, empty one is kept as «<id>.vacio.txt»). --esperar: waits until lote-tesseract.mjs has finished.
// 20-12-2026. Install once: cd pdfjs && npm install.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawn, execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { corregir } from "./corregir-ocr.mjs";
const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split("=")[1] ?? d;
const AT_ONCE = +opt("a-la-vez", 3);
const OUT = "O:/CHECK PDFS/ocr-tess";
const TESS = "C:/Program Files/Tesseract-OCR/tesseract.exe";
const log = (s) => { const l = `${new Date().toLocaleString("es-ES")}  [pdf.js] ${s}`; console.log(l); fs.appendFileSync(OUT + "/lote.log", l + "\n"); };
const run = (cmd, a, env) => new Promise((res) => { const p = spawn(cmd, a, { windowsHide: true, env: { ...process.env, ...env } }); let e = ""; p.stderr.on("data", (d) => (e += d)); p.on("close", (c) => res({ code: c, err: e })); });

if (args.includes("--esperar")) {
  const busy = () => { try { return execFileSync("powershell", ["-NoProfile", "-Command", "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object { $_.CommandLine -like '*lote-tesseract*' } | Measure-Object | Select-Object -ExpandProperty Count"], { encoding: "utf8" }).trim() !== "0"; } catch { return true; } };
  while (busy()) await new Promise((r) => setTimeout(r, 120000));
}
const list = JSON.parse(fs.readFileSync(path.join(here, "../calibre/faltan-ahora.json"), "utf8"));
const only = opt("solo", "") ? new Set(opt("solo").split(",").map(Number)) : null;
const books = list.filter((b) => {
  if (only) return only.has(b.id);
  const f = `${OUT}/corregido/${b.id}.txt`;
  if (!fs.existsSync(f) || fs.existsSync(`${OUT}/corregido/${b.id}.vacio.txt`)) return false;
  const words = (fs.readFileSync(f, "utf8").match(/[A-Za-zāīūṛṣṇṭḍśṁḥñ]{3,}/g) || []).length;
  return b.pages > 3 && words / b.pages < 20;
});
log(`${books.length} libros casi vacíos: ${books.map((b) => b.id).join(", ")}`);
for (const b of books) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ocrjs-"));
  try {
    const r = await run(process.execPath, [path.join(here, "pdfjs/extraer.mjs"), b.pdf, tmp]);
    if (r.code) { log(`FALLO #${b.id} al sacar las imágenes: ${r.err.trim().split("\n")[0]}`); continue; }
    const pngs = fs.readdirSync(tmp).filter((f) => f.endsWith(".png")).sort();
    const texts = new Array(pngs.length).fill("");
    const queue = pngs.map((f, i) => [f, i]);
    await Promise.all(Array.from({ length: AT_ONCE }, async () => {
      while (queue.length) {
        const [f, i] = queue.shift();
        const base = path.join(tmp, f.replace(".png", ""));
        await run(TESS, [path.join(tmp, f), base, "--tessdata-dir", "C:/Users/Yoges/tessdata", "-l", "Devanagari+Latin", "--psm", "3"], { OMP_THREAD_LIMIT: "1" });
        texts[i] = fs.existsSync(base + ".txt") ? fs.readFileSync(base + ".txt", "utf8").trimEnd() : "";
      }
    }));
    const raw = texts.join("\f") + "\f";
    fs.writeFileSync(`${OUT}/${b.id}.pdfjs.txt`, raw);
    const dst = `${OUT}/corregido/${b.id}.txt`;
    if (fs.existsSync(dst)) fs.renameSync(dst, `${OUT}/corregido/${b.id}.vacio.txt`);
    const c = corregir(raw);
    fs.writeFileSync(dst, c.text);
    const words = (c.text.match(/[A-Za-zāīūṛṣṇṭḍśṁḥñ\u0900-\u097F]{3,}/g) || []).length;
    log(`#${b.id} ${b.title}: ${pngs.length} págs., ${Math.round(words / Math.max(1, b.pages))} palabras/pág., ${c.changed} corregidas`);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
log("TERMINADO");
