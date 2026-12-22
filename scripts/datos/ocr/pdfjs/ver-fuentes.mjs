// node ver-fuentes.mjs <pdf> [first] [count]: each line of text with its font, size and position (to study a PDF's layout)
import fs from "node:fs";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
const [, , pdf, first = "1", count = "2"] = process.argv;
const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(pdf)), verbosity: 0, isOffscreenCanvasSupported: false }).promise;
for (let p = +first; p < +first + +count && p <= doc.numPages; p++) {
  const page = await doc.getPage(p);
  const vp = page.getViewport({ scale: 1 });
  await page.getOperatorList(); // loads the fonts into commonObjs
  const tc = await page.getTextContent();
  console.log(`=== page ${p} (${vp.width.toFixed(0)}×${vp.height.toFixed(0)})`);
  for (const it of tc.items) {
    if (!it.str.trim()) continue;
    let name = it.fontName;
    try { name = page.commonObjs.get(it.fontName).name; } catch {}
    const [a, b, , , x, y] = it.transform;
    console.log(`${y.toFixed(0).padStart(4)} ${x.toFixed(0).padStart(4)}-${(x + it.width).toFixed(0).padStart(4)} ${Math.hypot(a, b).toFixed(1).padStart(5)} ${name.padEnd(28)} ${it.str.slice(0, 70)}`);
  }
}
