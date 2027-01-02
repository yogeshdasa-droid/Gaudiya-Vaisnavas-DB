// The two books in Spanish of the Bṛhad-bhāgavatāmṛta (Radharanikijay; #6659, first canto, and #6658, first part of the second), read again from
// their PDFs: each verse with its number, its lines and its translation as a paragraph of its own.   (2-1-2027)
//   node bb-espanol.mjs <1|2> <the PDF> <out.json>      → { sections: [{ heading, text }] } for ../ocr/pdfjs/cargar-uno.mjs
// The second one is in the old letters of Balaram («Çré Kåñëa»), and in its chapters 3 and 4 the translations of 389 verses are not text: Word
// drew them, letter by letter, because they had a shadow. Their 85,000 letters have only 152 shapes: SHAPES says which letter each one is
// (mirar/letras-dibujadas.mjs gathers them by their curves, mirar/hoja-letras.mjs puts them in a sheet, to look at them).
import fs from "node:fs";
import * as mupdf from "mupdf";
import { drawn } from "./mirar/letras-dibujadas.mjs";

// «*a»: slanted. What a letter took with it (the dot of the «i» before it, its accent) is said with the letter it is
const SHAPES = `Ś r ī G o p a - k u m ā d i j : O h , *b *r *ā *h *m *a *ṇ c n e g s é t B l b v q í ñ . S g M ṇ ḍ y ó R B á V ṛ L *g *u *d *e *v E *p f z A ( *k *t *i ~ ) D *n “ P x *s *ṇ *y *ḍ *ū T ū ṅ ṣ C *ṛ . *m ú Y *, N É *l *´a ¿ ? ś J *c Q K ṇ *o P – ṭ ¡ ! I U ṇ ¡ b *ṣ *ṭ *k *ī H *, *´r *ṇ *j ~ *á *ṣ A *B *, ; *i *ṅ *S *Kī *D ~ *s *J *? ~ F B *a ṁ B *ī, a . *ā ’ Ṁ *n`.split(" ");
const OLD = { ä: "ā", é: "ī", ü: "ū", å: "ṛ", è: "ṝ", ì: "ṅ", ï: "ñ", ö: "ṭ", ò: "ḍ", ë: "ṇ", ç: "ś", ñ: "ṣ", à: "ṁ", ù: "ḥ", Ä: "Ā", É: "Ī", Ü: "Ū", Å: "Ṛ", Ì: "Ṅ", Ï: "Ñ", Ö: "Ṭ", Ò: "Ḍ", Ë: "Ṇ", Ç: "Ś", Ñ: "Ṣ", À: "Ṁ", Ù: "Ḥ", π: "é", "∏": "É", "€": "ā", "™": "ū", "˘": "ṁ", ã: "ā" };
const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];

/** the letters of a page that are text, as { c, x, e, y, size, it, bold, font } */
function letters(page, old) {
  const all = [];
  page.toStructuredText("preserve-whitespace").walk({
    onChar: (c, _o, font, size, q) => { const name = font.getName().replace(/^.*\+/, ""); all.push({ c: old || /Goudy/.test(name) ? c.replace(/./u, (x) => OLD[x] ?? x) : c, x: q[4], e: q[6], y: q[5], size: Math.round(size), it: /Italic|It$|Corsiva/.test(name) || Math.abs(q[0] - q[4]) > size * 0.12, bold: /Bold/.test(name) && !/Goudy/.test(name), font: name }); },
  });
  return all;
}
/** those of the page that are drawn */
const shapesOf = (lines) => lines.flatMap((l) => {
  const plain = l.glyphs.filter(([s]) => /^\*?[aeiounmrtdh]$/.test(SHAPES[s])), y = plain.length ? median(plain.map((g) => g[4])) : l.y1 - 3, out = [];
  let last = null;
  for (const [s, x0, x1, y0, y1] of l.glyphs) {
    const a = SHAPES[s];
    if (a === undefined) throw new Error(`p. ${l.p}: una forma nueva, la ${s}`);
    if (a === "~" || (last && last[0] === s && Math.abs(last[1] - x0) < 0.6)) continue;
    last = [s, x0];
    const it = a.length > 1 && a[0] === "*", c = it ? a.slice(1) : a;
    out.push({ c: c === "," && y1 < y - 3 ? "’" : c, x: x0, e: x1, y, size: 12, it, bold: true, drawn: true });
  }
  return out;
});
/** letters → the lines of the page, from top to bottom, with their italics as *…* */
function rows(all) {
  const R = [];
  for (const c of all) { const r = R.find((r) => Math.abs(r.y - c.y) < 4); if (r) r.cs.push(c); else R.push({ y: c.y, cs: [c] }); }
  return R.map((r) => {
    const cs = r.cs.sort((a, b) => a.x - b.x), ink = cs.filter((c) => c.c.trim());
    if (!ink.length) return null;
    let t = "", it = false, prev = null;
    for (const c of cs) {
      const gap = prev && c.x - prev.e, space = prev && (c.drawn ? gap > 2.25 || (gap > 1.2 && prev.it && !c.it && /\p{L}/u.test(prev.c) && /\p{L}/u.test(c.c)) : gap > c.size * 0.2);
      if (space && !/\s$/.test(t) && c.c.trim()) t += " ";
      if (c.it !== it && c.c.trim() && /[\p{L}\p{N}]/u.test(c.c)) { t = it ? t.replace(/([\s“”‘’(),.;:!?¡¿\[\]-]*)$/u, "*$1") : t + "*"; it = c.it; }
      t += c.c;
      if (c.c.trim()) prev = c;
    }
    if (it) t = t.replace(/([\s”’),.;:!?]*)$/u, "*$1");
    return { y: r.y, x: ink[0].x, e: ink.at(-1).e, size: median(ink.map((c) => c.size)), it: ink.filter((c) => c.it).length > ink.length * 0.7, bold: ink.filter((c) => c.bold).length > ink.length * 0.6, font: ink[0].font, t: t.replace(/\u00ad/g, "").replace(/\s+/g, " ").replace(/’’/g, "”").replace(/s(\*?)´([ar])/g, "ś$1$2").trim() };
  }).filter(Boolean).sort((a, b) => a.y - b.y);
}

