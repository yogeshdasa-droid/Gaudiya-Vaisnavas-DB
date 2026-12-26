// Pasa a .mp4 los vídeos RealMedia (.rm) de una carpeta, AL LADO del original: la app (WebView2) no sabe abrir .rm.
// No borra ni cambia nada. Se puede parar y volver a lanzar: salta los ya hechos. Los repetidos (mismo contenido con otro
// nombre) se hacen una sola vez. La imagen es de 4:3 (el .rm no lo dice y saldría un poco estrecha).
// Uso: node convertir-rm.mjs "<carpeta>" [log]
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, existsSync, renameSync, unlinkSync, appendFileSync } from "node:fs";
import { join } from "node:path";
import { setPriority, constants } from "node:os";

const [, , RAIZ, LOG] = process.argv;
if (!RAIZ) throw new Error('Uso: node convertir-rm.mjs "<carpeta>" [log]');
const BIN = "O:\\Whispers\\idioma-mp3\\ffmpeg\\ffmpeg-n8.1-latest-win64-gpl-shared-8.1\\bin";
const FF = join(BIN, "ffmpeg.exe"), FP = join(BIN, "ffprobe.exe");
// (lo que lanza este programa hereda su prioridad: no estorba a quien esté usando el ordenador)
setPriority(constants.priority.PRIORITY_BELOW_NORMAL);
const log = (s) => { console.log(s); if (LOG) appendFileSync(LOG, s + "\n"); };
const anda = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? anda(join(d, e.name)) : /\.rm$/i.test(e.name) ? [join(d, e.name)] : []));
const dura = (f) => parseFloat(spawnSync(FP, ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], { encoding: "utf8" }).stdout);

const vistos = new Map();
const cuenta = { hechos: 0, ya: 0, repetidos: 0, fallos: 0 };
// (los «ac 01_P03» antes que los «The Acharya P1», que son los mismos: así quedan todos con el mismo nombre)
const lista = anda(RAIZ).sort((a, b) => Number(/\\the [^\\]*$/i.test(a)) - Number(/\\the [^\\]*$/i.test(b)) || a.localeCompare(b));
log(`${lista.length} vídeos .rm`);
for (const src of lista) {
  const rel = src.slice(RAIZ.length + 1), base = src.slice(0, -3), tmp = base + ".tmp.mp4";
  const hash = createHash("md5").update(readFileSync(src)).digest("hex");
  if (vistos.has(hash)) { cuenta.repetidos++; log(`REPETIDO ${rel} = ${vistos.get(hash)}`); continue; }
  vistos.set(hash, rel);
  // («ac 20_P03 · título.mp4» también vale: se les puede poner título después)
  const dir = src.slice(0, src.lastIndexOf("\\")), nom = base.slice(dir.length + 1).toLowerCase();
  if (readdirSync(dir).some((n) => /\.mp4$/i.test(n) && !/\.tmp\.mp4$/i.test(n) && (n.toLowerCase() === nom + ".mp4" || n.toLowerCase().startsWith(nom + " · ")))) { cuenta.ya++; log(`YA ESTÁ ${rel}`); continue; }
  if (existsSync(tmp)) unlinkSync(tmp);
  const d1 = dura(src);
  const r = spawnSync(FF, ["-y", "-loglevel", "error", "-threads", "2", "-i", src, "-c:v", "h264_nvenc", "-preset", "p5", "-cq", "24", "-pix_fmt", "yuv420p",
    "-aspect", "4:3", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", tmp], { encoding: "utf8", maxBuffer: 1 << 26, timeout: 60 * 60 * 1000 });
  const d2 = existsSync(tmp) ? dura(tmp) : NaN;
  if (r.status === 0 && d2 > 0 && Math.abs(d1 - d2) < Math.max(3, d1 * 0.01)) { renameSync(tmp, base + ".mp4"); cuenta.hechos++; log(`ok ${rel} (${Math.round(d2)} s)`); }
  else { if (existsSync(tmp)) unlinkSync(tmp); cuenta.fallos++; log(`FALLO ${rel} ${d1} -> ${d2} ${(r.stderr || String(r.error ?? "")).slice(0, 200)}`); }
}
log("fin " + JSON.stringify(cuenta));
