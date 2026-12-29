// node estructura.mjs <pdf> [out.md] [--paginas=N] [--columnas]   (21-12-2026, Whisper: «que se lea como el PDF»)
// A PDF with text → Markdown that keeps the book's shape, for the Kindle reader:
//  - headings (letters clearly bigger than the body)  → "## …"
//  - verses (italic lines, centred)                    → "::: verse REF … :::" (REF = the «(B.G.18.64)» line under them)
//  - boxes beside the text (a sidebar, a pull quote)   → "> **…**", before the paragraph they sit beside
//  - paragraphs whole (the PDF's line breaks joined; across pages too), italic words → *word*
//  - page numbers, running heads and ornaments (Wingdings borders…) left out
//  - â î û (a common «long vowel» font trick) → ā ī ū; Balaram → IAST
// Each page also gives its number: «\f» between pages, so the loader can cut sections of ≈ 6 pages as before.
// Exported: estructura(pdfPath) → { text, pages } (text with «\f» between pages).
// --columnas (29-12-2026, the magazine «Bhagavata Dharma», whose two columns had been read across): each column is read whole, one
// after the other; what goes from side to side (a title, a picture's caption) stays in its place between them.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";

const isItalic = (f) => /italic|oblique|-it\b|,it/i.test(f);
const isBold = (f) => /bold|black|heavy|semibold|demi/i.test(f);
const family = (f) => f.replace(/^[A-Z]{6}\+/, "").replace(/[-,](bold|italic|oblique|regular|roman|book|it|bd|bi).*$/i, "").replace(/(PSMT|MT|PS)$/, "");
const letters = (s) => (s.match(/\p{L}/gu) || []).length;
const BAL = { "ä": "ā", "Ä": "Ā", "é": "ī", "É": "Ī", "ü": "ū", "Ü": "Ū", "å": "ṛ", "Å": "Ṛ", "ì": "ṅ", "Ì": "Ṅ", "ï": "ñ", "Ï": "Ñ", "ö": "ṭ", "Ö": "Ṭ", "ò": "ḍ", "Ò": "Ḍ", "ë": "ṇ", "Ë": "Ṇ", "ç": "ś", "Ç": "Ś", "ñ": "ṣ", "Ñ": "Ṣ", "à": "ṁ", "À": "Ṁ", "ù": "ḥ", "Ù": "Ḥ", "è": "ṝ", "ÿ": "ḷ" };

/** «B h a g a v a t a», «D h a r m a»: the head of a page, drawn with room between its letters, as the one line that it is. */
function unspaced(items) {
  const rows = [], out = [], apart = (it) => /^\S(?: \S)+$/u.test(it.s.trim());
  for (const it of [...items].sort((a, b) => b.y - a.y)) { const r = rows.find((r) => Math.abs(r[0].y - it.y) <= 1.5); if (r) r.push(it); else rows.push([it]); }
  for (const r of rows) {
    if (r.filter(apart).length < Math.max(2, r.length * 0.5)) { out.push(...r); continue; }
    r.sort((a, b) => a.x - b.x);
    out.push({ ...r[0], s: r.map((it) => (apart(it) ? it.s.replace(/ /g, "") : it.s.trim())).join(" ").replace(/ - /g, "-"), x1: r.at(-1).x1, w: r.at(-1).x1 - r[0].x });
  }
  return out;
}

/** The items of a page in the order they are read: what goes from side to side, the left column, the right one (moved over the left
 *  one, so that the two have the same edges). A page with no gap down its middle is one part. */
