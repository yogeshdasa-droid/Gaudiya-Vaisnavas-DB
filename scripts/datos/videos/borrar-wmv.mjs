// node borrar-wmv.mjs [--borrar] [--otros]   (--otros, 20-12-2026: también .asf .avi .3gp, convertidos con convertir-otros.mjs)   (09-12-2026, Whisper: «borrar los WMV si ya los tenemos en MP4»)
// Borra cada .wmv de «Srila Gurudeva Videos» cuyo .mp4 está AL LADO y está bien: ffprobe lo lee y dura lo mismo que el
// WMV (±2 %, mínimo 2 s), o es uno de fallidos.txt (los 21 con el MP4 algo más corto que Whisper aceptó el 07-12).
// No toca el vídeo que se está convirtiendo (el que tiene «.tmp.mp4»). Cada borrado se apunta en borrados-wmv.txt
// (ruta, tamaño, duración WMV → MP4). Sin --borrar solo cuenta. Los WMV NO van a la papelera (120 GB no caben).
import { spawnSync } from "node:child_process";
import { readdirSync, existsSync, statSync, unlinkSync, appendFileSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = "O:\\Gaudiya Vaisnavas DB\\Biblioteca\\Srila Gurudeva Videos";
const FP = "O:\\Whispers\\idioma-mp3\\ffmpeg\\ffmpeg-n8.1-latest-win64-gpl-shared-8.1\\bin\\ffprobe.exe";
const AQUI = dirname(fileURLToPath(import.meta.url));
const LOG = join(AQUI, "borrados-wmv.txt");
const borrar = process.argv.includes("--borrar");
const aceptados = new Set(readFileSync(join(AQUI, "fallidos.txt"), "utf8").split(/\r?\n/).map((l) => l.split("\t")[0].trim()).filter(Boolean));

const dur = (f) => parseFloat(spawnSync(FP, ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], { encoding: "utf8", timeout: 120000, maxBuffer: 64 << 20 }).stdout);
const EXT = process.argv.includes("--otros") ? /\.(wmv|asf|avi|3gp)$/i : /\.wmv$/i;
const wmvs = [];
const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else if (EXT.test(e.name)) wmvs.push(p); } };
walk(RAIZ);

let ok = 0, sinMp4 = 0, enCurso = 0, mal = 0, bytes = 0;
const malos = [];
for (const w of wmvs) {
  const mp4 = w.replace(EXT, ".mp4");
  if (existsSync(mp4 + ".tmp.mp4")) { enCurso++; continue; }
  if (!existsSync(mp4)) { sinMp4++; continue; }
  const d1 = dur(w), d2 = dur(mp4);
  const igual = d2 > 0 && (!(d1 > 0) || Math.abs(d1 - d2) <= Math.max(2, d1 * 0.02));
  if (!igual && !(aceptados.has(w) && d2 > 0)) { mal++; malos.push(`${w} (${d1} → ${d2})`); continue; }
  const size = statSync(w).size;
  if (borrar) {
    unlinkSync(w);
    appendFileSync(LOG, `${new Date().toLocaleString("es-ES")}\t${w}\t${size}\t${Math.round(d1)}s → ${Math.round(d2)}s${aceptados.has(w) ? "\taceptado" : ""}\n`);
  }
  ok++; bytes += size;
}
console.log(`${wmvs.length} WMV: ${borrar ? "borrados" : "se pueden borrar"} ${ok} (${(bytes / 1e9).toFixed(1)} GB); sin MP4 todavía ${sinMp4}; convirtiéndose ${enCurso}; MP4 que no cuadra (se dejan) ${mal}`);
for (const m of malos) console.log("  no cuadra: " + m);
