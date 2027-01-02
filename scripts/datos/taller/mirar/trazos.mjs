// What a page of a PDF draws that is not text: paths, pictures…   node trazos.mjs <pdf> <page>
import fs from "node:fs"; import * as mupdf from "mupdf";
const [pdf, p] = process.argv.slice(2), doc = mupdf.Document.openDocument(fs.readFileSync(pdf), "application/pdf"), n = {}, out = [];
const add = (k, x) => { n[k] = (n[k] ?? 0) + 1; if (out.length < 24) out.push(k + " " + x); };
const walk = (path) => { let s = ""; path.walk({ moveTo: (x, y) => (s += `M${x.toFixed(1)},${y.toFixed(1)}`), lineTo: (x, y) => (s += `L${x.toFixed(1)},${y.toFixed(1)}`), curveTo: (a, b, c, d, e, f) => (s += `C${e.toFixed(1)},${f.toFixed(1)}`), closePath: () => (s += "Z") }); return s; };
doc.loadPage(p - 1).run(new mupdf.Device({ fillPath: (path, eo, m, cs, c) => add("fill", `${m.map((x) => +x.toFixed(2))} ${c.map((x) => +x.toFixed(2))} ${walk(path).slice(0, 150)}`), strokePath: (path, st, m) => add("stroke", walk(path).slice(0, 60)), clipPath: () => add("clip", ""), fillText: () => (n.text = (n.text ?? 0) + 1), ignoreText: () => (n.ignored = (n.ignored ?? 0) + 1), fillImage: (i, m) => add("image", `${i.getWidth()}x${i.getHeight()} ${m.map((x) => Math.round(x))}`), fillImageMask: (i, m) => add("mask", `${i.getWidth()}x${i.getHeight()} ${m.map((x) => Math.round(x))}`) }), mupdf.Matrix.identity);
console.log(n); console.log(out.join("\n"));
