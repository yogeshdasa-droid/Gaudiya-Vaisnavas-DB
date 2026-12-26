// The lines of a PDF with their letter (font, size) and place, for the books whose parts are known by their letter: the verse in
// bold, its reference in small italics… (26-12-2026: slokamrta.mjs, giti-guccha.mjs)
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import fs from "node:fs";
const require = createRequire(new URL("../ocr/pdfjs/x.js", import.meta.url));
const pdfjs = await import(pathToFileURL(require.resolve("pdfjs-dist/legacy/build/pdf.mjs")).href);

/** The letters of the old Sanskrit fonts (Balaram, ScaGoudy…) */
const BAL = { ä: "ā", Ä: "Ā", é: "ī", É: "Ī", ü: "ū", Ü: "Ū", å: "ṛ", Å: "Ṛ", è: "ṝ", È: "Ṝ", ì: "ṅ", Ì: "Ṅ", ï: "ñ", Ï: "Ñ", ö: "ṭ", Ö: "Ṭ", ò: "ḍ", Ò: "Ḍ", ë: "ṇ", Ë: "Ṇ", ç: "ś", Ç: "Ś", ñ: "ṣ", Ñ: "Ṣ", à: "ṁ", À: "Ṁ", ù: "ḥ", Ù: "Ḥ", ÿ: "ḷ", û: "ḹ" };
export const iast = (s) => s.replace(/[äÄéÉüÜåÅèÈìÌïÏöÖòÒëËçÇñÑàÀùÙÿû]/g, (c) => BAL[c]);

/** [{ n, w, h, lines: [{ x, y, size, font, bold, italic, runs: [{ s, italic, bold, size, font }], s }] }]: `font` and `size`, those of most of the line */
/** `turned`: sheets with two pages side by side, lying down (each half goes as a page of its own: `half` 0 or 1) */
export async function linesOf(file, { decode = (s) => s, from = 1, to = Infinity, turned = false } = {}) {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(file)), useSystemFonts: true, verbosity: 0 }).promise;
  const out = [];
  for (let n = from; n <= Math.min(to, doc.numPages); n++) {
    const p = await doc.getPage(n);
    const { items } = await p.getTextContent();
    await p.getOperatorList();
    const names = {}, whole = {};
    let lines = [];
    const halves = [lines, []];
    if (turned) for (const i of items) if (i.transform) (i.half = Math.abs(i.transform[1]) < 1 ? null : +(i.transform[5] > p.view[3] / 2)), (i.at = [i.transform[5] - (i.half ? p.view[3] / 2 : 0), p.view[2] - i.transform[4]]);
    for (const i of items) {
      if (!i.str || (turned && i.half === null)) continue;
      if (turned) lines = halves[i.half];
      const font = (names[i.fontName] ??= p.commonObjs.has(i.fontName) ? p.commonObjs.get(i.fontName).name.replace(/^.*\+/, "") : i.fontName);
      whole[i.fontName] ??= p.commonObjs.has(i.fontName) ? p.commonObjs.get(i.fontName).name : i.fontName;
      const size = Math.round(Math.hypot(i.transform[2], i.transform[3]) * 10) / 10;
      const [x, y] = i.at ?? [i.transform[4], i.transform[5]];
      let l = lines.at(-1);
      // (the number of a note, small and higher, is of the line that it goes on)
      const raised = l && size < l.first * 0.75 && y > l.y && y - l.y < 7 && x > l.to - 3 && x < l.to + 12;
      if (!l || (!raised && Math.abs(l.y - y) > Math.max(3, size * 0.35)) || x < l.to - 40) {
        if (!i.str.trim()) continue;
        lines.push((l = { x, y, to: x, first: size, runs: [] }));
      }
      const last = l.runs.at(-1);
      let s = decode(i.str, whole[i.fontName]).normalize("NFC");
      // (a letter that says it has no width, «praṇ amāmi»: the space after it is its own)
      if (l.narrow && !s.trim() && i.width < size * 0.2) continue;
      const wide = l.narrow || 0.18;
      l.narrow = i.width < 0.1 && /^\S{1,5}$/.test(s) ? (/[ḥṁṃ]$/.test(s) ? 0.72 : 3) : 0; // (no word ends in the others)
      if (last && x - l.to > size * wide && !/\s$/.test(last.s) && !/^\s/.test(s)) s = " " + s;
      const run = { s, font, size, bold: /bold/i.test(font), italic: /italic/i.test(font) };
      if (last && last.font === font && Math.abs(last.size - size) < 0.05) last.s += s;
      else l.runs.push(run);
      l.to = Math.max(l.to, x + i.width);
    }
    for (const l of halves.flat()) {
      const by = new Map();
      for (const r of l.runs) by.set(`${r.font}|${r.size}`, (by.get(`${r.font}|${r.size}`) ?? 0) + r.s.replace(/\s/g, "").length);
      const [k] = [...by].sort((a, b) => b[1] - a[1])[0];
      [l.font, l.size] = [k.split("|")[0], +k.split("|")[1]];
      l.bold = /bold/i.test(l.font);
      l.italic = /italic/i.test(l.font);
      l.s = l.runs.map((r) => r.s).join("").replace(/\s+/g, " ").trim();
    }
    if (turned) for (const half of [0, 1]) out.push({ n, half, w: p.view[3] / 2, h: p.view[2], lines: halves[half].filter((l) => l.s) });
    else out.push({ n, w: p.view[2], h: p.view[3], lines: lines.filter((l) => l.s) });
    p.cleanup();
  }
  return out;
}

