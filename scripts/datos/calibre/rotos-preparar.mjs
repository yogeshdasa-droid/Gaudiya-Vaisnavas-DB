// node rotos-preparar.mjs <vocab.json> <salida>   (09-12-2026, Whisper: «pongamos los libros de rotos en nuestra librería;
// si están repetidos déjame elegir»). SOLO LECTURA de la BD real.
// Para cada PDF de «O:\CHECK PDFS\rotos» («Autor - Título [id de Calibre].pdf»):
//   1. texto con pdftotext (UTF-8, páginas separadas por \f)
//   2. Balaram → IAST si lo es; si no, decodifica.mjs (aprende la tipografía contra el vocabulario de la BD)
//   3. calidad: símbolos raros que quedan (por mil letras) y % de trozos con diacríticos que están en el vocabulario
//   4. libros de la app con título parecido (para que Whisper elija)
// Escribe <salida>/<id>.txt (para «cargar.mjs --ocr=<salida>») e <salida>/informe.json + informe.md.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { decode } from "../narayana/decodifica.mjs";

const [, , vocabPath, outDir] = process.argv;
const ROTOS = "O:/CHECK PDFS/rotos";
const EXE = "C:/Program Files/Git/ucrt64/bin/pdftotext.exe";
fs.mkdirSync(outDir, { recursive: true });
const vocab = JSON.parse(fs.readFileSync(vocabPath, "utf8"));

const BAL = { "ä": "ā", "Ä": "Ā", "é": "ī", "É": "Ī", "ü": "ū", "Ü": "Ū", "å": "ṛ", "Å": "Ṛ", "ì": "ṅ", "Ì": "Ṅ", "ï": "ñ", "Ï": "Ñ", "ö": "ṭ", "Ö": "Ṭ", "ò": "ḍ", "Ò": "Ḍ", "ë": "ṇ", "Ë": "Ṇ", "ç": "ś", "Ç": "Ś", "ñ": "ṣ", "Ñ": "Ṣ", "à": "ṁ", "À": "Ṁ", "ù": "ḥ", "Ù": "Ḥ", "è": "ṝ", "ÿ": "ḷ" };
const isBalaram = (s) => { const m = (s.match(/[äåëöòùÄÅËÖÒ]/g) || []).length; return m >= 5 && m * 2500 >= (s.match(/\p{L}/gu) || []).length; };
const balaram = (s) => s.replace(/[äÄéÉüÜåÅìÌïÏöÖòÒëËçÇñÑàÀùÙèÿ]/g, (c) => BAL[c]);
const LEGIT = /[áéíóúñüÁÉÍÓÚÑÜ¿¡°·«»©]|[Ā-őŔ-şŢ-ŷŹ-żḀ-ỿ]|[‐-―‘-„•…●]/u;
const quality = (text) => {
  const letters = (text.match(/\p{L}/gu) || []).length || 1;
  const bad = [...text].filter((c) => c.codePointAt(0) > 126 && !LEGIT.test(c));
  let good = 0, tot = 0;
  for (const m of text.matchAll(/[a-zA-ZāīūṛṝḷḹṅñṭḍṇśṣṁṃḥĀĪŪṚṜḶḸṄÑṬḌṆŚṢṀṂḤ]+/g)) {
    const w = m[0].toLowerCase();
    if (!/[āīūṛṝḷḹṅñṭḍṇśṣṁṃḥ]/.test(w)) continue;
    tot++; if (vocab[w]) good++;
  }
  return { letters, badPerMil: +((1000 * bad.length) / letters).toFixed(2), badTop: [...new Set(bad)].slice(0, 10).join(""), inVocab: tot ? +((100 * good) / tot).toFixed(1) : 0, diacritics: tot };
};

