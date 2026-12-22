// node lote-tesseract.mjs [faltan-ahora.json] [--a-la-vez=4] [--solo=id,id]
// OCR with Tesseract of the scanned Calibre books still missing in the app (list from calibre/faltan-ahora.mjs:
// PDF with < 100 letters a page). Each book: ocr-tesseract.ps1 → «O:\CHECK PDFS\ocr-tess\<id>.txt» (raw, «\f» between
// pages), then corregir-ocr.mjs → «…\ocr-tess\corregido\<id>.txt» (the one cargar.mjs --ocr= should read).
// Smallest books first; a book already done is skipped, so it can be stopped and started again.
// Each Tesseract on one core (OMP_THREAD_LIMIT=1), several books at a time.
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { corregir } from "./corregir-ocr.mjs";
const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split("=")[1] ?? d;
const list = args.find((a) => !a.startsWith("--")) || path.join(here, "../calibre/faltan-ahora.json");
const AT_ONCE = +opt("a-la-vez", 4);
const ONLY = opt("solo", "") ? new Set(opt("solo").split(",").map(Number)) : null;
const OUT = "O:/CHECK PDFS/ocr-tess";
const SKIP = new Set([1937]); // «Full page photo print»: photos, no text
fs.mkdirSync(OUT + "/corregido", { recursive: true });
const books = JSON.parse(fs.readFileSync(list, "utf8"))
  .filter((b) => b.pdf && b.pages > 0 && b.perPage < 100 && !SKIP.has(b.id) && (!ONLY || ONLY.has(b.id)))
  .sort((a, b) => a.pages - b.pages);
const todo = books.filter((b) => !fs.existsSync(`${OUT}/corregido/${b.id}.txt`));
const total = todo.reduce((a, b) => a + b.pages, 0);
const log = (s) => { const l = `${new Date().toLocaleString("es-ES")}  ${s}`; console.log(l); fs.appendFileSync(OUT + "/lote.log", l + "\n"); };
log(`${todo.length} libros por hacer (${books.length - todo.length} ya hechos), ${total} páginas, ${AT_ONCE} a la vez`);
let done = 0, pagesDone = 0;
const t0 = Date.now();
const one = (b) => new Promise((res) => {
  const raw = `${OUT}/${b.id}.txt`;
  const p = spawn("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path.join(here, "ocr-tesseract.ps1"),
    "-Pdf", b.pdf.replace(/\//g, "\\"), "-Out", raw.replace(/\//g, "\\")], { env: { ...process.env, OMP_THREAD_LIMIT: "1" }, windowsHide: true });
  let err = "";
  p.stderr.on("data", (d) => (err += d));
  p.on("close", (code) => {
    done++; pagesDone += b.pages;
    if (code !== 0 || !fs.existsSync(raw)) { log(`FALLO #${b.id} ${b.title}: ${err.trim().split("\n")[0]}`); return res(); }
    const r = corregir(fs.readFileSync(raw, "utf8"));
    fs.writeFileSync(`${OUT}/corregido/${b.id}.txt`, r.text);
    const min = (Date.now() - t0) / 60000;
    const left = Math.round((min / pagesDone) * (total - pagesDone));
    log(`${done}/${todo.length} #${b.id} ${b.title} (${b.pages} p., ${r.changed} palabras corregidas) — quedan ~${Math.floor(left / 60)} h ${left % 60} min`);
    res();
  });
});
const queue = [...todo];
await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (queue.length) await one(queue.shift()); }));
log("TERMINADO");
