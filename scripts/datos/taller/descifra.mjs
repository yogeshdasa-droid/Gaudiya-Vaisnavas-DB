// The books whose PDF has real letters, but in a font of its own: «K®ß√a» is «Kṛṣṇa» in one, «Kåñëa» in another, «K~!@a» in a third.
// No table is needed: some of their pages are drawn and read with the IAST model (lee.mjs), and each letter of the PDF is compared with
// what is read in its place. What is read the most times is what that letter is, in the whole book. So the text is the one that was
// typed, without the mistakes of a reading.
//   node descifra.mjs <pdf> <out.json> [--paginas=16] [--tabla=<json, by hand: «font|code|sign» or «family|sign» → letters>]
// out.json: { sections, quality, table, doubts } , with the shape of forma.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as mupdf from "mupdf";
import { corrector } from "./letras.mjs";
import { readPage } from "./lee.mjs";
import { OTHER, shape } from "./forma.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const pdfjs = await import(pathToFileURL(path.join(here, "../ocr/pdfjs/node_modules/pdfjs-dist/legacy/build/pdf.mjs")).href);
const OPS = pdfjs.OPS;
const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];

/** The letters of a page: { k: font | code | what the PDF says (some books have several fonts with one name, each one with its codes), u: what the PDF says, x, y (from the top, points), w, s: size }. */
async function letters(page) {
  const ops = await page.getOperatorList(), base = page.getViewport({ scale: 1 }).transform, out = [];
  let ctm = base, st = [], tm = [1, 0, 0, 1, 0, 0], lm = tm, font = null, size = 1, cs = 0, ws = 0, th = 1, lead = 0, rise = 0;
  for (let i = 0; i < ops.fnArray.length; i++) {
    const f = ops.fnArray[i], a = ops.argsArray[i];
    if (f === OPS.save) st.push([ctm, font, size, cs, ws, th, lead, rise]);
    else if (f === OPS.restore || f === OPS.paintFormXObjectEnd) { if (st.length) [ctm, font, size, cs, ws, th, lead, rise] = st.pop(); }
    else if (f === OPS.paintFormXObjectBegin) { st.push([ctm, font, size, cs, ws, th, lead, rise]); if (a[0]) ctm = mul(ctm, a[0]); }
    else if (f === OPS.transform) ctm = mul(ctm, a);
    else if (f === OPS.beginText) tm = lm = [1, 0, 0, 1, 0, 0];
    else if (f === OPS.setFont) { try { font = page.commonObjs.get(a[0]); } catch { font = null; } size = a[1]; }
    else if (f === OPS.setTextMatrix) tm = lm = a.length === 1 ? [...a[0]] : [...a];
    else if (f === OPS.setCharSpacing) cs = a[0];
    else if (f === OPS.setWordSpacing) ws = a[0];
    else if (f === OPS.setHScale) th = a[0] / 100;
    else if (f === OPS.setLeading) lead = -a[0];
    else if (f === OPS.setTextRise) rise = a[0];
    else if (f === OPS.moveText) tm = lm = mul(lm, [1, 0, 0, 1, a[0], a[1]]);
    else if (f === OPS.setLeadingMoveText) { lead = a[1]; tm = lm = mul(lm, [1, 0, 0, 1, a[0], a[1]]); }
    else if (f === OPS.nextLine) tm = lm = mul(lm, [1, 0, 0, 1, 0, lead]);
    else if (f === OPS.showText) for (const g of a[0]) {
      if (typeof g === "number") { tm = mul(tm, [1, 0, 0, 1, (-g / 1000) * size * th, 0]); continue; }
      if (!g) continue;
      const p = mul(ctm, mul(tm, [1, 0, 0, 1, 0, rise])), wide = g.width * (font?.fontMatrix?.[0] ?? 0.001) * size * th; // (not all the fonts are drawn in thousandths)
      const s = Math.hypot(p[2], p[3]) * Math.abs(size);
      // (only what is written from left to right: not the title on the back of the cover)
      if (s > 2 && Math.abs(p[1]) < Math.abs(p[0]) * 0.1) out.push({ k: `${font?.name ?? "?"}|${g.originalCharCode}|${g.unicode}`, u: g.unicode, sp: g.unicode === " " || g.unicode === "\u00a0", x: p[4], y: p[5], w: wide * Math.hypot(p[0], p[1]), s, no: !!font?.missingFile });
      tm = mul(tm, [1, 0, 0, 1, wide + (cs + (g.isSpace ? ws : 0)) * th, 0]);
    }
  }
  // letters drawn twice, one over the other, to look bold
  const seen = new Map();
  return out.filter((c) => {
    const l = seen.get(c.k) ?? seen.set(c.k, []).get(c.k), near = Math.max(0.6, Math.min(c.s * 0.16, c.w * 0.6));
    if (!c.sp && l.some((o) => Math.abs(o.x - c.x) < near && Math.abs(o.y - c.y) < near)) return false;
    l.push(c);
    return true;
  });
}

/** Without its spaces; the letter that comes after one knows it. */
const spaced = (l, space) => { let was = false; const out = []; for (const c of l) if (space(c)) was = true; else { if (was) c.after = true; was = false; out.push(c); } return out; };
/** A new word: there is a gap, or a smaller one with a space (the tight lines of a justified paragraph: «Iwillstandbeforehim»). */
const apart = (c, end) => c.x - end > c.s * (c.after ? 0.04 : 0.14);

