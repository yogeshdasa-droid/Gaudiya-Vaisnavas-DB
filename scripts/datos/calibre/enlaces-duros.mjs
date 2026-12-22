// node enlaces-duros.mjs [--dry]   (07-12-2026, Whisper: «haz los enlaces duros»)
// Cada libro de las carpetas de autor de la Biblioteca que es IDÉNTICO a uno de Calibre (repetidos.json, de repetidos.mjs)
// se cambia por un enlace duro (hard link) al archivo de Calibre: las dos rutas siguen funcionando, el disco lo guarda una vez.
// Antes de tocar nada vuelve a comprobar tamaño + SHA-1; si ya son el mismo archivo (mismo «ino») lo salta.
// Lo hecho va a enlaces-duros.log (ruta TAB destino). Para deshacer uno: copiar el archivo de Calibre encima (ya no enlace).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const dry = process.argv.includes("--dry");
const { iguales } = JSON.parse(fs.readFileSync(path.join(AQUI, "repetidos.json"), "utf8"));
const LOG = path.join(AQUI, "enlaces-duros.log");
const sha = (p) => crypto.createHash("sha1").update(fs.readFileSync(p)).digest("hex");
let hechos = 0, ya = 0, distintos = 0, faltan = 0, errores = 0, ahorro = 0;
for (const { carpeta, calibre } of iguales) {
  try {
    if (!fs.existsSync(carpeta) || !fs.existsSync(calibre)) { faltan++; console.log("FALTA", carpeta); continue; }
    const a = fs.statSync(carpeta, { bigint: true }), b = fs.statSync(calibre, { bigint: true });
    if (a.ino === b.ino && a.dev === b.dev) { ya++; continue; }
    if (a.size !== b.size || sha(carpeta) !== sha(calibre)) { distintos++; console.log("DISTINTO (no se toca)", carpeta); continue; }
    if (dry) { hechos++; ahorro += Number(a.size); continue; }
    const tmp = carpeta + ".enlace-tmp";
    if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    fs.linkSync(calibre, tmp);
    fs.renameSync(tmp, carpeta); // sustituye la copia en un solo paso
    const c = fs.statSync(carpeta, { bigint: true });
    if (c.ino !== b.ino || sha(carpeta) !== sha(calibre)) throw new Error("comprobación final fallida");
    fs.appendFileSync(LOG, `${carpeta}\t${calibre}\n`);
    hechos++; ahorro += Number(a.size);
  } catch (e) {
    errores++; console.log("ERROR", carpeta, String(e));
  }
}
console.log(`${dry ? "(PRUEBA) " : ""}enlazados ${hechos} · ya eran enlace ${ya} · distintos ${distintos} · no existen ${faltan} · errores ${errores} · espacio recuperado ${(ahorro / 1073741824).toFixed(2)} GB`);
