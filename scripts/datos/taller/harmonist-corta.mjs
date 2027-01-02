// The old Harmonist, each volume cut into its issues, by harmonist-indice.txt: of each issue, its text by articles (for the app), its PDF
// with the original pages and their letters under them (so that it can be searched), its cover and its EPUB.   (1-1-2027)
//   node harmonist-corta.mjs <out folder> [--tomos=25,26] [--ver]        --ver: only says how each title was found and how it reads
import fs from "node:fs";
import path from "node:path";
import * as mupdf from "mupdf";
import { DIR, find, known, like, linesOf, pageOf } from "./harmonist-paginas.mjs";
import { issues } from "./harmonist-numeros.mjs";
import { polish, report, textOf } from "./harmonist-texto.mjs";

const out = process.argv[2], o = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3), SEE = process.argv.includes("--ver");
const only = o("tomos")?.split(",");
/** where the PDFs of the issues are kept: the app opens them by their path */
export const PDFS = "O:\\Gaudiya Vaisnavas DB\\Biblioteca\\The Harmonist";

const FIRST = /MASTER|SUPREME LORD|TOSHAN|HARMONIST|RARMONIST|CHAITANYA-?ERA|^ ?(?:OR|AND|SREE)$|VOL\.? ?X|GLORY/i;
const docs = new Map();
const source = (vol) => { if (!docs.has(vol)) { docs.clear(); docs.set(vol, mupdf.Document.openDocument(fs.readFileSync(path.join(DIR, fs.readdirSync(DIR).find((f) => f.startsWith(`The Harmonist Vol ${vol}`) && f.endsWith(".pdf")))), "application/pdf")); } return docs.get(vol); };

