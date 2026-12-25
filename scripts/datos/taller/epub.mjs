// A clean book (EPUB 3) from the sections of a text of the app: [{ heading, text }], with «## chapter», «::: verse … :::», *italics*…
// Every page is checked to be good XML; a section that is not goes in as plain paragraphs, so that no letter is lost.
import zlib from "node:zlib";
import crypto from "node:crypto";
import { marked } from "../../../node_modules/marked/lib/marked.esm.js";

marked.use({ tokenizer: { codespan: () => undefined } }); // like the app (src/markdown.ts): a `word` is a quotation mark
export const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// signs that XML does not take
const clean = (s) => s.normalize("NFC").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, " ").replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, " ");

const VERSE = /^:::[ \t]*verse[ \t]*([^\n]*)\n([\s\S]*?)\n:::[ \t]*$/gm;
const OPEN = new Set(["p", "em", "strong", "b", "i", "small", "sup", "sub", "blockquote", "ul", "ol", "li", "h1", "h2", "h3", "h4", "h5", "h6", "table", "thead", "tbody", "tr", "th", "td", "div", "span", "del", "pre", "code"]);

/** Is every mark closed in its order? */
export function balanced(html) {
  const st = [];
  for (const m of html.matchAll(/<(\/?)([a-z][a-z0-9]*)([^<>]*?)(\/?)>/gi)) {
    const t = m[2].toLowerCase();
    if (m[4]) continue;
    if (!OPEN.has(t)) return false;
    if (m[1]) { if (st.pop() !== t) return false; } else st.push(t);
  }
  return !st.length && !/<(?!\/?[a-z][a-z0-9]*[^<>]*>)/i.test(html) && !/&(?!(?:amp|lt|gt|quot|#\d+|#x[\da-f]+);)/i.test(html);
}

const plain = (md) => md.replace(/^:::.*$/gm, "").replace(/<\/?small>/g, "").split(/\n{2,}/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${esc(p.replace(/^#{1,6}\s+/, "").replace(/\*+/g, "")).replace(/\n/g, "<br/>")}</p>`).join("\n");

/** The text of a section → XHTML. */
export function xhtml(md) {
  const kept = [];
  const s = md
    .replace(VERSE, (_, ref, body) => { kept.push(`<p class="v">${body.split("\n").map((l) => l.trim()).filter(Boolean).map(esc).join("<br/>")}${ref.trim() ? `<br/><span class="r">${esc(ref.trim())}</span>` : ""}</p>`); return `\n\n\u0002${kept.length - 1}\u0003\n\n`; })
    .replace(/^:::.*$/gm, "")
    .replace(/<(?!\/?small>)/g, "&lt;") // «<acyuta>» is text, not a mark
    .replace(/^[ \t]{4,}(?=\S)/gm, "")
    .replace(/!\[\[[^\]]*\]\]/g, "")
    .replace(/\[\[([^\]|]+)(?:\|([^\]]*))?\]\]/g, (_, a, b) => b || a.replace(/#.*/, ""))
    .replace(/(^|[^`])`([^`\n]+)`(?!`)/g, "$1‘$2’").replace(/(^|[^`])`(?!`)/g, "$1‘")
    .replace(/^(\s*)([_=~]{3,})\s*$/gm, "$1\n---\n")
    // «12. dharmaḥ…» is the number of a verse, not a list to be counted again; «[1]: …» is a note, not an address to hide
    .replace(/^((?:>\s*)*\s*\d+)([.)])(?=\s|$)/gm, "$1\\$2").replace(/^((?:>\s*)*\s*)\[(?=[^\]\n]*\]:)/gm, "$1\\[");
  let h = marked.parse(s, { gfm: true, breaks: true, async: false })
    .replace(/<(br|hr)\s*>/g, "<$1/>").replace(/<img [^>]*>/g, "").replace(/<a [^>]*>|<\/a>/g, "")
    .replace(/<input [^>]*>/g, "").replace(/ (?:align|class|start)="[^"]*"/g, "").replace(/&#39;/g, "’").replace(/&#(\d+|x[\da-f]+);/gi, (_, n) => { const c = /^x/i.test(n) ? parseInt(n.slice(1), 16) : +n; return c < 32 || (c > 0xd7ff && c < 0xe000) || c > 0x10ffff ? " " : esc(String.fromCodePoint(c)); })
    .replace(/<p>\s*\u0002(\d+)\u0003\s*<\/p>/g, (_, i) => kept[i]).replace(/\u0002(\d+)\u0003/g, (_, i) => `</p>${kept[i]}<p>`).replace(/<p>\s*<\/p>/g, "");
  if (!balanced(h)) h = plain(md);
  return h;
}

/** «Krsna Book (7)» is another piece of «Krsna Book»; «pp. 37–42» are only pages. */
const base = (h) => (h ?? "").replace(/\s*\(\d+\)\s*$/, "").trim();
const isPages = (h) => /^(?:pp?\.|págs?\.)\s*\d/i.test(h ?? "");
const english = (s) => (s.match(/\b(?:the|and|of|to|is|in|that|he|his|was|for|with|as|by|this|are|de|la|que|el|los|en|se|por|su)\b/gi) ?? []).length / Math.max(1, s.split(/\s+/).length) > 0.12;
/** A paragraph cut in two by the end of a page: «Believing the» + «words of Durgā-devī…». */
export function mend(text) {
  const out = [];
  for (const p of text.split(/\n{2,}/)) {
    const a = out.at(-1);
    if (a && a.length > 60 && /[\p{L},;–—-]$/u.test(a.trimEnd()) && /^\p{Ll}/u.test(p) && !/^(?:[#>|]|:::|[-*] )/m.test(a + "\n" + p) && english(a) && english(p)) {
      const cut = /\p{L}-$/u.test(a.trimEnd()) && !/\s/.test(a.trimEnd().slice(-3)); // «some-» + «thing»: its hyphen stays, as in the text
      out[out.length - 1] = a.trimEnd() + (cut ? "" : " ") + p;
    } else out.push(p);
  }
  return out.join("\n\n");
}

/** The sections → files of the book, with their titles for the index. */
export function parts(sections) {
  const out = []; // { toc: [title, id, level], html }
  let cur = null, last = null;
  const start = () => { cur = { md: [], size: 0, toc: [] }; out.push(cur); };
  for (const [i, s] of sections.entries()) {
    const text = clean(s.text).trim();
    if (!text) continue;
    const name = base(clean(s.heading ?? "")).replace(/\s+/g, " "), pages = isPages(s.heading), fresh = name !== last || pages;
    if (!cur || (fresh && !pages) || cur.size > 160000) start();
    if (fresh && name) cur.toc.push([name, `s${i}`]);
    last = name;
    // the title, if the text does not say it itself
    const first = /^#{1,6} +(.+)/.exec(text)?.[1], own = first && base(first.replace(/[*_]/g, "")).toLowerCase() === name.toLowerCase();
    cur.md.push({ id: `s${i}`, text: fresh && name && !pages && !own && !text.replace(/[*_#]/g, "").trim().toLowerCase().startsWith(name.toLowerCase()) ? `## ${name}\n\n${text}` : text, pages });
    cur.size += text.length;
  }
  return out.map((f) => {
    // the pieces of one chapter are one text; the places of the index are marked inside
    const html = [];
    let run = [];
    const flush = () => { if (run.length) html.push(xhtml(mend(run.map((r) => r.text).join("\n\n")))); run = []; };
    for (const m of f.md) { if (f.toc.some((t) => t[1] === m.id)) { flush(); html.push(`<div id="${m.id}"></div>`); } run.push(m); }
    flush();
    return { toc: f.toc, html: html.join("\n") };
  });
}

/** A .zip in memory; the first file is not compressed (an EPUB asks for it). */
function zip(files) {
  const parts = [], dir = [];
  let at = 0;
  files.forEach(([name, data], i) => {
    const b = Buffer.from(data), z = i && !/\.jpg$/.test(name) ? zlib.deflateRawSync(b, { level: 9 }) : b, n = Buffer.from(name), h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(z === b ? 0 : 8, 8); h.writeUInt16LE(0x21, 12);
    h.writeUInt32LE(zlib.crc32(b), 14); h.writeUInt32LE(z.length, 18); h.writeUInt32LE(b.length, 22); h.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); h.copy(c, 6, 4, 30); c.writeUInt32LE(at, 42);
    dir.push(c, n); parts.push(h, n, z); at += 30 + n.length + z.length;
  });
  const d = Buffer.concat(dir), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(d.length, 12); e.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, d, e]);
}

const CSS = `body{font-family:Consolas,"Cascadia Code","Courier New",monospace;line-height:1.5;margin:0 4%}
h1,h2,h3,h4,h5,h6{text-align:center;line-height:1.3;margin:1.8em 0 1em;page-break-after:avoid}h1{font-size:1.4em}h2{font-size:1.25em}h3{font-size:1.12em}h4,h5,h6{font-size:1em}
p{margin:0 0 .9em}blockquote{margin:1em 1.5em}hr{border:0;border-top:1px solid;width:30%;margin:1.5em auto;opacity:.4}small{font-size:.88em}
.v{text-align:center;font-weight:bold;margin:1.5em 0 .8em;page-break-inside:avoid;page-break-after:avoid}.r{font-weight:normal;font-size:.85em}
.portada{text-align:center;margin:0}.portada img{max-width:100%;max-height:100%}.nota{text-align:center;font-size:.85em;opacity:.7;margin-top:3em}table{border-collapse:collapse}td,th{border:1px solid;padding:.2em .5em}`;

export function epub(sections, { title, author = "", lang = "en", cover = null, note = "" }) {
  title = clean(title); author = clean(author);
  const list = parts(sections), id = "urn:sha1:" + crypto.createHash("sha1").update(title + "|" + author + "|" + note).digest("hex"), es = lang === "es";
  const page = (t, body) => `<?xml version="1.0" encoding="utf-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${lang}" lang="${lang}"><head><meta charset="utf-8"/><title>${esc(t)}</title><link rel="stylesheet" type="text/css" href="estilo.css"/></head><body>\n${body}\n</body></html>`;
  const f = (i) => `c${String(i + 1).padStart(3, "0")}.xhtml`;
  let toc = list.flatMap((c, i) => c.toc.map(([t, a]) => [t, `${f(i)}#${a}`]));
  if (!toc.length) toc = [[title, f(0)]];
  const m = (s) => (s ? [s] : []);
  const files = [
    ["mimetype", "application/epub+zip"],
    ["META-INF/container.xml", `<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="b/libro.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`],
    ["b/estilo.css", CSS],
    ...(cover ? [["b/portada.jpg", cover], ["b/portada.xhtml", page(title, `<p class="portada"><img src="portada.jpg" alt="${esc(title)}"/></p>`)]] : []),
    ["b/titulo.xhtml", page(title, `<h1>${esc(title)}</h1>${author ? `<p class="v">${esc(author)}</p>` : ""}${note ? `<p class="nota">${esc(note)}</p>` : ""}`)],
    ["b/nav.xhtml", page(title, `<nav epub:type="toc" id="toc"><h1>${es ? "Índice" : "Contents"}</h1><ol>${toc.map(([t, h]) => `<li><a href="${h}">${esc(t)}</a></li>`).join("")}</ol></nav>`)],
    ...list.map((c, i) => [`b/${f(i)}`, page(c.toc[0]?.[0] ?? title, c.html || "<p></p>")]),
    ["b/toc.ncx", `<?xml version="1.0" encoding="utf-8"?><ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="${id}"/></head><docTitle><text>${esc(title)}</text></docTitle><navMap>${toc.map(([t, h], i) => `<navPoint id="n${i}" playOrder="${i + 1}"><navLabel><text>${esc(t)}</text></navLabel><content src="${h}"/></navPoint>`).join("")}</navMap></ncx>`],
    ["b/libro.opf", `<?xml version="1.0" encoding="utf-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">${id}</dc:identifier><dc:title>${esc(title)}</dc:title>${m(author && `<dc:creator>${esc(author)}</dc:creator>`).join("")}<dc:language>${lang}</dc:language><meta property="dcterms:modified">${new Date().toISOString().slice(0, 19)}Z</meta>${cover ? `<meta name="cover" content="img"/>` : ""}</metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/><item id="css" href="estilo.css" media-type="text/css"/><item id="tit" href="titulo.xhtml" media-type="application/xhtml+xml"/>${cover ? `<item id="img" href="portada.jpg" media-type="image/jpeg" properties="cover-image"/><item id="por" href="portada.xhtml" media-type="application/xhtml+xml"/>` : ""}${list.map((_, i) => `<item id="c${i}" href="${f(i)}" media-type="application/xhtml+xml"/>`).join("")}</manifest><spine toc="ncx">${cover ? `<itemref idref="por"/>` : ""}<itemref idref="tit"/><itemref idref="nav"/>${list.map((_, i) => `<itemref idref="c${i}"/>`).join("")}</spine></package>`],
  ];
  return { data: zip(files), files, toc: toc.length };
}

const strip = (s) => s.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
/** The letters and numbers of the book, and those of its text: they must be the same ones. */
export function lost(sections, files) {
  const L = (s) => s.replace(/[^\p{L}\p{M}\p{N}]+/gu, "");
  const a = L(sections.map((s) => clean(s.text).replace(/^:::[ \t]*verse/gm, "").replace(/<\/?small>/g, "").replace(/!\[\[[^\]]*\]\]/g, "").replace(/\[\[[^\]|]+\|([^\]]*)\]\]/g, "$1")).join("\n"));
  const b = L(files.filter(([n]) => /^b\/c\d+\.xhtml$/.test(n)).map(([, h]) => strip(h.replace(/^[\s\S]*?<body>/, ""))).join("\n"));
  return { text: a.length, book: b.length, less: a.length - b.length };
}