// ---- títulos de la app, para los repetidos
const fold = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
const STOP = new Set("the a an of and sri srila srimad by to in on with for de la el los las del y en vol volume ed edition original book part 1st 2nd 3rd 4th 5th 6th th s".split(" "));
const words = (s) => new Set(fold(s).split(" ").filter((w) => w && !STOP.has(w)));
const db = new DatabaseSync(process.env.APPDATA + "/com.whispers.biodata/biodata.db", { readOnly: true });
const docs = db.prepare("SELECT d.id, d.title, d.dir, d.source, (SELECT COALESCE(SUM(LENGTH(s.text)),0) FROM sections s WHERE s.doc_id = d.id) AS len FROM docs d WHERE d.deleted IS NULL AND (d.dir LIKE 'Libros%' OR d.dir LIKE 'Versos%')").all()
  .map((d) => ({ ...d, w: words(d.title) }));
const parecidos = (title) => {
  const w = words(title);
  if (!w.size) return [];
  return docs
    .map((d) => {
      const inter = [...w].filter((x) => d.w.has(x)).length;
      return { d, s: inter / Math.max(w.size, Math.min(d.w.size, w.size + 2)) };
    })
    .filter((x) => x.s >= 0.6)
    .sort((a, b) => b.s - a.s)
    .slice(0, 5)
    .map(({ d, s }) => ({ id: d.id, title: d.title, dir: d.dir, kb: Math.round(d.len / 1024), score: +s.toFixed(2) }));
};

const files = fs.readdirSync(ROTOS).filter((f) => /\.pdf$/i.test(f)).sort();
const informe = [];
for (const f of files) {
  const m = /^(.*?) - (.*?)(?: \[(\d+)\])?\.pdf$/i.exec(f);
  const autor = m?.[1]?.trim() ?? "", title = (m?.[2] ?? f).trim(), id = m?.[3] ?? null;
  const t0 = Date.now();
  let raw = "";
  try { raw = execFileSync(EXE, ["-enc", "UTF-8", path.join(ROTOS, f), "-"], { maxBuffer: 1 << 30 }).toString("utf8"); }
  catch (e) { informe.push({ file: f, autor, title, id, error: String(e.message).slice(0, 200) }); console.log(`✗ ${f}: pdftotext`); continue; }
  raw = raw.replace(/\r\n/g, "\n").replace(/\u00ad/g, "");
  const antes = quality(raw);
  let text, metodo, stats = null;
  if (isBalaram(raw)) { text = balaram(raw); metodo = "balaram"; }
  else { const r = decode(vocab, raw); text = r.text; stats = r.stats; metodo = "decodificado"; }
  let despues = quality(text);
  // Balaram mixed with another font: also the decoder, on top of Balaram and on the raw text; the best one stays
  if (metodo === "balaram" && despues.badPerMil > 3) {
    for (const [base, name] of [[text, "balaram+decodificado"], [raw, "decodificado"]]) {
      const r = decode(vocab, base), q = quality(r.text);
      if (q.badPerMil < despues.badPerMil && q.inVocab >= despues.inVocab - 2) { text = r.text; stats = r.stats; metodo = name; despues = q; }
    }
  }
  // a scan with OCR (ISKCON Media: Letters, CC, SB Delhi…): English without diacritics and noise «� £ ¥ § € ¢ ® ±»;
  // the noise goes (the text reads well without it)
  if (despues.badPerMil > 3 && despues.diacritics < 150 && /�/.test(despues.badTop)) {
    text = text.replace(/[�£¥§€¢±]/g, "").replace(/[ \t]{2,}/g, " ");
    despues = quality(text);
    metodo += "+limpio";
  }
  const pages = raw.split("\f").length;
  if (id) fs.writeFileSync(path.join(outDir, `${id}.txt`), text);
  const e = { file: f, autor, title, id, pages, kb: Math.round(text.length / 1024), metodo, antes, despues, unmapped: stats?.unmapped ?? [], parecidos: parecidos(title) };
  informe.push(e);
  console.log(`${id ?? "?"} ${title.slice(0, 50)} | ${pages} pp | raros ${antes.badPerMil}‰ → ${despues.badPerMil}‰ | vocab ${despues.inVocab}% | ${metodo} | parecidos ${e.parecidos.length} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  fs.writeFileSync(path.join(outDir, "informe.json"), JSON.stringify(informe, null, 1));
}
fs.writeFileSync(path.join(outDir, "informe.json"), JSON.stringify(informe, null, 1));
console.log("hecho", informe.length);
