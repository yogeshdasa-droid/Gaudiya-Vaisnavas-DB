// a sheet with small pictures of many pages, with their number: node har-sheet.mjs <pdf> <out.jpg> <from> <to> <step> [cols] [width]
import * as mupdf from "file:///O:/Whispers/Bio-DataBase/scripts/datos/taller/node_modules/mupdf/dist/mupdf.js";
import fs from "node:fs";
const [pdf, out, from, to, step = 1, cols = 6, w = 260] = process.argv.slice(2);
const doc = mupdf.Document.openDocument(fs.readFileSync(pdf), "application/pdf"), list = [];
const inList = from.includes(",") ? from.split(",").map(Number) : null;
for (let p = inList ? 0 : +from; inList ? p < inList.length : p <= Math.min(+to, doc.countPages()); p += inList ? 1 : +step) list.push(inList ? inList[p] : p);
const W = +w, H = Math.round(W * 1.36), C = +cols, rows = Math.ceil(list.length / C);
const sheet = new mupdf.Pixmap(mupdf.ColorSpace.DeviceRGB, [0, 0, C * W, rows * (H + 14)], false); sheet.clear(255);
const dev = new mupdf.DrawDevice(mupdf.Matrix.identity, sheet), font = new mupdf.Font("Helvetica");
list.forEach((p, i) => {
  const page = doc.loadPage(p - 1), b = page.getBounds(), k = Math.min(W / (b[2] - b[0]), H / (b[3] - b[1])), x = (i % C) * W, y = Math.floor(i / C) * (H + 14);
  page.run(dev, [k, 0, 0, k, x - b[0] * k, y + 14 - b[1] * k]);
  const t = new mupdf.Text(); t.showString(font, [12, 0, 0, -12, x + 4, y + 11], String(p)); dev.fillText(t, mupdf.Matrix.identity, mupdf.ColorSpace.DeviceRGB, [1, 0, 0], 1);
});
dev.close(); fs.writeFileSync(out, sheet.asJPEG(78, false)); console.log(list.length, "pages of", doc.countPages());
