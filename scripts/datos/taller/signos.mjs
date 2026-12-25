// A book that was printed without signs («Vrndavana»): the text read from its PDF gets the signs that the text of the app already has,
// word by word, and never another letter. Before libro.mjs, for the books whose text in the app is richer in signs than the new one.
//   node signos.mjs <folder with <record>.json> <id,id> [--guardar]
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { corrector } from "./letras.mjs";

const [folder, ids] = process.argv.slice(2), save = process.argv.includes("--guardar"), { has } = corrector();
const db = new DatabaseSync(process.env.BIO_DB || path.join(process.env.APPDATA, "com.whispers.biodata", "biodata.db"), { readOnly: true, timeout: 30000 }), sections = db.prepare("SELECT text FROM sections WHERE doc_id=? ORDER BY ordinal");
const WORD = /[\p{L}\p{M}]+/gu, SIGN = /[āīūṛṝḷṅñṭḍṇśṣṁḥ]/i, bare = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
for (const id of ids.split(",").map(Number)) {
  const file = path.join(folder, `${id}.json`), r = JSON.parse(fs.readFileSync(file, "utf8")), forms = new Map();
  for (const w of sections.all(id).map((s) => s.text.normalize("NFC")).join("\n").match(WORD) ?? []) { const m = forms.get(bare(w)) ?? forms.set(bare(w), new Map()).get(bare(w)), l = w.toLowerCase(); m.set(l, (m.get(l) ?? 0) + 1); }
  let n = 0, good = 0, all = 0;
  const put = (t) => t?.normalize("NFC").replace(WORD, (w) => {
    const m = !SIGN.test(w) && w.length > 1 && forms.get(w.toLowerCase());
    if (!m) return w;
    const [best, k] = [...m].sort((a, b) => b[1] - a[1])[0];
    if (!SIGN.test(best) || best.length !== w.length || k < [...m.values()].reduce((a, b) => a + b, 0) * 0.6) return w;
    n++;
    return [...best].map((c, i) => (w[i] !== w[i].toLowerCase() ? c.toUpperCase() : c)).join("");
  });
  for (const s of r.sections) { s.heading = put(s.heading) ?? s.heading; s.text = put(s.text); for (const w of s.text.match(WORD) ?? []) if (w.length > 2) (all++, has(w) && good++); }
  console.log(id, `${n} palabras con sus signos · ${((100 * good) / all).toFixed(1)} % conocidas`);
  if (save) fs.writeFileSync(file, JSON.stringify({ ...r, quality: good / all }));
}
db.close();
