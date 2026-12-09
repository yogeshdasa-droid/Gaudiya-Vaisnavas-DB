// Convierte los .wmv de «Por escucha» a .mp4 (h264_nvenc, calidad alta) AL LADO de cada WMV.
// No borra nada. Se puede parar (crear parar.txt junto a este script) y relanzar: salta los ya hechos.
// Si un vídeo se atasca (ffmpeg pasa del tiempo máximo) lo mata, lo apunta en fallidos.txt y sigue con el siguiente.
// Los apuntados en fallidos.txt se saltan en las siguientes vueltas (para reintentarlos: node convertir.mjs --reintentar).
// Uso: node convertir.mjs [--reintentar | --aceptar-fallidos]  (--aceptar-fallidos: los de fallidos.txt se convierten y se quedan aunque la duración no cuadre)
import { spawnSync } from "node:child_process";
import { readdirSync, existsSync, appendFileSync, renameSync, unlinkSync, writeFileSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = "O:\\Gaudiya Vaisnavas DB\\Biblioteca\\Srila Gurudeva Videos\\Por escucha";
const FF_DIR = "O:\\Whispers\\idioma-mp3\\ffmpeg\\ffmpeg-n8.1-latest-win64-gpl-shared-8.1\\bin";
const FF = join(FF_DIR, "ffmpeg.exe"), FP = join(FF_DIR, "ffprobe.exe");
const AQUI = dirname(fileURLToPath(import.meta.url));
const LOG = join(AQUI, "convertir.log"), PARAR = join(AQUI, "parar.txt"), ESTADO = join(AQUI, "estado.txt");
const FALLIDOS = join(AQUI, "fallidos.txt");
const ACEPTAR = process.argv.includes("--aceptar-fallidos"); // 07-12: Whisper acepta los fallidos con su MP4 algo más corto
const REINTENTAR = ACEPTAR || process.argv.includes("--reintentar");
const MIN = 60 * 1000;
const log = (s) => appendFileSync(LOG, new Date().toLocaleString("es-ES") + " " + s + "\n");

function wmvs(d, out = []) {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) wmvs(p, out);
    else if (e.name.toLowerCase().endsWith(".wmv")) out.push(p);
  }
  return out;
}
function dur(f) {
  const r = spawnSync(FP, ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f],
    { encoding: "utf8", timeout: 2 * MIN, maxBuffer: 64 * 1024 * 1024 });
  return parseFloat(r.stdout);
}
// Tiempo máximo de ffmpeg: la mitad de lo que dura el vídeo, mínimo 15 min (normal: ~40× tiempo real,
// o sea 1 h de vídeo ≈ 1,5 min). Si no se sabe la duración: 60 min.
const limite = (d) => Math.round(d > 0 ? Math.max(15 * MIN, d * 1000 * 0.5) : 60 * MIN); // entero: spawnSync no acepta decimales (09-12-2026)

const fallidos = new Set(existsSync(FALLIDOS)
  ? readFileSync(FALLIDOS, "utf8").split(/\r?\n/).map((l) => l.split("\t")[0].trim()).filter(Boolean) : []);
const apuntaFallo = (src, motivo) => { if (!fallidos.has(src)) { fallidos.add(src); appendFileSync(FALLIDOS, `${src}\t${motivo}\n`); } };

const lista = wmvs(RAIZ);
let hechos = 0, saltados = 0, fallos = 0, atascados = 0, yaFallidos = 0;
log(`empieza: ${lista.length} WMV${REINTENTAR ? " (reintentando fallidos)" : `, ${fallidos.size} en fallidos.txt se saltan`}`);
for (let i = 0; i < lista.length; i++) {
  if (existsSync(PARAR)) { log("parado (parar.txt)"); break; }
  const src = lista[i], dst = src.replace(/\.wmv$/i, ".mp4"), tmp = dst + ".tmp.mp4";
  if (existsSync(dst)) { saltados++; continue; }
  if (!REINTENTAR && fallidos.has(src)) { yaFallidos++; continue; }
  const d1 = dur(src), max = limite(d1);
  writeFileSync(ESTADO, `${new Date().toLocaleString("es-ES")}\n${i + 1} de ${lista.length} (hechos ${hechos}, saltados ${saltados}, fallos ${fallos}, atascados ${atascados}, ya fallidos ${yaFallidos})\nAhora: ${src}\nMáximo para este: ${Math.round(max / MIN)} min\n`);
  if (existsSync(tmp)) unlinkSync(tmp);
  const r = spawnSync(FF, ["-y", "-loglevel", "error", "-i", src, "-c:v", "h264_nvenc", "-preset", "p5", "-cq", "26",
    "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", tmp],
    { encoding: "utf8", timeout: max, killSignal: "SIGKILL", maxBuffer: 64 * 1024 * 1024 });
  if (r.error && r.error.code === "ETIMEDOUT") {
    atascados++; if (existsSync(tmp)) try { unlinkSync(tmp); } catch {}
    log(`ATASCADO ${src} (más de ${Math.round(max / MIN)} min, se salta)`);
    apuntaFallo(src, `atascado >${Math.round(max / MIN)} min`);
    continue;
  }
  const d2 = existsSync(tmp) ? dur(tmp) : NaN;
  const aceptado = ACEPTAR && fallidos.has(src) && r.status === 0 && d2 > 0;
  if (aceptado) { renameSync(tmp, dst); hechos++; log(`ok ACEPTADO ${src} (${Math.round(d1)}s -> ${Math.round(d2)}s)`); continue; }
  if (r.status === 0 && d2 > 0 && (!(d1 > 0) || Math.abs(d1 - d2) < Math.max(2, d1 * 0.01))) {
    renameSync(tmp, dst); hechos++;
    log(`ok ${src} (${Math.round(d1)}s)`);
  } else {
    fallos++; if (existsSync(tmp)) unlinkSync(tmp);
    log(`FALLO ${src} dur ${d1} -> ${d2} ${(r.stderr || (r.error && r.error.message) || "").slice(0, 200)}`);
    apuntaFallo(src, `fallo dur ${d1} -> ${d2}`);
  }
}
log(`fin: hechos ${hechos}, saltados ${saltados}, fallos ${fallos}, atascados ${atascados}, ya fallidos ${yaFallidos}`);
writeFileSync(ESTADO, `${new Date().toLocaleString("es-ES")}\nTerminado o parado: hechos ${hechos}, saltados ${saltados}, fallos ${fallos}, atascados ${atascados}, ya fallidos ${yaFallidos}\nLista de fallidos: ${FALLIDOS}\n`);