/** The letters of a page → its lines, from the top; a line is broken where there is a wide empty space. */
function rows(ch) {
  const lines = [];
  for (const c of [...ch].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const l = lines.findLast((r) => Math.abs(r.y - c.y) < Math.max(c.s, r.s) * 0.3) ?? lines.slice(-4).find((r) => c.s < r.s * 0.75 && Math.abs(r.y - c.y) < r.s * 0.55); // (the small numbers of the notes)
    if (l) l.l.push(c); else lines.push({ y: c.y, s: c.s, l: [c] });
  }
  for (const r of lines) r.l = spaced(r.l.sort((a, b) => a.x - b.x), (c) => c.sp);
  // the empty strip between two columns: the same gap in most of the lines
  const wide = Math.ceil(Math.max(0, ...lines.flatMap((r) => r.l.map((c) => c.x + c.w)))) + 2, holes = new Uint16Array(wide), over = new Uint16Array(wide);
  if (wide < 6000) for (const r of lines) {
    let e = null;
    for (const c of r.l) { if (e !== null && c.x - e > c.s * 0.5) for (let x = Math.max(0, Math.ceil(e)); x < c.x; x++) holes[x]++; e = Math.max(e ?? 0, c.x + c.w); }
    if (r.l.length) for (let x = Math.max(0, Math.ceil(r.l[0].x)); x < e; x++) over[x]++;
  }
  const strip = (a, b) => { for (let x = Math.max(0, Math.ceil(a)); x < b; x++) if (holes[x] >= 8 && holes[x] > over[x] * 0.55) return true; return false; };
  // the margins of the text, where most of its lines begin and end: a verse beside them is not of the same line
  const usual = (of) => { const m = new Map(); for (const r of lines) for (const x of of(r.l)) m.set(Math.round(x), (m.get(Math.round(x)) ?? 0) + 1); const n = (x) => (m.get(x - 1) ?? 0) + (m.get(x) ?? 0) + (m.get(x + 1) ?? 0), x = [...m.keys()].sort((a, b) => n(b) - n(a))[0]; return x !== undefined && n(x) >= Math.max(8, lines.length * 0.3) ? x : null; };
  const news = (l) => l.filter((c, i) => !i || c.x - l[i - 1].x - l[i - 1].w > c.s * 0.5), left = usual((l) => news(l).map((c) => c.x)), right = usual((l) => l.filter((c, i) => i === l.length - 1 || l[i + 1].x - c.x - c.w > c.s * 0.5).map((c) => c.x + c.w));
  const beside = (seg, c, end) => c.x - end > c.s * 0.5 && ((left !== null && Math.abs(c.x - left) < 1.6 && seg.length > 5) || (right !== null && Math.abs(end - right) < 1.6 && seg.length > 5));
  const out = [];
  for (const r of lines) {
    let seg = [], end = null;
    for (const c of r.l) {
      if (seg.length && (c.x - end > Math.max(c.s, seg.at(-1).s) * 1.6 || (c.x - end > c.s * 0.5 && strip(end, c.x)) || beside(seg, c, end))) (out.push(seg), (seg = []));
      seg.push(c); end = Math.max(end ?? c.x + c.w, c.x + c.w); if (seg.length === 1) end = c.x + c.w;
    }
    if (seg.length) out.push(seg);
  }
  const mid = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];
  return out.map((l) => { const s = mid(l.map((c) => c.s)); return { l, s, y: mid(l.map((c) => c.y)), x0: l[0].x, x1: Math.max(...l.map((c) => c.x + c.w)) }; });
}

/** The big letter with which an article begins goes to the word that it is of («t is said» with its «I» over three lines), and the letters of the
 *  titles make lines of their own, with nothing of the text in them. Before the lines are made; `body` is the size of the letters of the book. */
function bigApart(ch, body) {
  const big = ch.filter((c) => c.s > body * 1.55 && !c.sp), rest = ch.filter((c) => c.s <= body * 1.55), lines = rows(rest);
  if (!big.length) return lines;
  const title = [];
  for (const c of big) {
    const top = c.y - c.s * 0.7, near = big.some((d) => d !== c && Math.abs(d.y - c.y) < c.s * 0.3 && Math.abs(d.x - c.x) < c.s * 1.6 && Math.abs(d.s - c.s) < c.s * 0.35);
    // (its line is the one at its top, and it has more lines at its side)
    const at = near || c.s < body * 2 ? [] : lines.filter((l) => l.x0 > c.x + c.w * 0.5 && l.x0 < c.x + c.w + body * 2.2 && l.y - l.s * 0.7 > top - body * 0.9 && l.y < c.y + body * 0.6).sort((a, b) => a.y - b.y);
    if (!at.length || at[0].s > body * 1.3) { title.push(c); continue; }
    const l = at[0], first = l.l[0];
    l.l.unshift({ ...c, s: first.s, y: first.y, w: first.s * 0.5, x: first.x - first.s * 0.5 - (/^[AI]$/.test(c.u) && first.after ? first.s * 0.3 : 0) });
    l.x0 = at.length > 1 ? c.x : l.l[0].x;
    for (const m of at) m.x0 = c.x;
  }
  return [...lines, ...rows(title)].sort((a, b) => a.y - b.y);
}