/** Joins lines cut with a hyphen: «detach-/ment» → «detachment», «çré-/gurave» as it is; which one, what the rest of the book writes. */
export function joiner(words) {
  const n = new Map();
  for (const w of words) n.set(w, (n.get(w) ?? 0) + 1);
  const count = (w) => n.get(w.toLowerCase()) ?? 0;
  return (a, b) => {
    // (a word in italics cut in two, with the marks of its italics)
    if (/-\u0002$/.test(a) && /^\u0001/.test(b)) [a, b] = [a.slice(0, -1), b.slice(1)];
    if (!/[\p{L}\p{M}]-$/u.test(a)) return `${a} ${b}`.replace(/\s+/g, " ");
    const x = /[\p{L}\p{M}'’-]+-$/u.exec(a)[0], y = /^[\p{L}\p{M}'’-]*/u.exec(b)[0];
    const one = count(x.slice(0, -1) + y), two = count(x + y);
    const sanskrit = /[āīūṛṝḷṅñṭḍṇśṣṁḥ]/.test(x + y);
    return one > two || (one === two && !sanskrit && /^[a-z]/.test(y)) ? a.slice(0, -1) + b : a + b;
  };
}
/** The words of some lines, for `joiner` (without the piece cut at the end of each one) */
export const wordsOf = (lines) => lines.flatMap((l) => l.toLowerCase().replace(/\S+-$/, "").match(/[\p{L}\p{M}'’-]+/gu) ?? []);

/** The lines of a PDF from where each letter is, one by one: for those whose letters with signs come apart, in another font (their
 *  place in the line is left as a blank), or say that they have no width. `width(c, font)`: how wide a letter is, in parts of its
 *  size (if it is not what the font says). A space is where there is a gap. The same shape as linesOf */
export async function placedLines(file, { decode = (s) => s, width = () => null, keep = () => true, turn = false, gap = 0.15, from = 1, to = Infinity } = {}) {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(file)), useSystemFonts: true, verbosity: 0 }).promise;
  const { OPS } = pdfjs, out = [];
  const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  for (let n = from; n <= Math.min(to, doc.numPages); n++) {
    const p = await doc.getPage(n), { fnArray, argsArray } = await p.getOperatorList(), glyphs = [];
    let s = { ctm: [1, 0, 0, 1, 0, 0], font: null, size: 1, char: 0, word: 0, h: 1, lead: 0 }, tm = [1, 0, 0, 1, 0, 0], tl = tm;
    const stack = [];
    const move = (x, y) => (tm = tl = mul(tl, [1, 0, 0, 1, x, y]));
    fnArray.forEach((f, i) => {
      const a = argsArray[i] ?? [];
      if (f === OPS.save) stack.push({ ...s });
      else if (f === OPS.restore) s = stack.pop() ?? s;
      else if (f === OPS.paintFormXObjectBegin) { stack.push({ ...s }); if (a[0]) s.ctm = mul(s.ctm, a[0]); }
      else if (f === OPS.paintFormXObjectEnd) s = stack.pop() ?? s;
      else if (f === OPS.transform) s.ctm = mul(s.ctm, a);
      else if (f === OPS.beginText) tm = tl = [1, 0, 0, 1, 0, 0];
      else if (f === OPS.setTextMatrix) tm = tl = [...(a.length === 6 ? a : a[0])];
      else if (f === OPS.moveText) move(a[0], a[1]);
      else if (f === OPS.setLeadingMoveText) { s.lead = -a[1]; move(a[0], a[1]); }
      else if (f === OPS.nextLine) move(0, -s.lead);
      else if (f === OPS.setLeading) s.lead = -a[0];
      else if (f === OPS.setCharSpacing) s.char = a[0];
      else if (f === OPS.setWordSpacing) s.word = a[0];
      else if (f === OPS.setHScale) s.h = a[0] / 100;
      else if (f === OPS.setFont) { s.font = p.commonObjs.has(a[0]) ? p.commonObjs.get(a[0]) : { name: a[0] }; s.size = a[1]; }
      else if (f === OPS.showText) {
        for (const g of a[0]) {
          if (typeof g === "number") { tm = mul(tm, [1, 0, 0, 1, (-g * s.size * s.h) / 1000, 0]); continue; }
          if (!g) continue;
          const m = mul(s.ctm, tm), size = Math.hypot(m[2], m[3]) * s.size, scale = (Math.hypot(m[0], m[1]) * s.size * s.h), c = decode(g.unicode ?? "", s.font?.name ?? "").normalize("NFC");
          const own = width(c, s.font?.name ?? "");
          const placed = { c, x: m[4], y: m[5], to: m[4] + (own ?? g.width / 1000) * scale, size: Math.round(size * 10) / 10, font: (s.font?.name ?? "").replace(/^.*\+/, "") };
          if (c.trim() && keep(placed)) glyphs.push(placed);
          tm = mul(tm, [1, 0, 0, 1, ((g.width / 1000) * s.size + s.char + (g.isSpace ? s.word : 0)) * s.h, 0]);
        }
      }
    });
    const lines = [];
    for (const g of glyphs) {
      const l = lines.findLast((k) => Math.abs(k.y - g.y) < 2.5);
      if (l) l.glyphs.push(g);
      else lines.push({ y: g.y, glyphs: [g] });
    }
    for (const l of lines) {
      l.glyphs.sort((a, b) => a.x - b.x);
      l.s = "";
      const by = new Map();
      let end = null, last = null;
      for (const g of l.glyphs) {
        const other = turn && last && /italic/i.test(last.font) !== /italic/i.test(g.font) && /\p{L}$/u.test(last.c) && /^\p{L}/u.test(g.c);
        l.s += (end !== null && (other || g.x - end > g.size * gap) ? " " : "") + g.c;
        last = g;
        end = Math.max(end ?? g.to, g.to);
        by.set(`${g.font}|${g.size}`, (by.get(`${g.font}|${g.size}`) ?? 0) + 1);
      }
      const [font, size] = [...by].sort((a, b) => b[1] - a[1])[0][0].split("|");
      Object.assign(l, { x: l.glyphs[0].x, to: end, font, size: +size, bold: /bold/i.test(font), italic: /italic/i.test(font) });
    }
    out.push({ n, w: p.view[2], h: p.view[3], lines: lines.sort((a, b) => b.y - a.y) });
    p.cleanup();
  }
  return out;
}
