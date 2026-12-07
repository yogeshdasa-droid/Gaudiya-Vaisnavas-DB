// Convierte a .mp4 los vídeos de «Por escucha» que no son .wmv (.asf, .avi, .3gp), AL LADO del original. No borra nada.
// Mismos ajustes que convertir.mjs. Uso: node convertir-otros.mjs
import { spawnSync } from "node:child_process";
import { readdirSync, statSync, existsSync, renameSync, unlinkSync, appendFileSync } from "node:fs";
import { join, extname } from "node:path";

const RAIZ = "O:\\Gaudiya Vaisnavas DB\\Biblioteca\\Srila Gurudeva Videos\\Por escucha";
const FF = "O:\\Whispers\\idioma-mp3\\ffmpeg\\ffmpeg-n8.1-latest-win64-gpl-shared-8.1\\bin\\ffmpeg.exe";
const LOG = new URL("./convertir-otros.log", import.meta.url);
const log = (s) => { const l = `${new Date().toLocaleString("es-ES")} ${s}`; console.log(l); appendFileSync(LOG, l + "\n"); };

const lista = [];
const anda = (d) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) anda(p); else if (/^\.(asf|avi|3gp)$/i.test(extname(n))) lista.push(p); } };
anda(RAIZ);
log(`${lista.length} vídeos`);
for (const src of lista) {
  const dst = src.slice(0, -extname(src).length) + ".mp4", tmp = dst.replace(/\.mp4$/, ".tmp.mp4");
  if (existsSync(dst)) { log(`YA ESTÁ ${dst}`); continue; }
  if (existsSync(tmp)) unlinkSync(tmp);
  const r = spawnSync(FF, ["-y", "-loglevel", "error", "-i", src, "-c:v", "h264_nvenc", "-preset", "p5", "-cq", "26",
    "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", tmp], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 90 * 60 * 1000 });
  if (r.status === 0 && existsSync(tmp)) { renameSync(tmp, dst); log(`OK ${dst}`); }
  else { if (existsSync(tmp)) try { unlinkSync(tmp); } catch {} log(`FALLO ${src}: ${(r.stderr || r.error || "").toString().slice(0, 300)}`); }
}
log("Terminado");
