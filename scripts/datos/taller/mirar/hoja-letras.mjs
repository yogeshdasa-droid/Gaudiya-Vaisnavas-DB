// A sheet with the shapes that letras-dibujadas.mjs found, to say which letter each one is: 16 in each row, in their order.
//   node hoja-letras.mjs <pdf> <dib.json> <out.png> [from] [to]
import fs from "node:fs"; import * as mupdf from "mupdf";
const [pdf, j, out, a = 0, b = 999] = process.argv.slice(2), d = JSON.parse(fs.readFileSync(j)), doc = mupdf.Document.openDocument(fs.readFileSync(pdf), "application/pdf");
const S = d.shapes.slice(+a, +b), K = 3.4, W = 92, H = 84, COLS = 16, rows = Math.ceil(S.length / COLS), pm = new mupdf.Pixmap(mupdf.ColorSpace.DeviceRGB, [0, 0, W * COLS, H * rows], false); const st = pm.getStride(), px = new Uint8Array(st * H * rows).fill(255); // (not the pixmap’s own: its memory moves)
S.forEach((s, i) => {
  const [p, x, y, w, h] = s.where[0], X = (i % COLS) * W, Y = Math.floor(i / COLS) * H, page = doc.loadPage(p - 1), x0 = x - 3, y0 = y - 4, cw = Math.min(W - 2, Math.round((w + 6) * K)), ch = Math.min(H - 2, Math.round((h + 8) * K));
  const q = new mupdf.Pixmap(mupdf.ColorSpace.DeviceRGB, [0, 0, cw, ch], false); q.clear(255); const dev = new mupdf.DrawDevice([K, 0, 0, K, -x0 * K, -y0 * K], q); page.run(dev, mupdf.Matrix.identity); dev.close(); const qp = q.getPixels(), qs = q.getStride();
  for (let r = 0; r < ch; r++) for (let c = 0; c < cw; c++) { const inside = c / K > 2.2 && c / K < w + 3.8; for (let n = 0; n < 3; n++) px[(Y + r + 1) * st + (X + c + 1) * 3 + n] = inside ? qp[r * qs + c * 3 + n] : 255 - (255 - qp[r * qs + c * 3 + n]) * 0.25; }
  for (let r = 0; r < H; r++) { px[(Y + r) * st + X * 3] = 200; px[(Y + r) * st + X * 3 + 1] = 60; px[(Y + r) * st + X * 3 + 2] = 60; } for (let c = 0; c < W; c++) { const o = Y * st + (X + c) * 3; px[o] = 200; px[o + 1] = 60; px[o + 2] = 60; }
});
pm.getPixels().set(px); fs.writeFileSync(out, pm.asPNG()); S.forEach((s, i) => process.stdout.write(`${+a + i}:${s.n} `));
