// node s-sha.mjs <biodata.db> [--ids=6429,6492,…] [--aplicar=<puerto>]   (09-12-2026)
// Textos donde la «ś» quedó como «S» mayúscula DENTRO de la palabra (viSvambhara, aSrama, darSana, miSra, KeSava…):
// Four Sampradayas (#6429) y los 7 tomos del Caitanya-bhāgavata de Vṛndāvana dāsa (#6492–#6498).
// Solo se toca la S que va detrás de una letra minúscula; la S del principio de palabra no (Sadasiva, Sri…),
// salvo las palabras de EXACTO. «kS» → kṣ (LakSmi, RangakSetra). Tras «ṁ»: aṁśa (ś), pero haṁsa, mīmāṁsā, saṁsāra (s).
// Sin --aplicar solo enseña los cambios. Con --aplicar reemplaza cada documento entero con put_book (app con CDP).
import { DatabaseSync } from "node:sqlite";

const args = process.argv.slice(2);
const dbPath = args.find((a) => a.endsWith(".db"));
const val = (k) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3);
const ids = (val("ids") || "6429,6492,6493,6494,6495,6496,6497,6498").split(",").map(Number);
const port = val("aplicar");

// palabras que se dejan como están (inglés, tamil, basura de OCR) o que llevan otra letra
const EXACTO = {
  necesSarily: "necessarily", MimaṁSa: "Mimaṁsa", saṁSarin: "saṁsarin", HaṁSavatara: "Haṁsavatara",
  pradhvaṁSabhava: "pradhvaṁsabhava", MahaSarikarsana: "Mahasarikarsana", NaimiSarasya: "Naimiṣarasya",
  SvetaSvatara: "Śvetaśvatara", SiSu: "Śiśu", SaptaSatl: "Saptaśatl",
  TirumaliSai: null, TirumaiSai: null, TivaSiriyam: null, SeeSrimad: null, MurSri: null, BrahmS: null, jjS: null,
  vibudharnS: null, SaSudl: null, bhaviSreyaskah: null, tiSu: null,
};
const L = "a-zāīūṛṝḷṁṃḥṭḍṇṅñśṣ";
const W = new RegExp(`(?<![A-Za-z${L}ĀĪŪṚṢŚṬḌṆ])[A-Za-zĀĪŪṢŚṬḌṆ]?[${L}]*[${L}]S[${L}S]*(?![A-Za-z${L}])`, "g");
export function fixWord(w) {
  if (w in EXACTO) return EXACTO[w] ?? w;
  const head = w[0], rest = w.slice(1);
  return head + rest.replace(/kS/g, "kṣ").replace(/(?<=[a-zāīūṛṝḷṁṃḥṭḍṇṅñśṣ])S/g, "ś");
}
export const fixText = (t) => t.replace(W, fixWord);

const db = new DatabaseSync(dbPath, { readOnly: true });
const plan = [];
for (const id of ids) {
  const d = db.prepare("SELECT id, collection, dir, title, date, source FROM docs WHERE id = ? AND deleted IS NULL").get(id);
  if (!d) { console.log(`#${id}: no existe`); continue; }
  const secs = db.prepare("SELECT heading, text FROM sections WHERE doc_id = ? ORDER BY ordinal").all(id);
  let words = 0;
  const sections = secs.map((s) => {
    const text = s.text.replace(W, (w) => { const c = fixWord(w); if (c !== w) words++; return c; });
    return { heading: s.heading, text };
  });
  const changed = secs.filter((s, i) => s.text !== sections[i].text).length;
  console.log(`#${id} ${d.title.slice(0, 60)}: ${words} palabras en ${changed}/${secs.length} secciones`);
  plan.push({ d, sections, changed });
}
const ej = ["viSvambhara", "KulaSekhara", "LakSmi", "necesSarily", "aṁSa", "MimaṁSa", "SvetaSvatara", "TirumaliSai", "smrtibhiS", "varnaSrama"];
console.log("\nejemplos: " + ej.map((w) => `${w}→${fixWord(w)}`).join("  "));
if (!port) process.exit(0);

const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const page = list.find((p) => p.type === "page" && /tauri.localhost|localhost:1421/.test(p.url));
if (!page) { console.error("No hay app con CDP en el puerto " + port); process.exit(1); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let n = 0;
const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
const inv = (cmd, a) =>
  new Promise((resolve) => {
    const id = ++n;
    pending.set(id, (d) => resolve(d.result?.result?.value));
    ws.send(JSON.stringify({ id, method: "Runtime.evaluate", params: { awaitPromise: true, returnByValue: true, expression: `(async()=>{try{return await window.__TAURI_INTERNALS__.invoke(${JSON.stringify(cmd)},${JSON.stringify(a)})}catch(e){return {__err:String(e)}}})()` } }));
  });
console.log("");
for (const p of plan) {
  if (!p.changed) continue;
  const src = p.d.source || `ssha:${p.d.id}`;
  const id = await inv("put_book", { collection: p.d.collection, dir: p.d.dir, title: p.d.title, date: p.d.date, source: src, sections: p.sections, cover: null });
  console.log(typeof id === "number" ? `✓ #${id} ${p.d.title.slice(0, 50)}` : `✗ ${p.d.title}: ${JSON.stringify(id)}`);
}
ws.close();