function columns(all, width) {
  // («17» and its «th», smaller and higher, that would be a line of its own)
  const small = all.filter((it) => /^\s*(?:st|nd|rd|th)\s*$/.test(it.s)), of = new Map();
  for (const it of small) { const n = all.find((o) => o !== it && o.size > it.size * 1.2 && /\d\s*$/.test(o.s) && it.y > o.y - 1 && it.y - o.y < o.size && Math.abs(it.x - o.x1) < o.size * 0.5); if (n) of.set(it, n); }
  for (const [it, n] of of) { n.s = n.s.trimEnd() + it.s.trim(); n.x1 = it.x1; }
  const items = unspaced(all.filter((it) => !of.has(it)));
  const cross = (it, x) => it.x < x - 1 && it.x1 > x + 1;
  let gap = null;
  for (let x = width * 0.44; x <= width * 0.56; x += 1) {
    const n = items.filter((it) => cross(it, x)).length, far = Math.abs(x - width / 2);
    if (!gap || n < gap.n || (n === gap.n && far < gap.far)) gap = { x, n, far };
  }
  const rows = [];
  for (const it of [...items].sort((a, b) => b.y - a.y)) {
    const r = rows.find((r) => Math.abs(r.y - it.y) <= Math.max(1.5, Math.min(r.size, it.size) * 0.3));
    if (r) r.items.push(it); else rows.push({ y: it.y, size: it.size, items: [it] });
  }
  for (const r of rows) {
    const l = r.items.filter((it) => it.x1 <= gap.x + 1), q = r.items.filter((it) => it.x >= gap.x - 1);
    const room = l.length && q.length ? Math.min(...q.map((it) => it.x)) - Math.max(...l.map((it) => it.x1)) : Infinity;
    r.wide = l.length + q.length < r.items.length || room < r.size * 0.6;
  }
  const narrow = rows.filter((r) => !r.wide).flatMap((r) => r.items), left = narrow.filter((it) => it.x < gap.x), right = narrow.filter((it) => it.x >= gap.x);
  if (left.length < 8 || right.length < 8) return [items];
  const edge = (l) => { const m = new Map(); for (const it of l) m.set(Math.round(it.x / 2) * 2, (m.get(Math.round(it.x / 2) * 2) || 0) + letters(it.s)); const most = Math.max(...m.values()); return Math.min(...[...m].filter((e) => e[1] >= most * 0.4).map((e) => e[0])); };
  const over = edge(right) - edge(left), parts = [];
  for (let i = 0; i < rows.length; ) {
    let j = i;
    while (j < rows.length && rows[j].wide === rows[i].wide) j++;
    const band = rows.slice(i, j).flatMap((r) => r.items);
    if (rows[i].wide) parts.push(band);
    else parts.push(band.filter((it) => it.x < gap.x), band.filter((it) => it.x >= gap.x).map((it) => ({ ...it, x: it.x - over, x1: it.x1 - over })));
    i = j;
  }
  return parts.filter((p) => p.length);
}

/** the number of a note, and not «25 May» in a list of festivals */
const NOT_A_DATE = /^(\d+)(?!\d)(?!\s*(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec))\s*/;

async function readLines(doc, inColumns) {
  const pages = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    await page.getOperatorList(); // the fonts' real names
    const tc = await page.getTextContent();
    const items = [];
    for (const it of tc.items) {
      if (!it.str || !it.str.trim()) continue;
      let font = it.fontName;
      try { font = page.commonObjs.get(it.fontName).name || font; } catch {}
      const [a, b, , , x, y] = it.transform;
      const size = Math.round(Math.hypot(a, b) * 10) / 10;
      items.push({ s: it.str, x, y, w: it.width, x1: x + it.width, size, font });
    }
    for (const part of inColumns ? columns(items, page.getViewport({ scale: 1 }).width) : [items]) {
      const lines = linesOf(part, p);
      lines.page = p;
      pages.push(lines);
    }
  }
  return pages;
}