/** the last lines of an article: the ornament under it, read as letters («ee oe», «¶ es»), goes; and «Zo be continued,» is what it says */
function tidy(ps, year) {
  const word = (t) => (t.match(/\p{L}{3,}/gu) ?? []).some((w) => known(w) > 2);
  // (what is left of a bar of flowers: «RID ID AHG IB FBI (VIB IAB»)
  const flowers = (t) => { const w = t.match(/\p{L}+/gu) ?? [], n = w.join("").length, good = w.filter((x) => x.length > 2 && known(x) > 20 && !/^\p{Lu}{3}$/u.test(x)).join("").length; return n && good / n < 0.2 && !/^\(?[A-Z][a-z]+ [A-Z][a-z]+/.test(t) && (/\p{Lu}{4}/u.test(t) || n / t.replace(/\s/g, "").length < 0.75 || w.every((x) => x.length < 4)); };
  const NAMES = /Ed[.:]|\bDAS\b|BHAK|BHART|SUDHA|H\.\]/, gone = [];
  for (let n = 0; n < 4 && ps.length > 1; n++) {
    const t = ps.at(-1).text;
    if ((t === "[…]" && year > 1933) || (t.length < 15 && !word(t)) || (t.length < 160 && !NAMES.test(t) && flowers(t))) { gone.push(ps.pop().text); continue; }
    // (and behind the last words of it)
    const cut = [...t.matchAll(/[.!?,;:”’"](?= )|(?<=\p{Ll}{3})(?= \p{Lu}{2,}[^\p{Ll}]*$)/gu)].map((m) => m.index + m[0].length).filter((k) => t.length - k < 160).find((k) => t.slice(k).trim().length > 5 && !NAMES.test(t.slice(k)) && flowers(t.slice(k)) && !word(t.slice(k).replace(/\p{Lu}{2,}/gu, "")));
    if (cut) { gone.push("… " + t.slice(cut)); ps.at(-1).text = t.slice(0, cut); }
    break;
  }
  // (and the same before its first words: «8», «3 iS»)
  if (year > 1933) for (let n = 0; n < 4 && ps[n + 1]; n++) if (ps[n].text.length < 7 && !/\p{L}{3}|^\(?[IVX]+[.)]?$/u.test(ps[n].text)) gone.push("^" + ps.splice(n--, 1)[0].text);
  if (gone.length && process.env.VER) console.log("   fuera:", JSON.stringify(gone));
  for (const p of ps) {
    if (p.text.length < 90 && /ontinued from/i.test(p.text)) p.text = p.text.replace(/\b198(\d)\b/, "193$1").replace(/(?<=[Pp][.,]? ?)8(?=\d\d\b)/, "3").replace(/\b(193\d)\d\b/, "$1").replace(/\b193[89]\b/, (y) => (+y > year ? "1933" : y)).replace(/^\W*c?C?ontinued from (?:p|P)(?:age)?[.,]? ?(?:p[.,] ?)?(.*?)[\s.,)]*$/, "(Continued from p. $1)");
    p.text = p.text.replace(/^IT(is|was)\b/, "It $1").replace(/^CHAPTER (?:IIT|TIT|ITI|TTT|Ill)$/, "CHAPTER III");
  }
  const z = ps.at(-1);
  if (z) z.text = z.text.replace(/[(\s]*(?<!\S)[(]?[A-Za-z01-9’']{1,3}[ ’']?[o0]?[ ’']be [Cc]ontinued\W*$/, (m, at) => (at ? (/^\s*\n/.test(m) ? "\n\n" : " ") : "") + "(To be continued)");
}
/** an issue: [{ heading, text }], and what was not clear */
function build(i) {
  const notes = [], found = i.articles.map((a) => ({ ...a, ...(a.title.includes("(in Sanskrit") || a.title === "Notices" ? { y: 0, lines: [], how: "page" } : find(i.vol, a)) }));
  // (a title that is not across the page may be inside a column: it is looked for among the paragraphs of the article before it)
  const spots = [];
  for (const s of found) if (s.how === "NO" && spots.length) (spots.at(-1).inner ??= []).push(s); else spots.push(s);
  const rel = (n) => n - i.from + 1 - i.skip.filter((x) => x < n).length, sections = [];
  const cover = spots[0].page > i.from;
  // (the cover and its advertisements are read badly: its contents, as they are in the index)
  sections.push({ heading: `Contents (${cover ? `pp. 1–${rel(spots[0].page - 1)}` : "p. 1"})`, text: `**The Harmonist** · Vol. ${+i.vol}, No. ${+i.no.slice(3)} · ${i.when}\n\n` + i.articles.filter((a) => a.title !== "Notices").map((a) => `- ${a.title}`).join("\n") });
  let lost = 0, seen = 0;
  spots.forEach((s, k) => {
    const next = spots[k + 1], b = next ? (next.y > 30 || next.page === s.page ? next.page : next.page - 1) : i.to, yb = next && b === next.page ? next.y - pageOf(i.vol, next.page).tall * 0.7 : 1e9;
    const t = textOf(i.vol, s.page, s.y > 0 ? s.y - 4 : 0, b, yb, (n, w) => (!w ? i.skip.includes(n) : n === s.page) && (!w ||  s.lines.some((l) => l.w.includes(w))), /Chaitanya Bhagabat/.test(s.title));
    lost += t.lost; seen += t.seen;
    let ps = t.paragraphs;
    const parts = [];
    for (const x of s.inner ?? []) {
      let best = { s: 0.66 };
      for (let k = 0; k < ps.length; k++) for (const n of [1, 2]) {
        if (ps[k].page !== x.page || k + n > ps.length) continue;
        const v = like(x.title, ps.slice(k, k + n).map((p) => p.text).join(" "));
        if (v > best.s) best = { s: v, k, n };
      }
      if (best.k === undefined) notes.push(`${x.page} «${x.title}» no aparece`);
      else (parts.push({ x, ps: null }), (parts.at(-2) ?? { set ps(v) { s.own = v; } }).ps = ps.slice(0, best.k)), (ps = ps.slice(best.k + best.n));
    }
    if (parts.length) (parts.at(-1).ps = ps), (ps = s.own);
    if (s.title === "Notices") ps = [{ text: "*Notices and advertisements of the magazine: they are seen in the PDF of the issue.*" }];
    if (s.whole) ps = s.whole.map((text) => ({ text }));
    if (s.title.includes("(in Sanskrit")) ps = [{ text: "*These pages are in Sanskrit: they are read in the PDF of the issue.*" }];
    // the head of the first page («All glory to the Divine Master…», «Vol. XXV. June 1927»)
    while (k === 0 && ps.length > 1 && FIRST.test(ps[0].text) && ps[0].text.length < 260) ps.shift();
    // (who wrote it, or from where it goes on, and then the text)
    const at = ps.findIndex((p) => p.text.length > 120);
    // («THE doctrines», «I HAVE read», «A SPECIAL feature»: the word of the big letter)
    if (at >= 0 && at < 5) ps[at].text = ps[at].text.replace(/^(["“‘']?)(\p{Lu})(\p{Lu}+)(?=['’]?,? \p{Ll})/u, (m, q, a, b) => q + a + b.toLowerCase()).replace(/^(["“‘']?[AIO]) (\p{Lu}{2,})(?= \p{Ll})/u, (m, a, b) => a + " " + b.toLowerCase());
    for (let fix of s.fix ?? []) {
      // (the correction was written from a text with its words still together)
      if (!ps.some((p) => p.text.slice(0, 700).includes(fix.was))) fix = { ...fix, was: polish(fix.was) };
      const k = ps.findIndex((p) => p.text.slice(0, 700).includes(fix.was));
      if (k < 0) notes.push(`${s.page} no dice «${fix.was}»`);
      else if (!(ps[k].text = (fix.inside ? ps[k].text.slice(0, ps[k].text.indexOf(fix.was)) : "") + fix.is + ps[k].text.slice(ps[k].text.indexOf(fix.was) + fix.was.length))) ps.splice(k, 1);
    }
    tidy(ps, +i.date.slice(0, 4));
    // (how it begins, if that is no word)
    const begins = ps.find((p) => p.text.length > 120)?.text ?? "", w1 = /\p{L}+/u.exec(begins)?.[0] ?? "";
    if (!s.fix && s.lines.length && begins && (!/^[\W\d]*\p{Lu}/u.test(begins) || known(w1) < 20)) notes.push(`${s.page} empieza «${begins.slice(0, 40)}…»`);
    const put = (title, a, b, ps) => sections.push({ heading: `${title} (${a === b ? `p. ${a}` : `pp. ${a}–${b}`})`, text: ps.map((p) => p.text).join("\n\n").trim() || "—" });
    put(s.title, rel(s.page), parts.length ? rel(parts[0].x.page) : rel(b), ps);
    parts.forEach((p, k) => put(p.x.title, rel(p.x.page), parts[k + 1] ? rel(parts[k + 1].x.page) : rel(b), p.ps));
  });
  return { sections, notes, lost, seen };
}

/** its PDF: the pages as they are, with the words under them */
function pdf(i, file) {
  const src = source(i.vol), doc = new mupdf.PDFDocument(), map = doc.newGraftMap(), face = new mupdf.Font("Helvetica"), font = doc.addSimpleFont(face);
  const wide = (s) => [...s].reduce((n, c) => n + face.advanceGlyph(face.encodeCharacter(c.codePointAt(0)), 0), 0);
  let at = -1;
  for (let n = i.from; n <= i.to; n++) {
    if (i.skip.includes(n)) continue;
    map.graftPage(-1, src, n - 1);
    const p = pageOf(i.vol, n), page = doc.findPage(++at);
    if (!p) continue;
    const box = doc.loadPage(at).getBounds(), H = box[3] - box[1];
    let s = "q\nBT 3 Tr\n";
    for (const l of linesOf(p.all.filter((w) => w[3] < p.H * 0.09 && w[5] > 10), p.tall)) for (const w of l.w) {
      const t = w[4].replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/[^\x20-\x7e]/g, "");
      if (!t) continue;
      const size = Math.max(4, l.h * 1.25), z = (100 * w[2]) / Math.max(0.1, wide(t) * size);
      s += `/F0 ${size.toFixed(1)} Tf ${z.toFixed(0)} Tz 1 0 0 1 ${w[0].toFixed(1)} ${(H - w[1] - w[3] * 0.85).toFixed(1)} Tm (${t.replace(/[\\()]/g, "\\$&")} ) Tj\n`;
    }
    s += "ET\nQ\n";
    let res = page.get("Resources");
    if (!res.isDictionary()) page.put("Resources", (res = doc.newDictionary()));
    if (!res.get("Font").isDictionary()) res.put("Font", doc.newDictionary());
    res.get("Font").put("F0", font);
    const was = page.get("Contents"), all = doc.newArray();
    all.push(doc.addStream("q\n", {}));
    if (was.isArray()) was.forEach((x) => all.push(x)); else all.push(was);
    all.push(doc.addStream("\nQ\n" + s, {}));
    page.put("Contents", all);
  }
  const info = doc.newDictionary();
  info.put("Title", doc.newString(`The Harmonist, Vol. ${+i.vol}, No. ${i.no.slice(3)}, ${i.when}`));
  doc.getTrailer().put("Info", doc.addObject(info));
  fs.writeFileSync(file, doc.saveToBuffer("garbage,compress").asUint8Array());
}
function cover(i, file) {
  const page = source(i.vol).loadPage(i.from - 1), b = page.getBounds(), k = 480 / (b[2] - b[0]);
  fs.writeFileSync(file, page.toPixmap([k, 0, 0, k, -b[0] * k, -b[1] * k], mupdf.ColorSpace.DeviceRGB, false, true).asJPEG(84, false));
}

if (!SEE) fs.mkdirSync(out, { recursive: true });
let all = 0;
for (const i of issues()) {
  if (only && !only.includes(i.vol)) continue;
  const { sections, notes, lost, seen } = build(i), text = sections.map((s) => s.text).join(" "), ws = text.match(/\p{L}{3,}/gu) ?? [], ok = ws.filter((w) => known(w)).length / ws.length;
  all++;
  console.log(`${i.no} ${i.when} | ${i.to - i.from + 1 - i.skip.length} p. | ${sections.length} | ${Math.round(text.length / 1000)}K | ${(ok * 100).toFixed(1)}% | […] ${lost}/${seen}${notes.length ? "\n    " + notes.join("\n    ") : ""}`);
  if (SEE) continue;
  const name = `The Harmonist ${i.no} (${i.when})`, file = path.join(PDFS, name + ".pdf");
  fs.mkdirSync(PDFS, { recursive: true });
  if (!fs.existsSync(file) || process.argv.includes("--pdf")) pdf(i, file);
  cover(i, path.join(out, `${i.no}.jpg`));
  fs.writeFileSync(path.join(out, `${i.no}.json`), JSON.stringify({ title: `The Harmonist ${i.no} · ${i.when}`, date: i.date, dir: "Libros/The Harmonist (1927–1937)", source: file, photo: true, cover: path.resolve(out, `${i.no}.jpg`), sections }, null, 1));
}
const r = report();
console.log(`${all} números; ${r.fixed.length} palabras arregladas, ${r.unknown.length} sin conocer`);