const LABEL = /^(?:VERSOS?|Versos?|VERCO|VESO|TEXTO?S?)\s+(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?$/, NOTES = /^(?:El )?[^\p{L}]*(?:Bhāvānuvāda )?Dig[-–]dar[sś]in[iī](?:[-–][tṭ][iī]k[aā])?(?!\p{L})(?:\*:|:\*(?= )|:|\*(?= ))?\s*/iu;
const clean = (t) => t.replace(/jṣ/g, "jñ").replace(/\*(\s*)\*/g, "$1").replace(/(\p{L})–(?=\*?\p{L})/gu, "$1-").replace(/ +([,.;:!?”)])/g, "$1").replace(/([¡¿“(]) +/g, "$1").replace(/ {2,}/g, " ").trim();
/** a line after another: «Śrīmad-» + «Bhāgavatam», «pasa-» + «tiempos» */
const joiner = (known) => (a, b) => {
  const m = /(\p{L}+)-(\*?)$/u.exec(a), n = /^(\*?)(\p{L}+)/u.exec(b);
  if (!m || !n) return /[-–]$/.test(a) && m === null ? a + b : `${a} ${b}`;
  const sep = a.endsWith("*") && b.startsWith("*") ? a.slice(0, -1) + b.slice(1) : a + b;
  return known.has((m[1] + n[2]).toLowerCase()) && /^\p{Ll}/u.test(n[2]) ? sep.replace(new RegExp(`${m[1]}-`), m[1]) : sep;
};

// [first page, its title]; the chapters, with their number
const PARTS = {
  1: [[2, "Śrī Bṛhad-bhāgavatāmṛta. Primer canto"], [13, "Esquema y contenido"], [16, "Introducción"], [23, "1. Bhauma – El plano terrenal", 1], [63, "2. Divya – El plano celestial", 2], [101, "3. Prapañcātīta – Más allá del plano material", 3], [140, "4. Bhakta – El devoto", 4], [197, "5. Priya – Los devotos queridos", 5], [267, "6. Priyatama – Los devotos más queridos", 6], [311, "7. Pūrṇa – El pináculo de los devotos excelentes", 7], [377, "Glosario"]],
  2: [[2, "Śrī Bṛhad-bhāgavatāmṛta. Segundo canto, primera parte"], [6, "Contenido"], [10, "Prefacio a la primera edición en hindi"], [14, "Prefacio del editor"], [16, "Śrī Goloka-māhātmya. Las glorias de Śrī Goloka"], [23, "1. Vairāgya – Renunciación", 1], [145, "2. Jñāna – Conocimiento", 2], [295, "3. Bhajana – Servicio amoroso", 3], [399, "4. Vaikuṇṭha – La morada espiritual", 4], [581, "Glosario"]],
};
const MOST = 18000;
// a verse whose number was not printed
const UNSAID = { 1: [], 2: [[571, "*kadāpi ubhrair", "VERSO 260"]] };

export function read(canto, pdf) {
  const doc = mupdf.Document.openDocument(fs.readFileSync(pdf), "application/pdf"), N = doc.countPages(), old = canto === 2, art = old ? drawn(doc, 290, 580) : { lines: [] }, known = new Map(), pages = [];
  for (let p = 1; p <= N; p++) {
    const all = [...letters(doc.loadPage(p - 1), old).filter((c) => !/[\uF000-\uF0FF]/.test(c.c)), ...shapesOf(art.lines.filter((l) => l.p === p))].filter((c) => c.y > 62 && c.y < 792);
    // (the words explained at the end of the second one are in two columns)
    const R = old && p >= 581 ? [...rows(all.filter((c) => c.x < 300)), ...rows(all.filter((c) => c.x >= 300)).map((r) => ({ ...r, x: r.x - 230, e: r.e - 230 }))] : rows(all);
    for (const r of R) for (const w of r.t.toLowerCase().match(/\p{L}+/gu) ?? []) known.set(w, (known.get(w) ?? 0) + 1);
    pages.push(R.map((r) => ({ ...r, p })));
  }
  const n = (w) => known.get(w.toLowerCase()) ?? 0;
  for (const R of pages) for (const r of R) r.t = r.t.replace(/\p{L}*ṣ\p{L}*/gu, (w) => { const ñ = w.replace(/ṣ/g, "ñ"); return n(ñ) > n(w) ? ñ : w; });
  for (const [p, text, label] of UNSAID[canto]) { const R = pages[p - 1], i = R.findIndex((r) => r.t.startsWith(text)); if (i < 0) throw new Error(`p. ${p}: no está ${text}`); R.splice(i, 0, { ...R[i], t: label, it: false, y: R[i].y - 18 }); }
  const join = joiner(known), parts = PARTS[canto].map(([from, title, ch], i, all) => ({ title, ch, lines: pages.slice(from - 1, (all[i + 1]?.[0] ?? N + 1) - 1) }));
  const width = canto === 1 ? 468 : 411;
  let left = 0;
  const verses = [], out = [];
  for (const { title, ch, lines } of parts) {
    const B = []; // { k: "verse" | "says" | "text" | "quote" | "title" | "sanskrit", t, no }
    let mode = "text", fresh = true, last = null, bold = false;
    const add = (k, t, more = {}) => { B.push({ k, t, ...more }); fresh = false; }, more = (k, l) => { const b = B.at(-1); if (!fresh && b?.k === k) b.t = join(b.t, l.t); else add(k, l.t, { p: l.p }); };
    for (const R of lines) {
      const wide = R.filter((r) => r.e - r.x > width * 0.93).map((r) => r.x);
      if (wide.length) left = Math.min(...wide.map((x) => Math.round(x))) < left - 30 || !left ? median(wide) : median([...wide, left]);
      const L = wide.length ? Math.min(...wide.filter((x) => wide.filter((y) => Math.abs(x - y) < 2).length > 1).concat(wide.length < 4 ? [median(wide)] : [])) : left, mid = L + width / 2;
      R.forEach((l, i) => {
        if (!B.length && clean(l.t).replace(/\*/g, "") === title || ch && (l.size >= 30 || /Corsiva/.test(l.font) && l.size > 15)) return;
        const m = LABEL.exec(l.t.replace(/\*/g, "")), in_ = l.x - L, centred = in_ > 30 && Math.abs((l.x + l.e) / 2 - mid) < 16, next = R[i + 1], prev = i ? R[i - 1] : last;
        if (ch && m) { add("verse", "", { no: [+m[1], +(m[2] ?? m[1])], p: l.p }); verses.push([ch, +m[1], +(m[2] ?? m[1]), l.p]); mode = "verse"; return; }
        if (mode === "verse") {
          if (!B.at(-1).t ? !NOTES.test(l.t) && (l.it || centred) : !/^\W*Dig/i.test(l.t) && (l.it || centred && !l.bold && l.e - l.x < width * 0.85)) { B.at(-1).t += (B.at(-1).t && "\n") + l.t.replace(/\*/g, ""); return; }
          mode = NOTES.test(l.t) ? "text" : "says"; fresh = true; bold = l.bold;
        }
        if (mode === "says" && (NOTES.test(l.t) || bold && !l.bold && l.t.length > 3 || centred && !l.bold && /^De esta manera termina|^As[ií] termina/.test(l.t))) { mode = "text"; fresh = true; }
        const gap = prev && prev.p === l.p ? l.y - prev.y : 0, short = prev && prev.e < L + width - 30;
        if (mode === "says") { if (in_ > 8 && in_ < 30 && B.at(-1).k === "says") fresh = true; if (l.t.length > 1) more("says", l); last = l; return; }
        const quote = in_ > 28 && in_ < 62 && !l.it && (B.at(-1)?.k === "quote" && !fresh && Math.abs(B.at(-1).x - l.x) < 2.5 || next && Math.abs(next.x - l.x) < 2.5 && l.e - l.x > width * 0.6);
        if (quote) { if (B.at(-1)?.k === "quote" && !fresh) B.at(-1).t = join(B.at(-1).t, l.t); else { fresh = true; add("quote", l.t, { x: l.x, p: l.p }); } }
        else if (centred && l.it) { if (B.at(-1)?.k === "sanskrit" && gap < 26) B.at(-1).t += "\n" + l.t.replace(/\*/g, ""); else { fresh = true; add("sanskrit", l.t.replace(/\*/g, ""), { p: l.p }); } fresh = true; }
        else if (centred || l.size > 13 && l.e - l.x < width * 0.9 && in_ > 30) { add("title", l.t, { p: l.p }); fresh = true; }
        else {
          const b = B.at(-1), ended = /[.!?:”»)\]*]$/.test(b?.t ?? "");
          if (NOTES.test(l.t) || b?.k !== "text" || in_ > 8 || gap > 26 && short || short && ended && gap > 20 || !ch && (short && ended || /^Versos \d|…\s*\d+\s*$/.test(b.t) || /^(?:Versos \d|.*…\s*\d+\s*$)/.test(l.t))) fresh = true;
          more("text", l);
        }
        last = l;
      });
    }
    out.push({ title, ch, B });
  }
  return { parts: out, verses };
}

