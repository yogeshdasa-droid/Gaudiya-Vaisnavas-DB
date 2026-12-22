// Second pass for OCR text (Tesseract «Latin» or Windows OCR): puts back the diacritics the OCR loses or misreads
// (Krsna → Kṛṣṇa, kunņda → kuṇḍa, Vaişņava → Vaiṣṇava, svarūparh → svarūpaṁ, Prabhupäda → Prabhupāda).
// It learns how each word is written from the database itself: every word of every text, folded (no diacritics),
// and the commonest written form. A word is changed only if that form has diacritics, is clearly the usual one
// (≥ 80 % of the forms with diacritics, and those ≥ 30 % of all the times), so English words («same», «as», «man») are never touched.
//   node corregir-ocr.mjs --dict                 → builds diccionario-iast.json (next to this script; a few minutes)
//   node corregir-ocr.mjs in.txt out.txt         → corrected copy + how many words changed
//   node corregir-ocr.mjs --dir <in> <out>       → every .txt of a folder
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
const DICT = path.join(here, "diccionario-iast.json");
const LETTERS = "A-Za-zĀāĪīŪūṚṛṜṝḶḷṄṅÑñṬṭḌḍṆṇŚśṢṣḤḥṀṁṃṂÄäÏïÜüŅņŞşŢţḐḑÃãÕõĹĺŃńŔŕĆćÉéÍíÓóÚúÌìÒòÙùÂâÊêÎîÔôÛûıĞğİ";
const WORD = new RegExp(`[${LETTERS}]+`, "g");
// folding: no accents of any kind, dotless ı → i; lower case
const fold = (w) => w.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").toLowerCase();
const hasDia = (w) => fold(w) !== w.toLowerCase();

if (process.argv[2] === "--dict" && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(process.env.APPDATA + "/com.whispers.biodata/biodata.db", { readOnly: true });
  // only clean IAST: texts that are not OCR themselves (the Windows-OCR books have ä/ï/ü and would teach errors)
  const good = /^[\x00-\x7F\u00A0-\u00FFĀāĪīŪūṚṛṜṝḶḷṄṅÑñṬṭḌḍṆṇŚśṢṣḤḥṀṁṃ\u2000-\u206F]*$/;
  const counts = new Map(); // folded → Map(form → n)
  let n = 0;
  const st = db.prepare("select s.text from sections s join docs d on d.id = s.doc_id where d.deleted is null");
  for (const { text } of st.iterate()) {
    if (!text) continue;
    for (const m of text.matchAll(WORD)) {
      const w = m[0];
      if (w.length < 2 || !good.test(w) || /[äïüÄÏÜ]/.test(w)) continue;
      const f = fold(w);
      const low = w.toLowerCase();
      let c = counts.get(f);
      if (!c) counts.set(f, (c = new Map()));
      c.set(low, (c.get(low) || 0) + 1);
    }
    if (++n % 100000 === 0) console.log(n, "sections,", counts.size, "words");
  }
  const dict = {};
  for (const [f, c] of counts) {
    // D = times written with diacritics, P = times plain. Many texts of the database have no diacritics at all,
    // so plain «Krsna» is common too: the rule looks at the forms with diacritics (one must be ≥ 80 % of them)
    // and asks only that they are not rare (≥ 30 % of all), which leaves English words («as», «man») alone.
    let best = null, bn = 0, D = 0, P = 0;
    for (const [w, k] of c) {
      if (!hasDia(w)) { P += k; continue; }
      D += k; if (k > bn) { best = w; bn = k; }
    }
    if (best && bn >= 3 && bn / D >= 0.8 && D / (D + P) >= 0.3) dict[f] = best;
  }
  fs.writeFileSync(DICT, JSON.stringify(dict));
  console.log("words with diacritics:", Object.keys(dict).length, "→", DICT);
  process.exit(0);
}

const dict = JSON.parse(fs.readFileSync(DICT, "utf8"));
// misreadings of ṁ (anusvāra) and of letters with dots: tried only when the word as it is is not found
const variants = (f) => {
  const v = new Set();
  v.add(f.replace(/(ri+|rh|rn|rñ|rń|rm)$/, "m"));          // ṁ read as «rh», «rii», «rn»…
  v.add(f.replace(/(li|h)$/, "h"));                         // ḥ read as «lı» (folded «li»)
  v.add(f.replace(/(li|h)$/, "h").replace(/(ri+|rh|rn)(?=h$)/, "m"));
  v.add(f.replace(/(rh|rı|rn)(?=[^aeiou])/g, "m"));
  v.add(f.replace(/rin(?=s)/g, "m"));
  v.add(f.replace(/^s(?=[rv]i|r[aeiou])/, "s")); // keeps the key; ś is found through the fold already
  v.add(f.replace(/0/g, "o").replace(/1/g, "l"));
  v.delete(f);
  return [...v];
};
const shape = (orig, w) => {
  if (orig.length > 1 && orig === orig.toUpperCase()) return w.toUpperCase();
  if (orig[0] === orig[0].toUpperCase() && orig[0] !== orig[0].toLowerCase()) return w[0].toUpperCase() + w.slice(1);
  return w;
};
export function corregir(text) {
  let changed = 0;
  const out = text.replace(WORD, (w) => {
    if (w.length < 2) return w;
    const f = fold(w);
    let best = dict[f];
    if (!best) for (const v of variants(f)) if (dict[v]) { best = dict[v]; break; }
    if (!best) {
      // OCR letters that IAST never uses (ä ï ü ņ ş ţ ḑ ã ı) with no word found: at least the right letter
      if (/[äïüÄÏÜņŅşŞţŢḑḐãÃı]/.test(w)) {
        const r = w.replace(/ä/g, "ā").replace(/Ä/g, "Ā").replace(/ï/g, "ī").replace(/Ï/g, "Ī").replace(/ü/g, "ū").replace(/Ü/g, "Ū")
          .replace(/ņ/g, "ṇ").replace(/Ņ/g, "Ṇ").replace(/ş/g, "ṣ").replace(/Ş/g, "Ṣ").replace(/ţ/g, "ṭ").replace(/Ţ/g, "Ṭ")
          .replace(/ḑ/g, "ḍ").replace(/Ḑ/g, "Ḍ").replace(/ã/g, "ā").replace(/Ã/g, "Ā").replace(/ı/g, "i");
        if (r !== w) changed++;
        return r;
      }
      return w;
    }
    const r = shape(w, best);
    if (r !== w) changed++;
    return r;
  });
  return { text: out, changed };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
const args = isMain ? process.argv.slice(2) : [];   // imported by lote-tesseract.mjs: no command line
if (args[0] === "--dir") {
  const [, inDir, outDir] = args;
  fs.mkdirSync(outDir, { recursive: true });
  for (const f of fs.readdirSync(inDir).filter((f) => f.endsWith(".txt"))) {
    const r = corregir(fs.readFileSync(path.join(inDir, f), "utf8"));
    fs.writeFileSync(path.join(outDir, f), r.text);
    console.log(f, r.changed);
  }
} else if (args.length === 2) {
  const r = corregir(fs.readFileSync(args[0], "utf8"));
  fs.writeFileSync(args[1], r.text);
  console.log("changed words:", r.changed);
}
