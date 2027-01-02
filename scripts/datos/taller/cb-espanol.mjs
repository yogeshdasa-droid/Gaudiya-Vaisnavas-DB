// The Caitanya-bhāgavata in Spanish (Radharanikijay, 836 pages; #6738), read again from its PDF: its chapters, its paragraphs, its italics, and the
// big letter with which each chapter begins, that was lost.   (1-1-2027)
//   node cb-espanol.mjs <the PDF> <out.json>      → [{ part: "Ādi", ch: 5, title, paragraphs: [...] }, …] and what goes before the first one
import fs from "node:fs";
import * as mupdf from "mupdf";

const PARTS = { "adi-kanda": "Ādi", "madhya-kanda": "Madhya", "antya-kanda": "Antya" };

/** the lines of a page: what is at the same height, from left to right, with its italics as *…* */
function lines(page) {
  const all = [];
  let bl = null;
  page.toStructuredText("preserve-whitespace").walk({
    beginLine: () => (bl = []),
    onChar: (c, _o, font, size, q) => bl.push({ c, it: /Italic|It$/.test(font.getName()), font: font.getName().replace(/^.*\+/, ""), size: Math.round(size), x: q[0], y: q[7], e: q[2] }),
    endLine: () => bl.length && all.push(bl),
  });
  const rows = [];
  for (const l of all) {
    const y = l[0].y, big = l[0].size >= 20, r = !big && rows.find((r) => !r.big && Math.abs(r.y - y) < 3);
    if (r) r.chars.push(...l); else rows.push({ y, big, chars: [...l] });
  }
  return rows.map((r) => {
    const cs = r.chars.sort((a, b) => a.x - b.x);
    let t = "", it = false;
    cs.forEach((c, k) => {
      const now = c.it && !r.big;
      if (now !== it && c.c.trim()) { t = it ? t.replace(/(\s*)$/, "*$1") : t + "*"; it = now; }
      if (k && c.x - cs[k - 1].e > c.size * 0.22 && !/\s$/.test(t) && c.c !== " ") t += " ";
      t += c.c;
    });
    if (it) t = t.replace(/(\s*)$/, "*$1");
    const first = cs.find((c) => c.c.trim()) ?? cs[0];
    return { x: first.x, y: r.y, size: Math.max(...cs.map((c) => c.size)), font: first.font, t: t.replace(/\u00ad/g, "") };
  }).filter((r) => r.t.trim()).sort((a, b) => a.y - b.y);
}

export function read(pdf) {
  const doc = mupdf.Document.openDocument(fs.readFileSync(pdf), "application/pdf"), chapters = [], front = [], known = new Map(), notes = [];
  let ch = null, cap = null;
  const pages = Array.from({ length: doc.countPages() }, (_, p) => lines(doc.loadPage(p)));
  for (const L of pages) for (const l of L) for (const w of l.t.toLowerCase().match(/\p{L}+/gu) ?? []) known.set(w, (known.get(w) ?? 0) + 1);
  const join = (a, b) => {
    a = a.trimEnd(); b = b.trimStart();
    const m = /(\p{L}+)-(\*?)$/u.exec(a), n = /^(\*?)(\p{Ll}+)/u.exec(b);
    if (m && n) { const w = (m[1] + n[2]).toLowerCase(); return (known.get(w) ?? 0) > 0 && !(m[2] && !n[1]) ? a.replace(/-\*?$/, "") + b.replace(/^\*/, "") : a + b; }
    return `${a} ${b}`;
  };
  pages.forEach((L, p) => {
    const title = L.find((l) => l.font.startsWith("Poetica") && l.size === 24), part = title && PARTS[title.t.replace(/\*/g, "").trim().toLowerCase()];
    if (part) {
      const big = L.filter((l) => l.size === 15), no = chapters.filter((c) => c.part === part).length + 1;
      if (!/Cap[ií]tulo/.test(big[0]?.t)) throw new Error(`p. ${p + 1}: ¿qué capítulo es? ${big.map((l) => l.t)}`);
      ch = { part, ch: no, title: big.slice(1).map((l) => l.t.replace(/\*/g, "").trim()).join(" "), page: p + 1, paragraphs: [] };
      chapters.push(ch);
    } else if (title || L.some((l) => l.font.startsWith("Poetica") && l.size === 30)) {
      // what goes before the first chapter: «introducción», «agradecimientos», «mangalacharana»
      ch = !chapters.length && title ? { part: "", ch: front.length + 1, title: title.t.replace(/\*/g, "").trim(), page: p + 1, paragraphs: [] } : null;
      if (ch) front.push(ch);
    }
    if (!ch) return;
    const c = L.find((l) => l.size === 32);
    cap = c ? { t: c.t.replace(/\*/g, "").trim(), y: c.y } : null;
    const body = L.filter((l) => l.size === 11), left = Math.min(...body.filter((l) => !cap || l.y > cap.y + 6).map((l) => l.x));
    L.filter((l) => ![11, 15, 24, 32].includes(l.size) && l.y > 45 && l.y < 590).forEach((l) => notes.push(`p. ${p + 1} ${l.font} ${l.size}: ${l.t.trim()}`));
    let begun = false;
    for (const l of body) {
      if (l.y > 592) continue;
      const beside = cap && l.y <= cap.y + 4 && l.y > cap.y - 40, P = ch.paragraphs;
      if (beside && !begun) { P.push((cap.t + l.t.trimStart()).replace(/^(¡?\p{L})\s+(?=\p{Ll})/u, "$1")); begun = true; }
      else if (beside || l.x - left < 5) { if (!P.length) P.push(l.t.trim()); else P[P.length - 1] = join(P[P.length - 1], l.t); }
      else P.push(l.t.trim());
    }
  });
  for (const c of [...front, ...chapters]) c.paragraphs = c.paragraphs.map((t) => t.replace(/\*(\s*)\*/g, "$1").replace(/\*(\s+)/g, (m, s, k, all) => ((all.slice(0, k).match(/\*/g) ?? []).length % 2 ? m : s + "*")).replace(/ +/g, " ").replace(/ ([,.;:!?”)])/g, "$1").replace(/([¡¿“(]) /g, "$1").trim()).filter(Boolean);
  return { chapters, front, notes };
}

if (process.argv[1]?.endsWith("cb-espanol.mjs")) {
  const { chapters, front, notes } = read(process.argv[2]);
  if (process.argv[4]) fs.writeFileSync(process.argv[4], JSON.stringify(front, null, 1));
  fs.writeFileSync(process.argv[3], JSON.stringify(chapters, null, 1));
  console.log(chapters.length, "capítulos,", chapters.reduce((n, c) => n + c.paragraphs.length, 0), "párrafos,", chapters.reduce((n, c) => n + c.paragraphs.join("").length, 0), "letras");
  console.log(notes.slice(0, 40).join("\n"));
}
