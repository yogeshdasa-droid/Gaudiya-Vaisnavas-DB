// A piece of a page of the old Harmonist, drawn and read again by itself: for its big letters (harmonist-capital.mjs) and for the lines that
// came out badly when the whole page was read (harmonist-relee.mjs).   (1-1-2027)
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import * as mupdf from "mupdf";
import { TESS } from "./lee.mjs";
import { DIR } from "./harmonist-paginas.mjs";

const DATA = "C:/Program Files/Tesseract-OCR/tessdata";
/** what Tesseract reads in a picture; «» if it cannot */
export const tess = (file, dpi, psm, more = []) => new Promise((res) => execFile(TESS, [file, "stdout", "--tessdata-dir", DATA, "-l", "eng", "--psm", String(psm), "--dpi", String(dpi), ...more], { env: { ...process.env, OMP_THREAD_LIMIT: "1" }, windowsHide: true, maxBuffer: 1 << 24, timeout: 60000 }, (e, out) => res(e ? "" : out)));
/** a grey picture, as Tesseract reads it */
export const pgm = (W, H, px) => Buffer.concat([Buffer.from(`P5\n${W} ${H}\n255\n`), Buffer.from(px)]);
export const openVolume = (vol) => mupdf.Document.openDocument(fs.readFileSync(path.join(DIR, fs.readdirSync(DIR).find((f) => f.startsWith(`The Harmonist Vol ${vol}`) && f.endsWith(".pdf")))), "application/pdf");
/** a rectangle of a page, in grey: { W, H, px, k } (k: points of the picture for each one of the page) */
export function piece(src, n, x0, y0, x1, y1, wide = 1750) {
  const page = src.loadPage(n - 1), b = page.getBounds(), k = wide / (b[2] - b[0]), W = Math.round((x1 - x0) * k), H = Math.round((y1 - y0) * k);
  const pix = new mupdf.Pixmap(mupdf.ColorSpace.DeviceGray, [0, 0, W, H], false);
  pix.clear(255);
  const dev = new mupdf.DrawDevice([k, 0, 0, k, -(x0 + b[0]) * k, -(y0 + b[1]) * k], pix);
  page.run(dev, mupdf.Matrix.identity); dev.close();
  const row = pix.getStride(), raw = pix.getPixels(), px = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) px.set(raw.subarray(y * row, y * row + W), y * W);
  pix.destroy(); page.destroy();
  return { W, H, px, k };
}
