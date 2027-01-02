// Harmonist Monthly (the articles that harmonist-mensual.mjs brought from purebhakti.com) → one book for each year, its articles by their date.
// They are free to be given again with their licence (Creative Commons BY-SA 3.0), that is said in each book.   (1-1-2027)
//   node harmonist-mensual-libros.mjs <out folder> [--ver=<part of a name>]      --ver: shows how an article comes out
import fs from "node:fs";
import path from "node:path";
import * as mupdf from "mupdf";
import { HOME } from "./cambia.mjs";

const D = path.join(HOME, "harmonist", "mensual"), out = process.argv[2], see = process.argv.find((a) => a.startsWith("--ver="))?.slice(6);
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const NAMED = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", ndash: "–", mdash: "—", hellip: "…", eacute: "é", copy: "©", shy: "", zwnj: "", zwj: "", middot: "·", bull: "•", deg: "°" };
const decode = (s) => s.replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&(\w+);/g, (m, n) => NAMED[n] ?? m);

/** the article itself, without the page around it */
function bodyOf(h) {
  const i = h.indexOf("com-content-article__body"), a = h.indexOf(">", i) + 1, re = /<(\/?)div\b[^>]*>/g;
  let d = 1, k = a, m;
  re.lastIndex = a;
  while (d && (m = re.exec(h))) (d += m[1] ? -1 : 1), (k = m.index);
  return h.slice(a, k);
}
/** its blocks: { kind: p | h | li | quote, centre, text }, with *italics* and **bold** */
function blocksOf(html) {
  const s = html.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style|joomla|aside)\b[\s\S]*?<\/\1>/gi, "").replace(/[\uFEFF\u200B\u00AD]/g, "").replace(/<div[^>]*jce_caption[\s\S]*?<\/div>\s*(?:<\/div>)?/gi, "");
  const list = [], stack = [];
  let cur = null;
  const runs = () => (cur ??= { runs: [], kind: stack.findLast((t) => /^(h\d|li|blockquote)$/.test(t.tag))?.tag ?? "p", centre: stack.some((t) => t.centre), right: stack.at(-1)?.right ?? false, cls: stack.findLast((t) => t.cls)?.cls ?? "" }).runs;
  const close = () => { if (cur?.runs.some((r) => r.t.trim())) list.push(cur); cur = null; };
  const style = () => ({ i: stack.some((t) => t.i), b: stack.some((t) => t.b), sup: stack.some((t) => t.tag === "sup") });
  for (const m of s.matchAll(/<(\/?)([a-z]\w*)([^>]*)>|([^<]+)/gi)) {
    if (m[4] !== undefined) {
      const t = decode(m[4]).replace(/\s+/g, " ").replace(/_{4,}/g, "").replace(/\*/g, "†").replace(/<\/?(?:br|em|p|strong|i|b)\b[^>]*>/g, " "); // (their footnotes are «*», that here is for italics)
      if (t === " " && !cur) continue;
      if (t) runs().push({ t, ...style() });
      continue;
    }
    const tag = m[2].toLowerCase(), a = m[3], block = /^(p|div|h\d|li|ul|ol|blockquote|center|table|tr|td)$/.test(tag);
    if (tag === "br") { if (cur) cur.runs.push({ t: "\n", br: true }); continue; }
    if (tag === "hr") { close(); list.push({ kind: "hr", runs: [] }); continue; }
    if (tag === "img" || tag === "input") continue;
    if (block) close();
    if (m[1]) { const k = stack.findLastIndex((t) => t.tag === tag); if (k >= 0) stack.splice(k); }
    else {
      const st = /style="([^"]*)"/i.exec(a)?.[1] ?? "", cls = /class="([^"]*)"/i.exec(a)?.[1] ?? "";
      // (a paragraph closes the one before it)
      if (tag === "p") { const k = stack.findLastIndex((t) => t.tag === "p"); if (k >= 0) stack.splice(k); }
      stack.push({ tag, i: tag === "em" || tag === "i" || /font-style:\s*italic/i.test(st), b: tag === "strong" || tag === "b" || /font-weight:\s*(bold|[6-9]00)/i.test(st), centre: tag === "center" || /text-align:\s*center/i.test(st + a) || /title|subtitle|author|head/i.test(cls), right: /text-align:\s*right/i.test(st) || /right/.test(cls), cls });
    }
  }
  close();
  for (const b of list) {
    // the same letter together, and the marks beside the words
    let t = "";
    const rs = [];
    for (const r of b.runs) { const l = rs.at(-1); if (l && !r.br && !l.br && l.i === r.i && l.b === r.b && l.sup === r.sup) l.t += r.t; else rs.push({ ...r }); }
    for (const r of rs) {
      if (r.br) { t = t.replace(/ +$/, "") + "\n"; continue; }
      const [, x, w, y] = /^(\s*)([\s\S]*?)(\s*)$/.exec(r.t);
      if (!w) { t += r.t; continue; }
      const mark = r.sup ? "" : (r.b && !/^h/.test(b.kind) ? "**" : "") + (r.i ? "*" : "");
      t += x + (r.sup ? `[${w}]` : mark && /[\p{L}\p{N}]/u.test(w) ? mark + w + [...mark].reverse().join("") : w) + y;
    }
    b.text = t.split("\n").map((l) => l.replace(/ {2,}/g, " ").trim()).join("\n").replace(/^\n+|\n+$/g, "").replace(/\n{3,}/g, "\n\n");
  }
  return list.filter((b) => (b.text && !/^[†\s*]+$/.test(b.text)) || b.kind === "hr");
}
const bare = (s) => s.replace(/[*_]/g, "").trim();
/** what is not of the article: the banner, the blessing, the licence */
const BANNER = /^(?:śrī śrī guru(?:[ -]gaur[aā]ṅga(?:u)?)? jayata[ḥh]!?|rays of the harmonist(?: on-?line)?|(?:the )?harmonist monthly|cc-by-sa|download (?:this|pdf).*|click here.*|read more.*|share this.*|back to top.*)$/i;
const LICENCE = /is licensed under a|Creative Commons|banner-logo|redistribute this article/i;

