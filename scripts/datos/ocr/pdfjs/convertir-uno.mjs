// node convertir-uno.mjs <docId> <pdf> <out.json> [--db=biodata.db] [--columnas]   (21-12-2026)
// One book of the app read again from its PDF «with its shape» (estructura.mjs + capitulos.mjs), checked against
// the text the app has now (READ ONLY):
//  - the spelling already fixed in the app wins: a word of the new text that the app writes otherwise (same letters
//    without diacritics: «viSvambhara» → «viśvambhara», «Gitâ» → «Gitā», Harvard-Kyoto…) takes the app's form;
//  - coverage: share of the new words the app's text has too; letters: new / old. A low coverage or very different
//    length (broken font, a scan, another edition) → not ok: the book is left as it is.
// Writes out.json: { docId, ok, reason, coverage, ratio, fixed, pages, sections }.
import fs from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { estructura } from "./estructura.mjs";
import { chapters } from "./capitulos.mjs";

const args = process.argv.slice(2);
const [docId, pdf, out] = args.filter((a) => !a.startsWith("--"));
const dbPath = (args.find((a) => a.startsWith("--db=")) || "").slice(5) || process.env.APPDATA + "/com.whispers.biodata/biodata.db";
const db = new DatabaseSync(dbPath, { readOnly: true });
const doc = db.prepare("select id, title from docs where id = ?").get(+docId);
const old = db.prepare("select text from sections where doc_id = ? order by ordinal").all(+docId).map((r) => r.text).join("\n\n");
db.close();

const fold = (w) => w.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const WORD = /[\p{L}\p{M}]+/gu;
const lettersOf = (s) => (s.match(/\p{L}/gu) || []).length;

const forms = new Map(); // fold → Map(lowercase form → count)
const oldSet = new Set();
for (const w of old.match(WORD) || []) {
  const lw = w.toLowerCase();
  oldSet.add(lw);
  const k = fold(w);
  if (!forms.has(k)) forms.set(k, new Map());
  forms.get(k).set(lw, (forms.get(k).get(lw) || 0) + 1);
}
const best = new Map();
for (const [k, m] of forms) best.set(k, [...m].sort((a, b) => b[1] - a[1])[0][0]);
const withCase = (model, w) => (model === model.toUpperCase() && model.length > 1 ? w.toUpperCase() : model[0] === model[0].toUpperCase() ? w[0].toUpperCase() + w.slice(1) : w);

let result;
try {
  const r = await estructura(pdf, { inColumns: args.includes("--columnas") });
  let fixed = 0, total = 0, known = 0;
  const text = r.text.replace(WORD, (w) => {
    let lw = w.toLowerCase();
    if (!oldSet.has(lw)) {
      const b = best.get(fold(w));
      if (b && b !== lw) { fixed++; w = withCase(w, b); lw = b; }
    }
    total++; if (oldSet.has(lw)) known++;
    return w;
  });
  const coverage = total ? known / total : 0;
  const ratio = lettersOf(text.replace(/^## .*$|^::: verse.*$|^:::$|<\/?small>/gm, "")) / Math.max(1, lettersOf(old));
  const sections = chapters(text, doc.title);
  // letters drawn with a trick the app fixed later (Harvard-Kyoto «kRSNa», «viSvambhara»): capitals inside words
  const odd = (text.match(/(?<![\p{L}])[a-zāīūṛṣṇśṭḍṁḥ]+[A-Z][\p{L}]*/gu) || []).filter((w) => !/^(i[A-Z]|e[A-Z]|mc[A-Z]|de[A-Z])/.test(w)).length;
  let reason = "";
  if (total < 200) reason = "casi sin texto (¿escaneado?)";
  else if (odd > 15 && odd / total > 0.0005) reason = `letras con arreglos especiales (${odd} palabras como «viSvambhara»)`;
  else if (coverage < 0.85) reason = `se parece poco al texto de la app (${(coverage * 100).toFixed(0)} % de palabras)`;
  else if (ratio < 0.75 || ratio > 1.4) reason = `longitud muy distinta (${(ratio * 100).toFixed(0)} % del texto de la app)`;
  result = { docId: +docId, ok: !reason, reason, coverage: +coverage.toFixed(3), ratio: +ratio.toFixed(3), fixed, pages: r.pages, sections };
} catch (e) {
  result = { docId: +docId, ok: false, reason: "error: " + String(e.message || e).slice(0, 200) };
}
fs.writeFileSync(out, JSON.stringify(result));
console.log(`${docId} ${result.ok ? "ok" : "NO"} ${result.reason || ""} cov=${result.coverage} ratio=${result.ratio} fixed=${result.fixed} secs=${result.sections?.length}`);
