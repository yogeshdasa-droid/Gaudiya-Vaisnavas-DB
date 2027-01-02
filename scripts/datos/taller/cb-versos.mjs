// The Caitanya-bhāgavata in Spanish (#6738), that is in prose and has no numbers, with the number of each verse before what says it: «<small>12</small> …»,
// «<small>12–13</small> …». They come from the English edition of the library, with which it is compared sentence by sentence (empareja.mjs); those that
// are doubtful are «≈12», and the base of verses leaves them out (verse_works.rs).   (2-1-2027)
//   node cb-versos.mjs <library.db> <the PDF> <out.json>      → { sections } for ../ocr/pdfjs/cargar-uno.mjs     (some 10 minutes: what it learns is kept in <out.json>.parejas)
import fs from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { read } from "./cb-espanol.mjs";
import { align } from "./empareja.mjs";

const ENGLISH = [4333, 4334, 6493, 6494, 6495, 6496, 6497, 6498], BOOK = 6738, MOST = 17000, SURE = 0.4;
const EN = /\b(?:the|of|and|is|was|were|with|his|that|when|from|as|by|they|had|who|this|then|my|your|you|in|to|for|are|i|he|she|it|all|me|be|have|not|no|on|lord|glories)\b/gi;
const english = (s) => { const w = s.trim().split(/\s+/).length, n = (s.match(EN) ?? []).length; return (n >= 2 && n * 7 >= w) || (n >= 1 && /^[^\p{L}]*\p{Lu}/u.test(s) && w >= 4); };
const sentences = (p) => p.replace(/([.!?…]["”’)»*]*)\s+(?=["“‘¡¿(«*]*\p{Lu})/gu, "$1\u0001").split("\u0001").filter((x) => x.trim());

// capital letters that the book has in another face, and were read small
const PRAYERS = [[/\byo (?=ofrezco|me postro)/g, "Yo "], [/rhadhika/g, "Radhika"], [/Srimati radhika/g, "Srimati Radhika"], [/de radha y/g, "de Radha y"], [/los vaisnavas/g, "los Vaisnavas"], [/rupa gosvami/g, "Rupa Gosvami"], [/Sri gopijana/g, "Sri Gopijana"]];

/** the verses of the English books, by their own numbers: «Ādi|5|12» → { part, ch, a, b, text } */
function verses(db) {
  const got = new Map();
  for (const d of ENGLISH) {
    const all = db.prepare("select text from sections where doc_id=? order by ordinal").all(d).map((r) => r.text).join("\n\n");
    const L = [...all.matchAll(/^(?:#{1,4} )?CB[ \t]+([^\n\d]{0,20}?)(\d{1,3})\.(\d{1,3})(?:[ \t]*[-–, ][ \t]*(\d{1,3}))?[ \t]*$/gm)];
    L.forEach((m, k) => {
      const part = /^.?d.*di/i.test(m[1].trim()) || /^[AĀ]di/i.test(m[1].trim()) ? "Ādi" : /madhya/i.test(m[1]) ? "Madhya" : /antya/i.test(m[1]) ? "Antya" : "";
      if (!part) return;
      let t = all.slice(m.index + m[0].length, L[k + 1]?.index ?? all.length);
      const h = t.search(/^#{1,2} /m);
      if (h > 0) t = t.slice(0, h);
      const ps = t.replace(/^\s*TEXTS?[^\n]*\n?/m, "").split(/\n+/).map((x) => x.trim()).filter((x) => x && !/^(?:TRANSLATION|COMMENTARY|PURPORT)[:.]?$/.test(x)), i = ps.findIndex((p, j) => j > 0 && english(p));
      if (i < 1) return;
      const key = `${part}|${+m[2]}|${+m[3]}`;
      if (!got.has(key)) got.set(key, { part, ch: +m[2], a: +m[3], b: m[4] ? +m[4] : +m[3], text: ps[i].replace(/\*/g, "") });
    });
  }
  return [...got.values()];
}

/** «12», «12–13», «≈12»; «·» where something begins that no verse says */
const mark = (v, x) => { const a = v[x.i]?.a, b = x.n ? v[x.i + x.n - 1].b : 0; return !x.n ? "·" : (x.s < SURE ? "≈" : "") + (b > a ? `${a}–${b}` : a); };

if (process.argv[1]?.endsWith("cb-versos.mjs")) {
  const [file, pdf, out] = process.argv.slice(2), db = new DatabaseSync(file, { readOnly: true }), { chapters, front } = read(pdf), all = verses(db);
  const data = chapters.map((c) => { const v = all.filter((r) => r.part === c.part && r.ch === c.ch).sort((x, y) => x.a - y.a), s = c.paragraphs.flatMap((p, k) => sentences(p).map((t) => [t, k])); return { c, v, en: v.map((r) => r.text), es: s.map((x) => x[0]), para: s.map((x) => x[1]) }; });
  const kept = out + ".parejas", beads = fs.existsSync(kept) ? JSON.parse(fs.readFileSync(kept)) : align(data, 4, (r, o) => console.log(`vuelta ${r}: ${o.flat().filter((x) => x.n && x.m && x.s >= SURE).length} parejas seguras`));
  fs.writeFileSync(kept, JSON.stringify(beads));
  const S = [], old = (k) => db.prepare("select text from sections where doc_id=? and heading=?").get(BOOK, k)?.text;
  S.push({ heading: "Sri Chaitanya Bhagavata", text: `## Sri Chaitanya Bhagavata\n\nSri Vrindavan das Thakur\n\nEditado y traducido de la edición inglesa de Sarvabhāva dāsa\n\nCoordinación: Anjali Dasi. Ilustraciones: Sat Prema Das (portada); colección privada (interiores). Dirección de arte: Krsna-Prema Dasa. Copyright © 2013 Fondo Editorial Gaudiya Vaisnava, Granada, España.\n\n*Los números pequeños son los de los versos. El libro no los trae: se han puesto en la app comparando la traducción, frase por frase, con la edición en inglés, para poder ir de un verso a lo que dice en español. Los que llevan ≈ son dudosos.*` });
  for (const f of front.filter((f) => /introducci|agradecimientos/.test(f.title))) S.push({ heading: f.title[0].toUpperCase() + f.title.slice(1), text: `## ${f.title[0].toUpperCase() + f.title.slice(1)}\n\n${f.paragraphs.join("\n\n")}` });
  const prayers = old("mangalacharana") ?? old("Mangalacharana");
  if (!prayers) throw new Error("no está el mangalacharana");
  S.push({ heading: "Mangalacharana", text: PRAYERS.reduce((t, [a, b]) => t.replace(a, b), prayers.replace(/^## .*/, "## Mangalacharana").replace(/(?:\s*## adi-kanda)+\s*$/, "")) });
  let sure = 0, unsure = 0;
  data.forEach(({ c, v, es, para }, k) => {
    // each paragraph, with its marks
    const P = c.paragraphs.map(() => ({ t: "", no: null }));
    for (const x of beads[k]) for (let j = 0; j < x.m; j++) {
      const p = P[para[x.j + j]], m = j ? "" : `<small>${mark(v, x)}</small> `;
      if (!j && x.n) { if (x.s < SURE) unsure++; else sure++; p.no ??= v[x.i].a; }
      p.t += (p.t ? " " : "") + m + es[x.j + j].trim();
    }
    if (P.map((p) => p.t.replace(/<small>[^<]*<\/small> /g, "")).join("").replace(/\s/g, "") !== c.paragraphs.join("").replace(/\s/g, "")) throw new Error(`${c.part} ${c.ch}: falta texto`);
    let cur = null;
    const parts = [];
    for (const p of P) { if (!cur || (cur.n + p.t.length > MOST && p.no)) parts.push((cur = { P: [], n: 0 })); cur.P.push(p); cur.n += p.t.length + 2; }
    parts.forEach((q, i) => {
      const from = i ? q.P[0].no : 1, to = i + 1 < parts.length ? parts[i + 1].P[0].no - 1 : v.at(-1).b, heading = `${c.part} ${c.ch}. ${c.title}${parts.length > 1 ? ` (${from}–${Math.max(from, to)})` : ""}`;
      S.push({ heading, text: `## ${heading}\n\n${q.P.map((p) => p.t).join("\n\n")}` });
    });
  });
  fs.writeFileSync(out, JSON.stringify({ sections: S }));
  console.log(S.length, "secciones,", S.reduce((n, s) => n + s.text.length, 0), "letras;", sure, "marcas seguras,", unsure, "dudosas; versos con traducción:", beads.reduce((n, B, k) => n + B.filter((x) => x.n && x.m && x.s >= SURE).reduce((a, x) => a + data[k].v.slice(x.i, x.i + x.n).reduce((q, r) => q + r.b - r.a + 1, 0), 0), 0));
}