/** the web says the year before: their number shows it (Issue 14, between December 2021 and January 2022…) */
const WRONG = { "\"There is no way I can imagine a separate institution\"": "2022", "Memories in Separation": "2022", "An Offering of Transcendental Memories – Part Two": "2020", "When Genuine Humility Becomes Steadfast": "2022", "Remain in the Line of Śrīla Bhaktivinoda Ṭhākura": "2022", "Enter Into the Message of the Gosvāmīs": "2022", "Yearning to Remain in Vraja": "2022", "Memories of Śrīla Bhaktivedānta Vāmana Gosvāmī Mahārāja": "2022" };
/** the dedication that each one has over it: it is said once in each book */
const DEDICATION = /^(?:dedicated to|inspired by and under the guidance of|nitya-l[iī]l[aā] prav?i[sṣ][tṭ]a o[mṁ] vi[sṣ][nṇ]up[aā]da|(?:dedicated to|inspired by and under the guidance of)\s+nitya-l[iī]l[aā].*|sri sri guru gauranga jayatah!?|[sś]r[iī] [sś]r[iī]mad bhakti prajñ?[aā]n?[aā]?na ke[sś]ava gosv[aā]m[iī] m[aā]h?[aā]r[aā]ja|[sś]r[iī] [sś]r[iī]mad bhaktived[aā]nta n[aā]r[aā]ya[nṇ]a gosv[aā]m[iī] m[aā]h[aā]r[aā]ja)$/i;
function article(x) {
  const h = fs.readFileSync(path.join(D, "html", x.url.split("/").pop() + ".html"), "utf8");
  const h1 = decode((/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(h)?.[1] ?? "").replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
  const title = h1 && !/^read more/i.test(h1) ? h1 : x.title.replace(/^read more[:\s]*/i, "");
  let bs = blocksOf(bodyOf(h));
  const end = bs.findIndex((b) => LICENCE.test(b.text ?? ""));
  if (end >= 0) bs = bs.slice(0, end);
  bs = bs.filter((b) => b.kind === "hr" || !BANNER.test(bare(b.text)));
  // when it came out: «Year 7, Issue 5 · Posted: 17 June 2014»
  const head = bs.slice(0, 14).find((b) => /posted:/i.test(b.text ?? "")), said = bare(head?.text ?? "").replace(/\n+/g, " · ");
  if (head) bs.splice(bs.indexOf(head), 1);
  const days = [...said.replace(/.*?posted:/i, "").matchAll(/(\d{1,2})(?:st|nd|rd|th)?\s+(\p{L}+),?\s+(\d{4})/gu)].map((d) => {
    const m = MONTHS.findIndex((n) => n.toLowerCase().startsWith(d[2].toLowerCase().slice(0, 3)) || (n === "September" && /^sp/i.test(d[2])));
    return m < 0 ? "" : `${d[3]}-${String(m + 1).padStart(2, "0")}-${d[1].padStart(2, "0")}`;
  }).filter(Boolean).sort();
  const date = WRONG[title]?.concat(days[0]?.slice(4) ?? "") ?? days[0] ?? "";
  // (the dedication, among its first lines)
  const ded = bs.slice(0, 12).filter((b) => b.kind !== "hr" && DEDICATION.test(bare(b.text).replace(/\s+/g, " ")));
  if (ded.length > 1) bs = bs.filter((b) => !ded.includes(b));
  const ps = [];
  for (const [i, b] of bs.entries()) {
    if (b.kind === "hr") continue;
    let t = b.text;
    // its own title again, over the text
    if (i < 8 && foldish(bare(t).replace(/\n/g, " ")) === foldish(title)) continue;
    if (/^h\d$/.test(b.kind) && i < 6 && /^(?:by|from|a letter|a discourse|excerpts?|translated|adapted|[sś]r[iī]l?a? )/i.test(bare(t))) t = `*${bare(t).replace(/\n+/g, " ")}*`;
    else if (/^h\d$/.test(b.kind)) t = `### ${bare(t).replace(/\n+/g, " ")}`;
    else if (b.kind === "li") t = "- " + t.replace(/\n+/g, " ");
    else if (b.centre && /^\*\*[^*]+\*\*$/.test(t) && t.length < 110 && i > 5) t = `### ${bare(t)}`;
    else t = t.replace(/\n\n+/g, "\n\n").replace(/([^\n])\n(?!\n)/g, "$1  \n");
    if (ps.at(-1)?.startsWith("- ") && t.startsWith("- ")) ps[ps.length - 1] += "\n" + t; else ps.push(t);
  }
  return { title, date, said, cat: x.cat, text: ps.join("\n\n").trim(), url: x.url };
}
function foldish(s) { return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, ""); }