/** The order in which a page is read: whole lines, and the columns one after another. */
export function columns(lines, size) {
  const out = [];
  const go = (ls, deep) => {
    if (ls.length < 6 || deep > 4) return out.push(...ls);
    // the longest run of lines with an empty strip between them, from top to bottom
    const Y = [...ls].sort((a, b) => a.y - b.y), x0 = Math.min(...ls.map((l) => l.x0)), x1 = Math.max(...ls.map((l) => l.x1));
    let best = null;
    for (let x = x0 + (x1 - x0) * 0.2; x < x0 + (x1 - x0) * 0.8; x += 3) {
      let run = [];
      const close = () => {
        const a = run.filter((l) => l.x1 <= x).length, b = run.filter((l) => l.x0 >= x).length, n = Math.min(a, b);
        if (n >= 4 && n > (best?.n ?? 0) + 1) best = { n, x, set: new Set(run) };
        run = [];
      };
      for (const l of Y) if (l.x0 < x && l.x1 > x) close(); else run.push(l);
      close();
    }
    if (!best) return out.push(...Y);
    const top = Math.min(...[...best.set].map((l) => l.y)), foot = Math.max(...[...best.set].map((l) => l.y));
    go(Y.filter((l) => !best.set.has(l) && l.y < top), deep + 1);
    go(Y.filter((l) => best.set.has(l) && l.x1 <= best.x), deep + 1);
    go(Y.filter((l) => best.set.has(l) && l.x0 >= best.x), deep + 1);
    go(Y.filter((l) => !best.set.has(l) && l.y >= top && l.y <= foot), deep + 1);
    go(Y.filter((l) => !best.set.has(l) && l.y > foot), deep + 1);
  };
  go(lines, 0);
  return out;
}

/** The font of most of the letters of a line. */
const hand = (l) => { const m = new Map(); for (const c of l.l) { const f = fontOf(c.k); m.set(f, (m.get(f) ?? 0) + 1); } return (l.font ??= [...m].sort((a, b) => b[1] - a[1])[0]?.[0]); };
/** One paragraph after another: [[line]]. */
export function paragraphs(lines) {
  const out = [];
  for (const [i, l] of lines.entries()) {
    const p = lines[i - 1], q = out.at(-1), next = lines[i + 1];
    const near = (a, b) => a && b && b.y > a.y && b.y - a.y < Math.max(a.s, b.s) * 1.9 && Math.abs(a.s - b.s) < 1.2 && a.x0 < b.x1 && b.x0 < a.x1;
    let fresh = !p || !near(p, l);
    if (!fresh) {
      const gap = l.y - p.y, was = q.length > 1 ? p.y - q.at(-2).y : gap;
      const left = Math.min(...q.map((r) => r.x0), l.x0), right = Math.max(...q.map((r) => r.x1), l.x1), em = l.s;
      // lines in the middle, or all of them to the right: how far in they begin says nothing
      const off = (a, b) => Math.abs(a - b) > em * 0.3, middle = (a) => (a.x0 + a.x1) / 2, loose = off(p.x0, l.x0) && (Math.abs(middle(p) - middle(l)) < 1.3 || (Math.abs(p.x1 - l.x1) < 1.3 && (near(l, next) ? off(l.x0, next.x0) && off(p.x0, next.x0) && Math.abs(next.x1 - l.x1) < 1.3 : q.length > 1 && off(q.at(-2).x0, l.x0) && off(q.at(-2).x0, p.x0))));
      // (the verse in italics, and its translation under it)
      const other = hand(p) !== hand(l);
      if (gap > was * (other ? 1.12 : 1.3) || (other && loose)) fresh = true;
      else if (loose) fresh = false;
      // the first line of a paragraph goes in a little, and the next one comes out again
      else if (l.x0 > p.x0 + em * 0.7 && Math.abs(p.x0 - left) < em * 0.5 && near(l, next) && next.x0 < l.x0 - em * 0.7 && next.x1 > right - (right - left) * 0.5) fresh = true;
      else if (l.x0 > p.x0 + em * 0.7 && p.x1 < right - em * 2 && !near(l, next) && l.x0 - p.x0 < em * 4) fresh = true;
      // the last line of a paragraph is short, and the next one begins with a capital letter
      else if (p.x1 < right - (right - left) * 0.15 && Math.abs(l.x0 - left) < em * 0.6 && q.length > 1 && /^[^\p{L}]*\p{Lu}/u.test(l.text) && /[.!?:)\]”"’]\s*$/.test(p.text)) fresh = true;
    }
    if (fresh) out.push([l]); else q.push(l);
  }
  return out;
}