const escaped = (t) => clean(t).replace(/^(\d+)\. /, "$1\\. ");
/** the sections of the book, each one with no more than MOST letters, that begin with a verse */
export function sections(parts) {
  const S = [];
  for (const { title, ch, B } of parts) {
    const P = [];
    for (const b of B) {
      const t = b.k === "verse" || b.k === "sanskrit" ? b.t : escaped(b.t);
      if (b.k === "verse") P.push({ no: b.no, t: `::: verse ${ch}.${b.no[0]}${b.no[1] > b.no[0] ? "–" + b.no[1] : ""}\n${b.t}\n:::` });
      else if (!t) continue;
      else if (b.k === "says") P.push({ t: t.startsWith("*") || t.endsWith("*") ? `**${t.replace(/^\*|\*$/g, "")}**` : `**${t}**` });
      else if (b.k === "sanskrit") P.push({ t: `::: verse\n${b.t}\n:::` });
      else if (b.k === "quote") P.push({ t: "> " + t });
      else if (b.k === "title") P.push({ t: `**${t.replace(/\*/g, "")}**` });
      else P.push({ t: t.replace(NOTES, (m) => (/^El/.test(m) ? m : "**Dig-darśinī-ṭīkā:** ")) });
    }
    let cur = null;
    const begin = () => S.push((cur = { title, ch, P: [], n: 0 }));
    begin();
    P.forEach((p, i) => {
      if (cur.n > MOST * 0.8 && p.no) { let w = p.t.length; for (let j = i + 1; j < P.length && !P[j].no; j++) w += P[j].t.length; if (cur.n + w > MOST) begin(); } else if (cur.n > MOST * 1.3 && !p.t.startsWith(">")) begin();
      cur.P.push(p); cur.n += p.t.length + 2;
    });
  }
  return S.filter((s) => s.P.length).map((s, i, all) => {
    const nos = s.P.filter((p) => p.no), same = all.filter((x) => x.title === s.title), k = same.indexOf(s);
    const heading = same.length > 1 ? `${s.title} (${nos.length ? `${s.ch}.${nos[0].no[0]}–${nos.at(-1).no[1]}` : k + 1})` : s.title;
    return { heading, text: `## ${heading}\n\n${s.P.map((p) => p.t).join("\n\n")}` };
  });
}

if (process.argv[1]?.endsWith("bb-espanol.mjs")) {
  const [canto, pdf, out] = process.argv.slice(2), { parts, verses } = read(+canto, pdf), S = sections(parts);
  fs.writeFileSync(out, JSON.stringify({ sections: S }));
  console.log(S.length, "secciones,", S.reduce((n, s) => n + s.text.length, 0), "letras,", verses.length, "versos o grupos");
  // the verses that are not there, or come twice; those with no translation
  let was = [0, 0];
  for (const [ch, a, b, p] of verses) { if (ch !== was[0]) { if (a !== 1) console.log(`${ch}: empieza en el ${a}`); } else if (a !== was[1] + 1) console.log(`p. ${p}: ${ch}.${was[1]} → ${ch}.${a}`); was = [ch, b]; }
  for (const { ch, B } of parts) B.forEach((b, i) => { if (b.k === "verse" && (B[i + 1]?.k !== "says" || !b.t)) console.log(`p. ${b.p}: ${ch}.${b.no} sin ${b.t ? "traducción" : "texto"}`); });
}
