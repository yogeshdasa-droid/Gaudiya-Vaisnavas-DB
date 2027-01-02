// pieces of pages, one below another, to read them: node har-crops.mjs <vol> <out.jpg> page:top%:bottom% …
import * as mupdf from "file:///O:/Whispers/Bio-DataBase/scripts/datos/taller/node_modules/mupdf/dist/mupdf.js";
import fs from "node:fs";
const [vol, out, ...list] = process.argv.slice(2), D = "O:/Gaudiya Vaisnavas DB/Taller de libros/harmonist/";
const doc = mupdf.Document.openDocument(fs.readFileSync(D + fs.readdirSync(D).find((f) => f.startsWith("The Harmonist Vol " + vol) && f.endsWith(".pdf"))), "application/pdf");
const C = +(process.env.COLS ?? 3), W = +(process.env.W ?? 560), items = list.map((x) => { const [p, a = 0, b = 100] = x.split(":").map(Number); const pg = doc.loadPage(p - 1), r = pg.getBounds(), k = W / r[2]; return { p, pg, k, y0: (r[3] * a) / 100, y1: (r[3] * b) / 100, h: ((r[3] * (b - a)) / 100) * k }; });
const cols = Array.from({ length: C }, () => []); const tall = cols.map(() => 0); for (const i of items) { const c = tall.indexOf(Math.min(...tall)); i.x = c * (W + 8); i.y = tall[c]; tall[c] += i.h + 18; cols[c].push(i); }
const sheet = new mupdf.Pixmap(mupdf.ColorSpace.DeviceRGB, [0, 0, C * (W + 8), Math.ceil(Math.max(...tall))], false); sheet.clear(255);
const dev = new mupdf.DrawDevice(mupdf.Matrix.identity, sheet), font = new mupdf.Font("Helvetica");
for (const i of items) { const clip = new mupdf.Path(); clip.rect(i.x, i.y + 16, i.x + W, i.y + 16 + i.h); dev.clipPath(clip, false, mupdf.Matrix.identity); i.pg.run(dev, [i.k, 0, 0, i.k, i.x, i.y + 16 - i.y0 * i.k]); dev.popClip(); const t = new mupdf.Text(); t.showString(font, [13, 0, 0, -13, i.x + 4, i.y + 13], String(i.p)); dev.fillText(t, mupdf.Matrix.identity, mupdf.ColorSpace.DeviceRGB, [1, 0, 0], 1); }
dev.close(); fs.writeFileSync(out, sheet.asJPEG(80, false));
