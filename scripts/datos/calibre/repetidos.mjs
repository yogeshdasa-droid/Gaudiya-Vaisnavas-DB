// node repetidos.mjs   (07-12-2026, solo lectura: NO borra nada)
// Libros repetidos entre la biblioteca de Calibre (Biblioteca\Whisper Library) y las demás carpetas de la Biblioteca.
//  1) IDÉNTICOS: mismo tamaño y mismo contenido (SHA-1) → se puede borrar una de las dos copias sin perder nada.
//  2) MISMO TÍTULO, archivo distinto (otra edición, otro escaneo…) → mirarlos a mano.
// Escribe repetidos.md y repetidos.json junto a este script.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const BIB = "O:/Gaudiya Vaisnavas DB/Biblioteca";
const CAL = path.join(BIB, "Whisper Library");
const EXT = new Set([".pdf", ".epub", ".mobi", ".azw3", ".djvu", ".doc", ".docx"]);
const SKIP = new Set(["Whisper Library", "Srila Gurudeva Videos", "Srila Gurudeva mp3", "Srila Gurudeva Images", "Convert Test"]);

const walk = (d, out = []) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (EXT.has(path.extname(e.name).toLowerCase())) out.push({ p, size: fs.statSync(p).size });
  }
  return out;
};
const sha = (p) => crypto.createHash("sha1").update(fs.readFileSync(p)).digest("hex");
const fold = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\(\d+\)/g, " ")
  .replace(/ - [^-]*$/, " ").replace(/[^a-z0-9]+/g, " ").replace(/\b(the|a|an|of|and|sri|srila|srimad|by|ed|edition|pdf)\b/g, " ").replace(/\s+/g, " ").trim();

const cal = walk(CAL);
const otros = fs.readdirSync(BIB, { withFileTypes: true }).filter((e) => e.isDirectory() && !SKIP.has(e.name)).flatMap((e) => walk(path.join(BIB, e.name)));
console.log(`Calibre: ${cal.length} libros · otras carpetas: ${otros.length}`);

// 1) idénticos (primero por tamaño, luego contenido)
const bySize = new Map();
for (const f of cal) (bySize.get(f.size) ?? bySize.set(f.size, []).get(f.size)).push(f);
const hashes = new Map();
const h = (f) => hashes.get(f.p) ?? (hashes.set(f.p, sha(f.p)), hashes.get(f.p));
const iguales = [];
for (const o of otros) {
  const cand = bySize.get(o.size);
  if (!cand) continue;
  const m = cand.find((c) => h(c) === h(o));
  if (m) iguales.push({ carpeta: o.p, calibre: m.p, size: o.size });
}
// 2) mismo título, archivo distinto
const calTitle = new Map();
for (const f of cal) {
  const t = fold(path.basename(path.dirname(f.p)));
  if (t.length > 6) (calTitle.get(t) ?? calTitle.set(t, []).get(t)).push(f);
}
const yaIguales = new Set(iguales.map((x) => x.carpeta));
const parecidos = [];
for (const o of otros) {
  if (yaIguales.has(o.p)) continue;
  const t = fold(path.basename(o.p, path.extname(o.p)));
  const m = calTitle.get(t);
  if (m) parecidos.push({ carpeta: o.p, calibre: m[0].p, sizeCarpeta: o.size, sizeCalibre: m[0].size });
}
const mb = (n) => (n / 1048576).toFixed(1) + " MB";
const total = iguales.reduce((a, x) => a + x.size, 0);
const rel = (p) => path.relative(BIB, p);
const porCarpeta = {};
for (const x of iguales) { const k = rel(x.carpeta).split(path.sep)[0]; porCarpeta[k] = (porCarpeta[k] ?? 0) + 1; }
let md = `# Libros repetidos entre Calibre y la Biblioteca (${new Date().toLocaleDateString("es-ES")})\n\n`;
md += `Calibre (Whisper Library): ${cal.length} libros · otras carpetas de la Biblioteca: ${otros.length} libros.\n\n`;
md += `## 1. Idénticos (mismo contenido): ${iguales.length} archivos, ${mb(total)}\n\n`;
md += Object.entries(porCarpeta).sort((a, b) => b[1] - a[1]).map(([k, n]) => `- **${k}**: ${n}`).join("\n") + "\n\n";
md += iguales.map((x) => `- ${rel(x.carpeta)}\n  = ${rel(x.calibre)} (${mb(x.size)})`).join("\n") + "\n\n";
md += `## 2. Mismo título, archivo distinto: ${parecidos.length}\n\n`;
md += parecidos.map((x) => `- ${rel(x.carpeta)} (${mb(x.sizeCarpeta)})\n  ~ ${rel(x.calibre)} (${mb(x.sizeCalibre)})`).join("\n") + "\n";
fs.writeFileSync(path.join(AQUI, "repetidos.md"), md);
fs.writeFileSync(path.join(AQUI, "repetidos.json"), JSON.stringify({ iguales, parecidos }, null, 1));
console.log(`idénticos: ${iguales.length} (${mb(total)}) · mismo título distinto archivo: ${parecidos.length}`);
console.log(porCarpeta);