const fontOf = (k) => k.slice(0, k.indexOf("|"));
/** The letters of a page under which nothing is drawn: the spaces of a font whose signs say nothing. */
function empty(doc, n, letters, seen) {
  const page = doc.loadPage(n), [x0, y0] = page.getBounds(), z = 2;
  const pix = page.toPixmap(mupdf.Matrix.concat(mupdf.Matrix.translate(-x0, -y0), mupdf.Matrix.scale(z, z)), mupdf.ColorSpace.DeviceGray, false, true), px = pix.getPixels(), w = pix.getWidth(), h = pix.getHeight(), row = pix.getStride();
  for (const c of letters) {
    let ink = false;
    for (let y = Math.max(0, Math.floor((c.y - c.s * 0.72) * z)); y < Math.min(h, (c.y + c.s * 0.35) * z) && !ink; y++) for (let x = Math.max(0, Math.floor((c.x + c.w * 0.25) * z)); x < Math.min(w, (c.x + c.w * 0.75) * z); x++) if (px[y * row + x] < 215) { ink = true; break; }
    const s = seen.get(c.k) ?? seen.set(c.k, [0, 0]).get(c.k);
    s[1]++; if (!ink) s[0]++;
  }
  pix.destroy(); page.destroy();
}
const SPANISH = /^[¿¡…]$/; // read as «;», «.»
const mark = (u) => /^[‘’“”'"–—\-•…·.,;:|()[\]]$/.test(u);
/** What was read in the place of these letters, letter by letter: [[letter, text]], with how badly they fit. */
function fit(S, T, is) {
  const n = S.length, m = T.length, C = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(1e9)), B = Array.from({ length: n + 1 }, () => new Int8Array(m + 1));
  C[0][0] = 0;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    const c = C[i][j];
    if (c > 1e8) continue;
    const put = (a, b, x, how) => { if (a <= n && b <= m && c + x < C[a][b]) (C[a][b] = c + x), (B[a][b] = how); };
    if (i < n) {
      const u = is(S[i]), sure = u !== null;
      for (let len = 0; len <= 3 && j + len <= m; len++) { const t = T.slice(j, j + len).join(""); put(i + 1, j + len, sure ? (t === u ? 0 : t.toLowerCase() === u.toLowerCase() ? 0.4 : len === 1 ? 1 : 1.6) : [1, 0.25, 0.7, 1.3][len], len); }
    }
    if (j < m) put(i, j + 1, 1.2, 9);
  }
  const pairs = [];
  for (let i = n, j = m; i > 0 || j > 0; ) { const how = B[i][j]; if (how === 9) j--; else { pairs.push([S[i - 1], T.slice(j - how, j).join("")]); i--; j -= how; } }
  return { cost: C[n][m], pairs: pairs.reverse() };
}

const SMALL = [..."aāiīuūṛṝḷeokgṅcjñṭḍṇtdnpbmyrlvśṣshṁḥfqwxzéíóúáüäêç"], BIG = ["Ā", "Ī", "Ū", "Ṛ", "Ś", "Ṣ", "Ṭ", "Ḍ", "Ñ", "Ṅ", "Ṇ"], MARKS = ["’", "“", "”", "—", "–", "-", ".", ",", ""];
/** The letters that are not plain, once more, by the words that they make: «¢hākur» is «Ṭhākur» and not «Thākur», that nobody writes in the
 *  library. A letter that came out in none of the pages that were read gets its value here too. */
function byWords(P, to, open, votes, has) {
  const words = new Map(), keys = [...to.keys()], at = new Map(keys.map((k, i) => [k, i]));
  for (const p of P) for (const l of p.lines) {
    let w = [], e = null;
    const push = () => { if (w.length > 1 && w.length < 30) { const q = w.map((k) => at.get(k)).join(); words.set(q, (words.get(q) ?? 0) + 1); } w = []; };
    for (const c of l.l) { if (e !== null && apart(c, e)) push(); w.push(c.k); e = c.x + c.w; }
    push();
  }
  const uses = new Map();
  for (const [q, n] of words) { const w = q.split(",").map((i) => keys[+i]); for (const k of new Set(w)) if (open(k)) uses.get(k)?.push([w, n]) ?? uses.set(k, [[w, n]]); }
  const score = (k, t, list) => {
    let good = 0, all = 0;
    for (const [w, n] of list) {
      const parts = w.map((x) => (x === k ? t : to.get(x))).join("").normalize("NFC").match(/[\p{L}\p{M}]+/gu) ?? [], x = Math.sqrt(n);
      if (!parts.some((q) => q.length > 1)) continue;
      all += x;
      if (parts.every((q) => q.length < 2 || has(q) > 1)) good += x * Math.min(1, 0.7 + 0.1 * Math.log10(Math.min(...parts.filter((q) => q.length > 1).map(has))));
    }
    return all ? good / all : null;
  };
  const changed = [];
  for (let turn = 0; turn < 2; turn++) for (const [k, l] of [...uses].sort((a, b) => b[1].length - a[1].length)) {
    const list = l.sort((a, b) => b[1] - a[1]).slice(0, 250), v = votes(k), sum = v ? [...v.values()].reduce((a, b) => a + b, 0) : 0, now = to.get(k), s0 = score(k, now, list);
    if (s0 === null || /^[\d%$+=½¼¾]/.test(now)) continue; // (a number makes no word)
    const like = (t) => (sum ? 0.35 * Math.min(1, sum / 3) * ((v.get(t) ?? 0) / sum) : 0); // what was read weighs too
    let best = now, top = s0 + like(now) + 0.06;
    // (a mark breaks a word in two, that may be known: only where a mark was read)
    const marks = mark(now) || !/\p{L}/u.test(now) || [...(v ?? [])].some(([t, x]) => mark(t) && x > sum * 0.3) ? MARKS : [];
    for (const t of new Set([...SMALL, ...BIG, ...marks, ...(v?.keys() ?? [])])) { if (t === now || (!marks.length && !/\p{L}/u.test(t))) continue; const x = score(k, t, list) + like(t); if (x > top) (top = x), (best = t); }
    // a capital letter is known by what was read, or because it only begins words
    const upper = best.toUpperCase();
    if (best !== upper && upper.length === best.length && (/^\p{Lu}/u.test(now) || (sum < 1 && list.every(([w]) => w.indexOf(k) === w.findIndex((x) => /\p{L}/u.test(to.get(x))) && w.filter((x) => x === k).length === 1) && list.length > 2))) best = upper;
    if (best !== now) (changed.push([k, now, best, list.length]), to.set(k, best));
  }
  // the nought of some fonts is a small «o»
  for (const [k, l] of uses) if (/^[oOlI]$/.test(to.get(k))) {
    let digits = 0, all = 0;
    for (const [w, n] of l) { const rest = w.filter((x) => x !== k).map((x) => to.get(x)).join(""); all += n; if (/^[\W\d]*\d[\W\d]*(?:st|nd|rd|th|s|g|mg)?$/i.test(rest)) digits += n; }
    if (all > 4 && digits > all * 0.6) (changed.push([k, to.get(k), /o/i.test(to.get(k)) ? "0" : "1", l.length]), to.set(k, changed.at(-1)[2]));
  }
  return changed;
}

