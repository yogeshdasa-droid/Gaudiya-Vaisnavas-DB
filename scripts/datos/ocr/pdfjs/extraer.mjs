// node extraer.mjs <pdf> <outDir> [first] [count]  → outDir/p0001.png …
// For scans stored as «background + text with transparency» (Internet Archive, JBIG2 mask) that Windows draws
// almost blank: takes the largest image of each page and puts it on white (alpha → white), grey PNG.
import fs from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
const [, , pdf, outDir, first = "1", count = "0"] = process.argv;
fs.mkdirSync(outDir, { recursive: true });
const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(pdf)), verbosity: 0, isOffscreenCanvasSupported: false }).promise;
const a = +first, b = +count ? Math.min(doc.numPages, a + +count - 1) : doc.numPages;
const IMG = new Set([pdfjs.OPS.paintImageXObject, pdfjs.OPS.paintInlineImageXObject]);
let empty = 0;
for (let i = a; i <= b; i++) {
  const out = path.join(outDir, `p${String(i).padStart(4, "0")}.png`);
  if (fs.existsSync(out)) continue;
  const page = await doc.getPage(i);
  const ops = await page.getOperatorList();
  let best = null;
  for (let k = 0; k < ops.fnArray.length; k++) {
    if (!IMG.has(ops.fnArray[k])) continue;
    const arg = ops.argsArray[k][0];
    const o = typeof arg === "string" ? await new Promise((r) => (arg.startsWith("g_") ? page.commonObjs : page.objs).get(arg, r)) : arg;
    if (o?.data && (!best || o.width * o.height > best.width * best.height)) best = o;
  }
  if (!best) { empty++; page.cleanup(); continue; }
  const { width: w, height: h, data, kind } = best;
  const png = new PNG({ width: w, height: h, colorType: 0, inputColorType: 0, bitDepth: 8 });
  const g = Buffer.alloc(w * h);
  if (kind === 3) for (let p = 0; p < w * h; p++) { const al = data[p * 4 + 3] / 255; const y = 0.299 * data[p * 4] + 0.587 * data[p * 4 + 1] + 0.114 * data[p * 4 + 2]; g[p] = Math.round(y * al + 255 * (1 - al)); }
  else if (kind === 2) for (let p = 0; p < w * h; p++) g[p] = Math.round(0.299 * data[p * 3] + 0.587 * data[p * 3 + 1] + 0.114 * data[p * 3 + 2]);
  else { const row = (w + 7) >> 3; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) g[y * w + x] = (data[y * row + (x >> 3)] >> (7 - (x & 7))) & 1 ? 255 : 0; }
  png.data = g;
  fs.writeFileSync(out, PNG.sync.write(png, { colorType: 0, inputColorType: 0 }));
  page.cleanup();
}
console.log(`pages ${a}-${b} of ${doc.numPages} → ${outDir}${empty ? ` (${empty} without image)` : ""}`);