function linesOf(items, p) {
    // lines: same baseline and touching (a box beside the text is another line)
    // rows: the same baseline (a superscript a little higher stays in its row)
    // the footnote marks last, so they find the row of the letters they belong to
    const isSup = (it) => /^\s*\d+\s*$/.test(it.s) && it.size < 9;
    items.sort((a, b) => isSup(a) - isSup(b) || b.y - a.y);
    const rows = [];
    for (const it of items) {
      const sup = /^\s*\d+\s*$/.test(it.s); // a footnote mark sits higher than its line
      const r = rows.find((r) => Math.abs(r.y - it.y) <= (sup ? Math.max(2, r.size * 0.5) : Math.max(1.5, Math.min(r.size, it.size) * 0.3)));
      if (r) { r.items.push(it); if (it.size > r.size) { r.size = it.size; r.y = it.y; } } else rows.push({ y: it.y, size: it.size, items: [it] });
    }
    const lines = [];
    for (const r of rows.sort((a, b) => b.y - a.y)) {
      r.items.sort((a, b) => a.x - b.x);
      let l = null;
      for (const it of r.items) {
        const same = l && Math.abs(l.items.at(-1).size - it.size) <= Math.max(it.size, l.items.at(-1).size) * 0.15;
        if (l && it.x - l.x1 < (same || it.size < l.items.at(-1).size * 0.75 ? Math.max(it.size, r.size) * 2.2 : it.size * 0.5)) { l.items.push(it); l.x1 = Math.max(l.x1, it.x1); }
        else { l = { y: r.y, x0: it.x, x1: it.x1, items: [it], page: p }; lines.push(l); }
      }
    }
    for (const l of lines) {
      l.items.sort((a, b) => a.x - b.x);
      // the line's letters, a space where the PDF leaves a gap; italic runs marked
      let txt = "", ital = 0, bold = 0, all = 0, sizeW = new Map(), fontW = new Map();
      let prev = null;
      const main = Math.max(...l.items.map((it) => it.size));
      for (const it of l.items) {
        // a footnote mark: small digits raised in the line → ¹ ² ³
        if (it.size < main * 0.75 && /^\s*\d+\s*$/.test(it.s)) { txt += it.s.trim().replace(/\d/g, (d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]); prev = it; continue; }
        if (prev && it.x - prev.x1 > it.size * 0.12 && !/\s$/.test(txt) && !/^\s/.test(it.s)) txt += " ";
        const n = letters(it.s);
        all += n; if (isItalic(it.font)) ital += n; if (isBold(it.font)) bold += n;
        sizeW.set(it.size, (sizeW.get(it.size) || 0) + n + 0.1);
        fontW.set(it.font, (fontW.get(it.font) || 0) + n + 0.1);
        let s = it.s;
        if (isItalic(it.font) && n) s = `\u0001${s}\u0002`;
        if (isBold(it.font) && n) s = `\u0003${s}\u0004`;
        txt += s;
        prev = it;
      }
      l.raw = txt.replace(/\u0002(\s*)\u0001/g, "$1").replace(/\u0004(\s*)\u0003/g, "$1"); // join neighbouring runs
      l.allBold = all > 0 && bold / all >= 0.9;
      l.text = l.raw.replace(/[\u0001-\u0004]/g, "").replace(/\s+/g, " ").trim();
      l.size = [...sizeW].sort((a, b) => b[1] - a[1])[0][0];
      l.font = [...fontW].sort((a, b) => b[1] - a[1])[0][0];
      l.italic = all > 0 && ital / all >= 0.6;
      l.allItalic = all > 0 && ital / all >= 0.95;
      l.bold = isBold(l.font);
      l.letters = all;
    }
    return lines;
}

const md = (l) => l.raw.replace(/\s+/g, " ").trim()
  .replace(/\u0001\s*([^\u0002]*?)\s*\u0002/g, (_m, t) => (t ? `*${t}*` : ""))
  .replace(/\u0003\s*([^\u0004]*?)\s*\u0004/g, (_m, t) => (t ? `**${t}**` : ""))
  .replace(/[\u0001-\u0004]/g, "");
// joining two lines of a paragraph: a word cut with «-» at the end of the line stays whole; marks that meet merge
const join = (a, b) => {
  let s;
  const m = a.match(/[-‐](\**)$/);
  if (m && /^\**\p{L}/u.test(b)) {
    const lead = b.match(/^\**/)[0];
    s = m[1] && m[1] === lead ? a.slice(0, a.length - m[1].length) + b.slice(lead.length) : a + b;
  } else s = a + " " + b;
  return s.replace(/\*\*\s*\*\*/g, " ").replace(/(\p{L})\*\s+\*(?=\p{L})/gu, "$1 ").replace(/-\*\*?\s*\*\*?(?=\p{L})/gu, "-").replace(/-\*\*(?=\p{L})/gu, "-");
};

