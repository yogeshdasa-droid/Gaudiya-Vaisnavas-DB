// Reads the pages of the old Harmonist (the PDFs that harmonist-baja.mjs brought), with the English model of Tesseract: this magazine has
// hardly any signs, and with IAST it reads worse (four pages, 1-1-2027: 97 % of known words against 92 %). Each page is kept in a file,
// harmonist\paginas\<vol>\<page>.json, as lee.mjs does: if it is stopped, it goes on where it was. Lowest priority: it is not noticed.
//   node harmonist-lee.mjs [--tomos=25,26] [--a-la-vez=3]
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import * as mupdf from "mupdf";
import { HOME } from "./cambia.mjs";
import { TESS, words } from "./lee.mjs";

const DIR = path.join(HOME, "harmonist"), DATA = "C:/Program Files/Tesseract-OCR/tessdata";
const o = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const only = o("tomos")?.split(","), MANY = +o("a-la-vez", 3);
const run = (file, dpi) => new Promise((res, rej) => {
  const p = execFile(TESS, [file, "stdout", "--tessdata-dir", DATA, "-l", "eng", "--psm", "3", "--dpi", String(dpi), "-c", "tessedit_create_tsv=1"], { env: { ...process.env, OMP_THREAD_LIMIT: "1" }, windowsHide: true, maxBuffer: 1 << 26, timeout: 240000 }, (e, out) => (e ? rej(e) : res(out)));
  try { os.setPriority(p.pid, os.constants.priority.PRIORITY_LOW); } catch { /* (it has already ended) */ }
});
os.setPriority(os.constants.priority.PRIORITY_LOW);

for (const f of fs.readdirSync(DIR).filter((f) => f.endsWith(".pdf")).sort()) {
  const vol = /Vol (\d+)/.exec(f)?.[1];
  if (!vol || (only && !only.includes(vol))) continue;
  const to = path.join(DIR, "paginas", vol), t0 = Date.now();
  fs.mkdirSync(to, { recursive: true });
  const doc = mupdf.Document.openDocument(fs.readFileSync(path.join(DIR, f)), "application/pdf"), total = doc.countPages();
  fs.writeFileSync(path.join(to, "total.txt"), String(total));
  let next = 0, read = 0, bad = 0;
  const one = async () => {
    while (next < total) {
      const n = next++, out = path.join(to, String(n + 1).padStart(5, "0") + ".json");
      if (fs.existsSync(out)) continue;
      const png = path.join(os.tmpdir(), `harmonist-${process.pid}-${vol}-${n + 1}.png`); // (not in the disk of the volumes, that is being written)
      let r;
      try {
        const page = doc.loadPage(n), [x0, y0, x1, y1] = page.getBounds();
        // (the photo as it is, without making it bigger or smaller)
        let wide = 0;
        const dev = new mupdf.Device({ fillImage: (im) => { wide = Math.max(wide, im.getWidth()); } });
        page.run(dev, mupdf.Matrix.identity);
        dev.close();
        const k = Math.min(3600 / Math.max(x1 - x0, y1 - y0), Math.max(1700 / (x1 - x0), wide / (x1 - x0)));
        const pix = page.toPixmap(mupdf.Matrix.concat(mupdf.Matrix.translate(-x0, -y0), mupdf.Matrix.scale(k, k)), mupdf.ColorSpace.DeviceGray, false, true);
        fs.writeFileSync(png, pix.asPNG());
        pix.destroy(); page.destroy();
        r = { page: n + 1, size: [x1 - x0, y1 - y0].map((v) => Math.round(v * 10) / 10), words: words(await run(png, Math.round(k * 72)), k) };
      } catch (e) { r = { page: n + 1, error: String(e).slice(0, 300), words: [] }; bad++; }
      fs.rmSync(png, { force: true });
      fs.writeFileSync(out + ".x", JSON.stringify(r));
      fs.renameSync(out + ".x", out);
      read++;
    }
  };
  await Promise.all(Array.from({ length: MANY }, one));
  doc.destroy();
  console.log(`Vol ${vol}: ${read} leídas de ${total}, ${bad} mal, ${((Date.now() - t0) / 60000).toFixed(1)} min`);
}
