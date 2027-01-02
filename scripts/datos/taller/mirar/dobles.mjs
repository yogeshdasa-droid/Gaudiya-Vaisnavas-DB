// pages that were photographed twice: nearly the same words as one of the four before it
import { pathToFileURL } from "node:url";
import fs from "node:fs";
const { pageOf } = await import(pathToFileURL("O:/Whispers/Bio-DataBase/scripts/datos/taller/harmonist-paginas.mjs"));
for (const vol of process.argv.slice(2)) {
  const n = fs.readdirSync(`O:/Gaudiya Vaisnavas DB/Taller de libros/harmonist/paginas/${vol}`).filter((f) => f.endsWith(".json")).length, set = [];
  for (let p = 1; p <= n; p++) set[p] = new Set((pageOf(vol, p)?.words ?? []).map((w) => w[4].toLowerCase()).filter((w) => w.length > 4));
  for (let p = 2; p <= n; p++) for (let q = Math.max(1, p - 6); q < p; q++) { if (set[p].size < 30 || set[q].size < 30) continue; const k = [...set[p]].filter((w) => set[q].has(w)).length / Math.min(set[p].size, set[q].size); if (k > 0.6) console.log(vol, `${q} = ${p}`, k.toFixed(2)); }
}