const list = JSON.parse(fs.readFileSync(path.join(D, "lista.json"), "utf8"));
if (see) {
  for (const x of list.filter((x) => x.url.includes(see))) { const a = article(x); console.log(`### ${a.title} | ${a.date} | ${a.said} | ${a.cat}\n\n${a.text}\n`); }
  process.exit();
}
const all = list.map(article);

// ---- the books: a year with its special editions
const GURU = "Centenary of Śrīla Bhaktivedānta Nārāyaṇa Gosvāmī Mahārāja", VAMANA = "Centenary of Śrīla Bhaktivedānta Vāmana Gosvāmī Mahārāja";
/** of the «print editions» of the web, those that are not in the printed Rays of the library (eleven of fifteen are the same) */
const PRINTED = /^(?:Mathurā: The Sārasvata|A few waves|The Self-Surrender)/;
const books = new Map();
for (const a of all) {
  const y = +(/year-(\d+)/.exec(a.cat)?.[1] ?? 0);
  if (/print-editions/.test(a.cat) && !PRINTED.test(a.title)) continue;
  const name = /^(104|105|109|113)-/.test(a.cat) ? GURU : /^11[24]-/.test(a.cat) ? VAMANA : y >= 16 || /print/.test(a.cat) ? "Years 16–17" : y >= 14 ? "Years 14–15" : `Year ${y}`;
  if (!books.has(name)) books.set(name, []);
  books.get(name).push(a);
}
const day = (d) => (d ? `${+d.slice(8)} ${MONTHS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}` : ""), LAND = "Libros/Harmonist Monthly";
fs.mkdirSync(out, { recursive: true });
let n = 0;
for (const [name, as] of books) {
  // (those without a day, «Mathurā», in the order of their parts, at the end)
  const part = (t) => ["One", "Two", "Three", "Four"].findIndex((p) => t.endsWith("Part " + p));
  as.sort((a, b) => (a.date || "9").localeCompare(b.date || "9") || part(a.title) - part(b.title));
  const years = as.map((a) => +a.date.slice(0, 4)).filter(Boolean), span = [...new Set([Math.min(...years), Math.max(...years)])].join("–");
  const title = `Harmonist Monthly · ${name} · ${span}`, id = name === GURU ? "centenary-narayana" : name === VAMANA ? "centenary-vamana" : name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const sections = [{
    heading: "About these issues",
    text: `**Harmonist Monthly** · ${name} · ${span}\n\nThe articles of the *Harmonist Monthly* (*Rays of The Harmonist On-line*), one each month and the special editions, by the day they came out.\n\nDedicated to *nitya-līlā praviṣṭa oṁ viṣṇupāda* **Śrī Śrīmad Bhakti Prajñāna Keśava Gosvāmī Mahārāja**. Inspired by and under the guidance of *nitya-līlā praviṣṭa oṁ viṣṇupāda* **Śrī Śrīmad Bhaktivedānta Nārāyaṇa Gosvāmī Mahārāja**.\n\n` + as.map((a) => `- ${a.title}${a.date ? ` · ${day(a.date)}` : ""}`).join("\n") + `\n\n*Source: purebhakti.com, «Harmonist Monthly». The articles are given under a Creative Commons Attribution-Share Alike 3.0 Unported licence, and belong to Rays of The Harmonist.*`,
  }];
  for (const a of as) {
    const when = a.date ? `${MONTHS[+a.date.slice(5, 7) - 1]} ${a.date.slice(0, 4)}` : "", issue = a.said.replace(/ · Posted:.*$|^Posted:.*$/i, "").replace(/Spei?ci?al|Speical/gi, "Special").replace(/Year-(\d)/g, "Year $1").trim();
    sections.push({ heading: a.title.replace(/\s+/g, " ") + (when ? ` (${when})` : ""), text: `*${[issue, a.date && day(a.date)].filter(Boolean).join(" · ") || "From the print editions"}*\n\n${a.text}` });
  }
  cover(name === GURU || name === VAMANA ? ["Centenary of", ...name.slice(13).replace("Śrīla Bhaktivedānta ", "Śrīla Bhaktivedānta|").replace(" Gosvāmī", "|Gosvāmī").split("|")] : [name], span, path.join(out, `m-${id}.jpg`));
  fs.writeFileSync(path.join(out, `m-${id}.json`), JSON.stringify({ title, date: as.find((a) => a.date).date.slice(0, 7), dir: LAND, source: `https://www.purebhakti.com/resources/harmonist-monthly#${id}`, cover: path.resolve(out, `m-${id}.jpg`), sections }, null, 1));
  n += as.length;
  console.log(`${title} | ${as.length} artículos | ${Math.round(sections.reduce((k, s) => k + s.text.length, 0) / 1000)}K`);
}
console.log(books.size, "libros,", n, "artículos;", all.filter((a) => !a.date).length, "sin fecha");