/** The places of the signs in the fonts of the Gauḍīya presses (Balaram, ScaGoudy…): once a font is seen to use them, all of them are known. */
const PLACES = new Map(Object.entries({ ä: "ā", Ä: "Ā", å: "ṛ", Å: "Ṛ", é: "ī", É: "Ī", ü: "ū", Ü: "Ū", ì: "ṅ", Ì: "Ṅ", ï: "ñ", Ï: "Ñ", ö: "ṭ", Ö: "Ṭ", ò: "ḍ", Ò: "Ḍ", ë: "ṇ", Ë: "Ṇ", ç: "ś", Ç: "Ś", ñ: "ṣ", Ñ: "Ṣ", à: "ṁ", À: "Ṁ", ù: "ḥ", Ù: "Ḥ", è: "ṝ", È: "Ṝ", ÿ: "ḷ", ß: "Ḷ" }).map(([a, b]) => [a.charCodeAt(0), b]));
const DASHES = new Map([[145, "‘"], [146, "’"], [147, "“"], [148, "”"], [150, "–"], [151, "—"]]);

export async function decipher(pdf, { most = 16, hand = {}, big = false, log = () => {}, step: told = () => {} } = {}) {
  const data = fs.readFileSync(pdf), doc = await pdfjs.getDocument({ data: new Uint8Array(data), fontExtraProperties: true, verbosity: 0, isOffscreenCanvasSupported: false }).promise;
  const raw = [], P = [], count = new Map(), says = new Map(), on = new Map(), absent = new Set();
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n), v = page.getViewport({ scale: 1 }), here = new Map(),
      ch = (await letters(page)).filter((c) => c.x + c.w > 0 && c.x < v.width && c.y > 0 && c.y - c.s < v.height); // (what was left outside the paper is not seen)
    for (const c of ch) if (!c.sp) { here.set(c.k, (here.get(c.k) ?? 0) + 1); says.set(c.k, c.u); if (c.no) absent.add(fontOf(c.k)); }
    for (const [k, x] of here) { count.set(k, (count.get(k) ?? 0) + x); on.get(k)?.push([n, x]) ?? on.set(k, [[n, x]]); }
    P.push({ page: n, size: [v.width, v.height], lines: big ? [] : rows(ch) }); if (big) raw.push(ch);
    if (n % 10 === 0) told(n * 0.4, doc.numPages);
    page.cleanup();
  }
  await doc.destroy();
  if (big) {
    const sizes = new Map();
    for (const ch of raw) for (const c of ch) sizes.set(Math.round(c.s * 2) / 2, (sizes.get(Math.round(c.s * 2) / 2) ?? 0) + 1);
    const body = [...sizes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 10;
    raw.forEach((ch, i) => (P[i].lines = bigApart(ch, body)));
  }
  const { has } = corrector();
  // the fonts whose letters are not the ones that the PDF says («KXPDQ» for «human»): there is no word in what they write
  const wild = new Set(), plain = new Map();
  for (const p of P) for (const l of p.lines) {
    let w = "", e = null, f = null;
    const push = () => { const low = w.toLowerCase(); if (/^[\p{L}\p{M}]{3,}$/u.test(w) || /[^\x20-\x7e]/.test(w)) { const o = plain.get(f) ?? plain.set(f, [0, 0]).get(f); o[1]++; if (has(low)) o[0]++; } w = ""; };
    for (const c of l.l) { if (w && (apart(c, e) || fontOf(c.k) !== f)) push(); f = fontOf(c.k); w += c.u; e = c.x + c.w; }
    if (w) push();
  }
  for (const [f, [good, all]] of plain) if (all > 12 && good < all * 0.35) wild.add(f);
  const known = (k) => !wild.has(fontOf(k)) && /^[A-Za-z0-9]$|^f[fil]{1,2}$/.test(says.get(k).normalize("NFKC"));
  // fonts whose signs are only numbers: they say nothing, and in another piece of the same font they are other letters
  const signed = new Map();
  for (const [k, n] of count) { const o = signed.get(fontOf(k)) ?? signed.set(fontOf(k), [0, 0]).get(fontOf(k)); o[1] += n; if (/^[^\p{C}\p{Z}]/u.test(says.get(k))) o[0] += n; }
  const blind = (k) => { const o = signed.get(fontOf(k)); return o[0] < o[1] * 0.5 && !/^[^\p{C}\p{Z}]/u.test(says.get(k)); };
  // the pages that are read: the ones with the letters that are not known, until there are some of each one
  const odd = [...count.keys()].filter((k) => !known(k)), need = new Map(odd.map((k) => [k, Math.min(6, count.get(k))])), by = new Map(P.map((p) => [p.page, []]));
  for (const k of odd) for (const [n, x] of on.get(k)) by.get(n).push([k, x]);
  const chosen = [];
  while (chosen.length < most) {
    let best = null, top = 0.5;
    for (const [n, l] of by) if (!chosen.includes(n)) { let s = 0; for (const [k, x] of l) s += Math.min(need.get(k), x) * (count.get(k) > 20 ? 1 : 0.35); if (s > top) (top = s), (best = n); }
    if (best === null) break;
    chosen.push(best);
    for (const [k, x] of by.get(best)) need.set(k, Math.max(0, need.get(k) - x));
  }
  log(`${P.length} páginas, ${count.size} letras distintas, leo ${chosen.length}: ${chosen.join(" ")}`);
  const drawn = mupdf.Document.openDocument(data, "application/pdf"), tmp = fs.mkdtempSync(path.join(process.env.TEMP ?? ".", "descifra-")), pairs = [], bare = new Map();
  for (const [i, n] of chosen.entries()) {
    told(P.length * (0.4 + (0.6 * i) / chosen.length), P.length);
    let r; try { r = await readPage(drawn, n - 1, tmp); } catch (e) { log(`pág. ${n}: ${String(e).slice(0, 100)}`); continue; }
    const all = P[n - 1].lines.flatMap((l) => l.l);
    empty(drawn, n - 1, all.filter((c) => !known(c.k) && c.w > 0), bare);
    for (const [x, y, w, h, text, sure] of r.words) {
      if (sure < 30) continue;
      const S = all.filter((c) => { const mx = c.x + c.w / 2; return mx > x - 0.8 && mx < x + w + 0.8 && c.y > y + h * 0.35 && c.y < y + h * 1.35 && c.y - c.s * 0.35 > y - h * 0.3; }).sort((a, b) => a.x - b.x);
      if (S.length) pairs.push([S.map((c) => c.k), [...text], sure]);
    }
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  // four times: what is learnt in one helps to place the letters in the next
  let table = new Map(), votes = new Map();
  const family = (k) => fontOf(k).replace(/^[A-Z]{6}\+/, "").replace(/[-,]?(?:Bold|Italic|Ital?|Oblique|Semi|Medium|Light|Regular|Plain|Roman|SmallCaps|SC\d*|DReg)+/gi, "").slice(0, 12),
    byHand = (k) => hand[k] ?? hand[`${family(k)}|${says.get(k)}`];
  for (let turn = 0; turn < 4; turn++) {
    const is = (k) => byHand(k) ?? table.get(k) ?? (known(k) || (turn === 0 && mark(says.get(k)) && !wild.has(fontOf(k))) ? says.get(k).normalize("NFKC") : null);
    votes = new Map();
    // (a font that is not inside the PDF is drawn with another one: «Yaod€maiy€». What is seen of its signs is not true; the words will tell)
    for (const [S, T, sure] of pairs) { const f = fit(S, T, is); if (f.cost > Math.max(1, S.length * 0.4)) continue; const w = (sure / 100) / (1 + f.cost); for (const [k, t] of f.pairs) { if (!known(k) && absent.has(fontOf(k))) continue; const v = votes.get(k) ?? votes.set(k, new Map()).get(k); v.set(t, (v.get(t) ?? 0) + w); } }
    table = new Map();
    // (a font with its signs, but whose plain letters are the ones that it says)
    if (turn === 0) for (const f of wild) { let same = 0, all = 0; for (const [k, v] of votes) if (fontOf(k) === f && /^[A-Za-z]$/.test(says.get(k))) { const l = [...v].sort((a, b) => b[1] - a[1])[0]; all += l[1]; if (l[0].toLowerCase() === says.get(k).toLowerCase()) same += l[1]; } if (all >= 3 && same > all * 0.5) wild.delete(f); }
    for (const [k, v] of votes) { const l = [...v].sort((a, b) => b[1] - a[1]), all = l.reduce((s, x) => s + x[1], 0), u = says.get(k).normalize("NFKC"), own = v.get(u) ?? 0; // «ﬁ» is «fi»
      if (known(k) ? l[0][0] !== u && l[0][1] > all * 0.75 && all > 3 && own < all * 0.1 : l[0][1] >= all * 0.5 && l[0][0]) table.set(k, mark(l[0][0]) && mark(u) ? u : l[0][0]);
      else if (known(k)) table.set(k, u); }
  }
  // a letter that never came with the others of its word is the space of its font
  const seen = new Map(), met = new Map(), space = new Set();
  for (const n of chosen) for (const l of P[n - 1].lines) for (const c of l.l) seen.set(c.k, (seen.get(c.k) ?? 0) + 1);
  for (const [S] of pairs) for (const k of S) met.set(k, (met.get(k) ?? 0) + 1);
  for (const [k, n] of seen) if (wild.has(fontOf(k)) && n > 8 && (met.get(k) ?? 0) < n * 0.15) space.add(k);
  for (const [k, [none, all]] of bare) if (none > all * 0.9 && blind(k)) space.add(k);
  if (space.size) for (const p of P) for (const l of p.lines) l.l = spaced(l.l, (c) => space.has(c.k));
  for (const p of P) p.lines = p.lines.filter((l) => l.l.length);
  // the same letter in the other fonts of the family (its italic, its bold), and in the other pieces of the same font
  const kin = new Map();
  // (a number is not a sign: with it, two pieces of a font have nothing to do with each other)
  const kinOf = (k) => (blind(k) ? undefined : kin.get(`${family(k)}|${says.get(k)}`));
  for (const [k, t] of table) if (says.get(k) !== "" && !blind(k)) { const q = `${family(k)}|${says.get(k)}`, w = votes.get(k)?.get(t) ?? 0; if (w > (kin.get(q)?.[1] ?? 0.9)) kin.set(q, [t, w]); }
  // letters that were moved all together («KXPDQ», «human»: 29 places), also in the fonts that were not read
  const moves = new Map();
  for (const [k, t] of table) if (wild.has(fontOf(k)) && /^[A-Za-z]$/.test(t) && says.get(k).length === 1) { const d = t.charCodeAt(0) - says.get(k).charCodeAt(0); moves.set(d, (moves.get(d) ?? 0) + 1); }
  const [step, times] = [...moves].sort((a, b) => b[1] - a[1])[0] ?? [0, 0], moved = (k) => { const c = says.get(k).charCodeAt(0) + step; return times > 12 && wild.has(fontOf(k)) && c >= 32 && c < 127 ? String.fromCharCode(c) : null; };
  if (times > 12) for (const [f, [good, all]] of plain) if (good < all * 0.35) wild.add(f);
  if (times > 12) for (const p of P) { for (const l of p.lines) l.l = spaced(l.l, (c) => moved(c.k) === " "); p.lines = p.lines.filter((l) => l.l.length); }
  const doubts = [], to = new Map();
  for (const [k, n] of count) {
    const u = says.get(k), sum = [...(votes.get(k)?.values() ?? [])].reduce((a, b) => a + b, 0), mine = table.get(k), q = kinOf(k);
    let t = byHand(k) ?? (mine !== undefined && sum >= 1.2 ? mine : moved(k) ?? ( q && !known(k) ? q[0] : known(k) ? u.normalize("NFKC") : mine ?? null));
    if (t === null || (sum < 1.2 && !q && byHand(k) === undefined && !known(k) && !moved(k))) doubts.push([k, u, n, t]);
    if (SPANISH.test(u) && !/^[^\x00-\x7f]+$/.test(t ?? "")) t = u;
    to.set(k, t ?? u.normalize("NFKC"));
  }
  // «VARTINĪ» for «VARṢIṆĪ»: a capital that was read badly, in a font whose other signs are in their places
  const codeOf = (k) => Number(k.split("|")[1]), agree = new Map(), placed = new Set();
  for (const [k, t] of to) if (PLACES.has(codeOf(k))) { const o = agree.get(family(k)) ?? agree.set(family(k), [new Set(), new Set()]).get(family(k)); o[PLACES.get(codeOf(k)).toLowerCase() === t.toLowerCase() ? 0 : 1].add(codeOf(k)); }
  const inPlace = (k) => { const o = agree.get(family(k)); return !!o && o[0].size >= 5 && o[1].size < o[0].size / 2; };
  for (const [k, t] of to) if (inPlace(k) && byHand(k) === undefined) {
    const p = PLACES.get(codeOf(k)) ?? (/\p{L}/u.test(t) ? DASHES.get(codeOf(k)) : undefined);
    if (p) { placed.add(k); if (p.toLowerCase() !== t.toLowerCase()) to.set(k, p); }
  }
  // («DarGana»: a title in a font of four letters. What the rest of the book writes in that place)
  const rest = new Map(), settled = new Set(placed), sameAs = (k) => `${codeOf(k)}|${says.get(k)}`;
  for (const [k, t] of to) if (PLACES.has(codeOf(k))) { const o = rest.get(sameAs(k)) ?? rest.set(sameAs(k), [0, 0]).get(sameAs(k)); o[PLACES.get(codeOf(k)).toLowerCase() === t.toLowerCase() ? 0 : 1] += count.get(k); }
  for (const [k, t] of to) if (!placed.has(k) && PLACES.has(codeOf(k)) && byHand(k) === undefined && [...(votes.get(k)?.values() ?? [])].reduce((a, b) => a + b, 0) < 1.2 && (/^(?:sca|balaram)/i.test(family(k)) || !/[éñüïÉÑÜ]/.test(says.get(k)))) { // (a «ñ» may be a Spanish one)
    const [yes, no] = rest.get(sameAs(k)), p = PLACES.get(codeOf(k));
    if (yes > 10 && yes > no * 5) { settled.add(k); if (p.toLowerCase() !== t.toLowerCase()) to.set(k, p); }
  }
  const changed = byWords(P, to, (k) => !known(k) && !settled.has(k) && byHand(k) === undefined && !/^[æœ]$/i.test(says.get(k)) && !SPANISH.test(to.get(k)), (k) => {
    // (a letter that was not in the pages that were read: what it is in its family)
    const v = votes.get(k), q = kinOf(k);
    return v && [...v.values()].reduce((a, b) => a + b, 0) >= 1.2 ? v : moved(k) ? new Map([[moved(k), 3]]) : q ? new Map([[q[0], 3]]) : v;
  }, has);
  // small capitals: the letters that were not read are capitals too
  const small = new Map();
  for (const [k, t] of to) if (/^\p{Ll}$/u.test(says.get(k)) && votes.get(k)) { const o = small.get(fontOf(k)) ?? small.set(fontOf(k), [0, 0]).get(fontOf(k)); o[1]++; if (/^\p{Lu}+$/u.test(t)) o[0]++; }
  for (const [k, t] of to) { const o = small.get(fontOf(k)); if (o && o[1] > 5 && o[0] > o[1] * 0.6 && /^\p{Ll}$/u.test(says.get(k)) && byHand(k) === undefined) to.set(k, t.toUpperCase()); }
  // fonts in which nothing agrees with what is read: Bengali, devanāgarī, ornaments
  const fonts = new Map();
  for (const [k, v] of votes) { const f = fontOf(k), o = fonts.get(f) ?? fonts.set(f, [0, 0]).get(f), all = [...v.values()].reduce((a, b) => a + b, 0); o[1] += all; o[0] += v.get(to.get(k)) ?? 0; }
  const signsIn = new Set([...placed].map(fontOf)), spoken = (f) => signsIn.has(f) || plain.get(f)?.[0] > plain.get(f)?.[1] * 0.5; // («Nandimukhi» is a font of devanāgarī, and also one with signs)
  const foreign = (k) => { const f = fontOf(k), o = fonts.get(f); return /[\u0900-\u0dff]/.test(says.get(k)) || (!spoken(f) && /dev(?:a|n)|beng|saraswati|indevr|aaritu|shivaji|sanskrit99|mylai|nandi?mukhi|hindi|^(?:[A-Z]{6}\+)?Jp$|ornament|border|wingd|dingb/i.test(f)) || (o && o[0] < o[1] * 0.4 && !spoken(f)); };
  const pages = P.map((p) => {
    const words = [];
    let par = 0, line = 0;
    const text = (l) => { let t = "", e = null; for (const c of l.l) { if (e !== null && apart(c, e)) t += " "; t += to.get(c.k); e = Math.max(e ?? -1e9, c.x + c.w); } return t; };
    for (const l of p.lines) l.text = text(l);
    for (const q of paragraphs(columns(p.lines, p.size))) {
      const all = q.flatMap((l) => l.l);
      if (all.length > 5 && all.filter((c) => foreign(c.k)).length > all.length * 0.8) { words.push([q[0].x0, q[0].y - q[0].s * 0.72, q[0].x1 - q[0].x0, q[0].s * 0.72, OTHER, 100, line++, par++].map((v) => (typeof v === "number" ? Math.round(v * 10) / 10 : v))); continue; }
      for (const l of q) {
        let w = null, e = null;
        const push = () => { if (w && w.t.trim() && w.f <= w.n / 2) words.push([w.x, l.y - l.s * 0.72, w.e - w.x, l.s * 0.72, w.t.normalize("NFC"), 100, line, par].map((v) => (typeof v === "number" ? Math.round(v * 10) / 10 : v))); };
        for (const c of l.l) { if (w && apart(c, e)) (push(), (w = null)); w ??= { x: c.x, t: "", f: 0, n: 0 }; w.t += to.get(c.k); w.n++; if (foreign(c.k)) w.f++; e = w.e = Math.max(w.e ?? -1e9, c.x + c.w); }
        push(); line++;
      }
      par++;
    }
    return { page: p.page, size: p.size.map(Math.round), words };
  });
  const r = shape(pages, has, { exact: true });
  return { ...r, pages, count: Object.fromEntries(count), table: Object.fromEntries([...to].filter(([k, t]) => t !== says.get(k)).map(([k, t]) => [k, [says.get(k), t, count.get(k), [...(votes.get(k) ?? [])].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([a, b]) => `${a}:${b.toFixed(1)}`).join(" ")]])), doubts, changed };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [pdf, out] = process.argv.slice(2), o = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3), t0 = Date.now();
  const r = await decipher(pdf, { most: +(o("paginas") ?? 16), hand: o("tabla") ? JSON.parse(fs.readFileSync(o("tabla"), "utf8")) : {}, log: (s) => console.log(s) });
  fs.writeFileSync(out, JSON.stringify({ sections: r.sections, quality: r.quality, verses: r.verses, titles: r.titles, table: r.table, doubts: r.doubts, pages: r.pages }));
  console.log(`${Math.round((Date.now() - t0) / 1000)} s · ${r.sections.length} secciones, ${r.verses} versos, ${(r.quality * 100).toFixed(1)} % de palabras conocidas · dudas: ${r.doubts.length}`);
}