export async function estructura(pdfPath, { maxPages = 0, inColumns = false } = {}) {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(pdfPath)), verbosity: 0, isOffscreenCanvasSupported: false }).promise;
  let pages = await readLines(doc, inColumns);
  if (maxPages) pages = pages.filter((l) => l.page <= maxPages);
  const count = new Set(pages.map((l) => l.page)).size;
  const all = pages.flat();
  // the body: the size and family with most letters; its column: the commonest left and right edges
  const tally = (f) => { const m = new Map(); for (const l of all) m.set(f(l), (m.get(f(l)) || 0) + l.letters); return [...m].sort((a, b) => b[1] - a[1])[0]?.[0]; };
  const body = tally((l) => l.size) || 11;
  const R = tally((l) => Math.round(l.x1 / 4) * 4) || 500;
  const L = tally((l) => Math.round(l.x0 / 4) * 4) || 70;
  const mid = (L + R) / 2;
  // running heads / feet: the same words on many pages (numbers aside)
  const key = (s) => s.replace(/\d+/g, "#").toLowerCase();
  const seen = new Map();
  for (const pg of pages) for (const k of new Set(pg.map((l) => key(l.text)))) seen.set(k, (seen.get(k) || 0) + 1);
  const running = (l) => count >= 6 && !(inColumns && l.letters < 4) && seen.get(key(l.text)) >= Math.max(3, count * 0.3) && l.text.length < 80;

  const out = [];
  for (const lines of pages) {
    const keep = lines.filter((l) => l.letters > 0 || /\d/.test(l.text)).filter((l) => !/^[\s\d\-–—.|ivxlc]+$/i.test(l.text) && !running(l));
    // beside: a line that shares its height with another line it does not touch (a box next to the text)
    for (const l of keep) {
      l.beside = keep.some((o) => o !== l && Math.abs(o.y - l.y) < Math.max(o.size, l.size) * 1.1 && (o.x0 > l.x1 + 8 || o.x1 < l.x0 - 8));
    }
    const lowestBody = Math.min(...keep.filter((l) => Math.abs(l.size - body) < 0.6).map((l) => l.y), Infinity);
    for (const l of keep) {
      if (l.size < body * 0.95 && l.size >= body * 0.55 && l.y < lowestBody) { l.kind = "note"; continue; }
      const centred = Math.abs((l.x0 + l.x1) / 2 - mid) < body * 2.5 && l.x0 > L + body * 0.8;
      if (l.size >= body * 1.3 || (l.bold && l.size >= body * 1.12)) l.kind = "head";
      else if (l.allBold && !l.beside && l.text.length < 90 && centred) l.kind = "head";
      else if (l.italic && centred) l.kind = "verse";
      else if (centred && l.text.length < 40 && /^[-–—\s]*\(?[\p{L}][\p{L}. ]{0,25}\s?\d[\d.,:\-–\s]*\)?$/u.test(l.text)) l.kind = "ref";
      else l.kind = "body";
      // a box beside the text: its own block (body lines beside an image just flow on)
      if (l.beside && l.kind !== "body" && l.kind !== "ref") l.kind = "box";
      if (l.beside && l.kind === "body" && (l.size !== body || family(l.font) !== family(tally((x) => x.font) || ""))) l.kind = "box";
    }
    for (let changed = true; changed; ) {
      changed = false;
      for (const l of keep) if (l.kind === "head" && keep.some((b) => b.kind === "box" && b.font === l.font && b.size === l.size && Math.abs(b.y - l.y) < l.size * 2 && b.x0 < l.x1 && l.x0 < b.x1)) { l.kind = "box"; changed = true; }
    }
    // in a narrow column, a line of a verse that fills it is still of the verse: all in italics, and next to another of its lines
    if (inColumns) for (let changed = true; changed; ) {
      changed = false;
      keep.forEach((l, i) => {
        const near = (o) => o?.kind === "verse" && o.font === l.font && Math.abs(o.y - l.y) < l.size * 1.7;
        if (l.kind === "body" && l.allItalic && (near(keep[i - 1]) || near(keep[i + 1]))) { l.kind = "verse"; changed = true; }
      });
    }
    // reading order: top to bottom; the box lines go together, before the first line they sit beside
    const flow = keep.filter((l) => l.kind !== "box");
    const boxes = keep.filter((l) => l.kind === "box");
    const groups = [];
    for (const b of boxes) {
      const g = groups.find((g) => Math.abs(g.at(-1).y - b.y) < b.size * 2 && Math.abs(g.at(-1).x0 - b.x0) < b.size * 6);
      g ? g.push(b) : groups.push([b]);
    }
    const page = [];
    page.page = lines.page;
    if (inColumns && !keep.length) continue; // (only the foot of the page: the text goes on after it)
    const used = new Set();
    for (const l of flow) {
      for (const g of groups) if (!used.has(g) && g[0].y >= l.y - l.size) { used.add(g); page.push({ kind: "box", text: g.map((x) => x.text).reduce(join), y: g[0].y, size: g[0].size }); }
      page.push(l);
    }
    for (const g of groups) if (!used.has(g)) page.push({ kind: "box", text: g.map((x) => x.text).reduce(join), y: g[0].y, size: g[0].size });
    out.push(page);
  }

  // blocks: paragraphs, headings, verses, boxes
  const pageTexts = [];
  let open = null; // the paragraph still open at the end of the last page
  for (const page of out) {
    const blocks = [];
    let prev = null;
    if (open) { blocks.push(open); }
    let cur = open; open = null;
    const close = () => { cur = null; };
    for (const l of page) {
      if (l.kind === "box") { blocks.push({ kind: "box", text: l.text }); prev = null; continue; }
      if (l.kind === "note") {
        const last = blocks.at(-1);
        if (last?.kind === "note" && !/^[¹²³⁴⁵⁶⁷⁸⁹\d*†]/.test(l.text)) last.text = join(last.text, md(l)); else blocks.push({ kind: "note", text: md(l).replace(inColumns ? NOT_A_DATE : /^(\d+)\s*/, (_m, d) => d.replace(/\d/g, (x) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[x]) + " ") });
        prev = null; continue;
      }
      const gap = prev ? prev.y - l.y : 0;
      const step = l.size * 1.25;
      if (l.kind === "head") {
        const last = blocks.at(-1);
        if (last?.kind === "head" && prev?.kind === "head" && (gap < l.size * 1.9 || last.text.length <= 3)) last.text += " " + l.text;
        else blocks.push({ kind: "head", text: l.text, size: l.size });
        close(); prev = l; continue;
      }
      if (l.kind === "verse") {
        const last = blocks.at(-1);
        const line = md(l).replace(/^\*|\*$/g, "").replace(/\*/g, "");
        if (last?.kind === "verse" && !last.ref && prev?.kind === "verse" && gap < step * 1.6) last.lines.push(line);
        else blocks.push({ kind: "verse", lines: [line] });
        close(); prev = l; continue;
      }
      if (l.kind === "ref") {
        const last = blocks.at(-1);
        const ref = l.text.replace(/^[-–—\s]+/, "").replace(/^\((.*)\)$/, "$1");
        if (last?.kind === "verse" && !last.ref) last.ref = ref;
        else if (cur && prev && gap < step * 1.6) cur.text += " (" + ref + ")";
        else blocks.push({ kind: "p", text: l.text });
        prev = l; continue;
      }
      // body: a new paragraph after a blank, an indented first line, or a short line ending a sentence
      const goesOn = inColumns && cur?.cont && !prev; // (from the column before)
      if (cur) cur.cont = false;
      const newPara = !goesOn && (!cur || !prev || prev.kind !== "body" || gap > step * 1.45 || gap < 0 ||
        (prev.x1 < R - body * 3 && /[.!?:”"’)\]–—]$/.test(prev.text)) || (l.x0 > prev.x0 + body * 1.2 && l.x0 - L > body * 1.2 && prev.x0 <= L + 2));
      const t = md(l);
      if (newPara) { cur = { kind: "p", text: t }; blocks.push(cur); }
      else cur.text = join(cur.text, t);
      prev = l;
    }
    // a paragraph that reaches the end of the page and the column continues on the next page
    const lastLine = page.filter((l) => l.kind === "body").at(-1);
    if (cur && blocks.at(-1) === cur && lastLine && (inColumns || lastLine.x1 >= R - body * 3) && !/[.!?”"]$/.test(cur.text)) { open = blocks.pop(); open.cont = true; }
    blocks.page = page.page;
    pageTexts.push(blocks);
  }
  if (open) pageTexts.at(-1).push(open);
  // a paragraph carried to the next page is written there (its page is where it ends)
  const render = (b) => {
    if (b.kind === "head") return `## ${b.text}`;
    if (b.kind === "box") return `> **${b.text}**`;
    if (b.kind === "note") return `<small>${b.text}</small>`;
    if (b.kind === "verse") return `::: verse ${b.ref || ""}`.trimEnd() + "\n" + b.lines.join("\n") + "\n:::";
    return b.text;
  };
  const ofPage = new Map();
  for (const bs of pageTexts) ofPage.set(bs.page, [...(ofPage.get(bs.page) ?? []), ...bs]);
  let text = [...ofPage.values()].map((bs) => bs.map(render).join("\n\n")).join("\n\f\n");
  // (who writes an article is not a chapter: the title over it is)
  if (inColumns) text = text.replace(/^## (by \S.*)$/gim, "**$1**");
  // long vowels drawn as â î û (not French: only if many of them), Balaram
  const circ = (text.match(/[âîû]/g) || []).length;
  if (circ >= 5) text = text.replace(/[âÂîÎûÛ]/g, (c) => ({ â: "ā", Â: "Ā", î: "ī", Î: "Ī", û: "ū", Û: "Ū" })[c]);
  // Balaram fonts (as extract.rs: 1 mark every 2,500 letters)
  const marks = (text.match(/[äåëöòùÄÅËÖÒ]/g) || []).length;
  if (marks >= 5 && marks * 2500 >= letters(text)) text = text.replace(/[äÄéÉüÜåÅìÌïÏöÖòÒëËçÇñÑàÀùÙèÿ]/g, (c) => BAL[c]);
  return { text, pages: count };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const [pdf, outFile] = args.filter((a) => !a.startsWith("--"));
  const maxPages = +(args.find((a) => a.startsWith("--paginas="))?.split("=")[1] || 0);
  const r = await estructura(pdf, { maxPages, inColumns: args.includes("--columnas") });
  if (outFile) fs.writeFileSync(outFile, r.text); else console.log(r.text);
  console.error(`${r.pages} páginas, ${r.text.length} caracteres`);
}
