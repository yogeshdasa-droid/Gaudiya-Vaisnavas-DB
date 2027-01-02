// The printed issues of Rays of The Harmonist whose PDF has real letters, read from it (descifra.mjs): the app had them with their two columns mixed
// line by line, and without the big letters of the beginnings.   node rays-lee.mjs <ids with commas>      → <taller>/harmonist/rays/<id>.json   (1-1-2027)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { decipher } from "./descifra.mjs";
const OUT = "O:/Gaudiya Vaisnavas DB/Taller de libros/harmonist/rays", J = JSON.parse(fs.readFileSync(path.join(os.tmpdir(), "rpdf.json"), "utf8"));
fs.mkdirSync(OUT, { recursive: true });
for (const id of process.argv[2].split(",")) {
  const f = path.join(OUT, `${id}.json`), t0 = Date.now();
  if (fs.existsSync(f) && !process.argv.includes("--otra-vez")) continue;
  try { const r = await decipher(J[id].f, { most: 10, big: true }); fs.writeFileSync(f, JSON.stringify({ pages: r.pages, quality: r.quality, doubts: r.doubts, table: r.table })); console.log(`${id}: ${r.pages.length} páginas, ${(r.quality * 100).toFixed(1)} %, ${r.doubts.length} dudas, ${Math.round((Date.now() - t0) / 1000)} s`); }
  catch (e) { console.log(`${id}: ${String(e.stack ?? e).slice(0, 300)}`); }
}