/** a cover drawn for it, sober: its name, the year and when */
function cover(lines, when, file) {
  const W = 600, H = 820, pix = new mupdf.Pixmap(mupdf.ColorSpace.DeviceRGB, [0, 0, W, H], false), RGB = mupdf.ColorSpace.DeviceRGB, I = mupdf.Matrix.identity;
  const face = (f) => new mupdf.Font(f, fs.readFileSync("C:/Windows/Fonts/" + f)), serif = face("cambria.ttc"), bold = face("cambriab.ttf"), ital = face("cambriai.ttf");
  pix.clear(255);
  const dev = new mupdf.DrawDevice(I, pix), box = (x, y, w, h) => { const p = new mupdf.Path(); p.rect(x, y, x + w, y + h); return p; };
  const WINE = [0.42, 0.11, 0.16], GOLD = [0.72, 0.55, 0.24], PAPER = [0.965, 0.945, 0.9];
  dev.fillPath(box(0, 0, W, H), false, I, RGB, PAPER, 1);
  const frame = (d, w, c) => [[d, d, W - 2 * d, w], [d, H - d - w, W - 2 * d, w], [d, d, w, H - 2 * d], [W - d - w, d, w, H - 2 * d]].forEach((b) => dev.fillPath(box(...b), false, I, RGB, c, 1));
  frame(22, 3, WINE); frame(32, 1, GOLD);
  const say = (s, f, size, y, c, gap = 0) => {
    const wide = [...s].reduce((n, ch) => n + f.advanceGlyph(f.encodeCharacter(ch.codePointAt(0)), 0) * size + gap, -gap), t = new mupdf.Text();
    const z = Math.min(1, (W - 110) / wide); let x = (W - wide * z) / 2;
    for (const ch of s) { const g = f.encodeCharacter(ch.codePointAt(0)); t.showGlyph(f, [size * z, 0, 0, -size * z, x, y], g, ch.codePointAt(0)); x += (f.advanceGlyph(g, 0) * size + gap) * z; }
    dev.fillText(t, I, RGB, c, 1);
  };
  say("THE", serif, 24, 150, GOLD, 8); say("HARMONIST", bold, 70, 222, WINE, 3); say("MONTHLY", serif, 32, 272, GOLD, 14);
  dev.fillPath(box(W / 2 - 90, 312, 180, 1.5), false, I, RGB, GOLD, 1);
  lines.forEach((l, i) => say(l, lines.length > 1 ? (i ? bold : ital) : bold, lines.length > 1 ? 32 : 58, (lines.length > 1 ? 400 : 455) + i * 46, WINE));
  say(when, serif, 36, 625, GOLD, 2);
  say("Rays of The Harmonist", ital, 24, 738, WINE);
  dev.close();
  fs.writeFileSync(file, pix.asJPEG(88, false));
}
