// node rotos-informe.mjs <carpeta de rotos-preparar>   (09-12-2026) → informe.md para Whisper: qué sale bien, qué no,
// y qué libros parecidos hay ya en la app (para elegir).
import fs from "node:fs";
import path from "node:path";

const dir = process.argv[2];
const inf = JSON.parse(fs.readFileSync(path.join(dir, "informe.json"), "utf8"));
const nota = (e) => {
  if (e.error || !e.despues) return "mal";
  const { badPerMil: b, inVocab: v, diacritics: d } = e.despues;
  if (b <= 3 && (v >= 80 || d < 100)) return "bien";
  if (b <= 1 && v >= 65) return "bien"; // the words are right; the author spells some names his own way
  if (b <= 4 && v >= 60) return "regular";
  return "mal";
};
const grupos = { bien: [], regular: [], mal: [] };
for (const e of inf) grupos[nota(e)].push(e);
const linea = (e) => {
  const q = e.despues ? `${e.pages} pp · raros ${e.despues.badPerMil}‰ · diacríticos bien ${e.despues.inVocab}%` : e.error;
  let s = `- **[${e.id}]** ${e.autor} — *${e.title}* (${q})`;
  if (e.parecidos?.length) s += "\n" + e.parecidos.map((p) => `  - ya en la app: #${p.id} *${p.title}* (${p.dir}, ${p.kb} KB)`).join("\n");
  return s;
};
let md = `# PDF de «rotos» (${inf.length}) — ${new Date().toLocaleDateString("es-ES")}\n\n`;
md += "«raros» = símbolos que siguen sin descifrar por cada mil letras (bien: ≤ 3). «diacríticos bien» = palabras con ā, ś, ṛ… que existen en los demás libros de la app.\n\n";
const titulo = { bien: "Salen bien (se pueden meter)", regular: "Regular (se leen, con algunos fallos)", mal: "Mal (no se pueden descifrar bien)" };
for (const k of ["bien", "regular", "mal"]) {
  const g = grupos[k];
  const rep = g.filter((e) => e.parecidos?.length).length;
  md += `## ${titulo[k]}: ${g.length} (${rep} con un libro parecido en la app)\n\n${g.map(linea).join("\n")}\n\n`;
}
fs.writeFileSync(path.join(dir, "informe.md"), md);
console.log(Object.fromEntries(Object.entries(grupos).map(([k, g]) => [k, `${g.length} (parecidos ${g.filter((e) => e.parecidos?.length).length})`])));
