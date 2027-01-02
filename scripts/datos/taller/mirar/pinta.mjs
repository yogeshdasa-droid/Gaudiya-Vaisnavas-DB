// A page of a PDF as a picture.   node pinta.mjs <pdf> <page> <out.png> [scale]
import fs from "node:fs"; import * as mupdf from "mupdf";
const [pdf, p, out, k = "1.6"] = process.argv.slice(2), doc = mupdf.Document.openDocument(fs.readFileSync(pdf), "application/pdf");
fs.writeFileSync(out, doc.loadPage(p - 1).toPixmap(mupdf.Matrix.scale(+k, +k), mupdf.ColorSpace.DeviceRGB, false).asPNG());
