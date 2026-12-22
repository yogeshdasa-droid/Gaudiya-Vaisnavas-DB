// node fichas-buscar.mjs <id,id,…> [máx]   (20-12-2026) SOLO LECTURA de la BD real.
// Trozos de la biblioteca sobre las fichas nuevas de Calibre («Por completar»), para escribir su biografía: donde el
// nombre (o un «otro nombre» de la ficha) va a menos de 300 letras de una palabra de biografía («about the author»,
// «born», «initiated», «sannyāsa», «disciple of»…). Primero sus propios libros (Libros/<nombre>), luego el resto.
import { DatabaseSync } from "node:sqlite";

const args = process.argv.slice(2);
const ids = args[0].split(",").map(Number), max = Number(args[1]) || 6;
const db = new DatabaseSync(process.env.APPDATA + "/com.whispers.biodata/biodata.db", { readOnly: true });
const fold = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const BIO = "about the author|was born|appeared in (?:this world|the year|19|18)|took birth|initiated|received (?:harinama|diksa|initiation)|sannyas|disciple of|his guru|her guru|passed away|left (?:this world|his body)|entered (?:nitya|samadhi)|founder|founded|childhood|graduated|university|degree|ph\\.? ?d";
const all = db.prepare("SELECT s.doc_id, d.title, d.dir, s.text FROM sections s JOIN docs d ON d.id = s.doc_id WHERE d.deleted IS NULL").all();
for (const id of ids) {
  const p = db.prepare("SELECT id, name, aka FROM persons WHERE id = ?").get(id);
  const names = [p.name, ...String(p.aka || "").split(/[,;]/)]
    .map((s) => fold(s).replace(/\b(sri|srila|b\. ?v\.|hh|swami|svami|maharaja?|goswami|gosvami|prabhu|lectures)\b/g, " ").replace(/[^a-z ]+/g, " ").replace(/\s+/g, " ").trim())
    .filter((s) => s.length >= 5);
  const N = [...new Set(names)].map((n) => n.split(" ").join("[^a-z]{1,3}")).join("|");
  const near = new RegExp(`(?:${N})[\\s\\S]{0,300}?(?:${BIO})|(?:${BIO})[\\s\\S]{0,300}?(?:${N})`, "gi");
  console.log(`\n================ #${p.id} ${p.name} | ${p.aka}`);
  const own = [], rest = [];
  for (const r of all) {
    const t = fold(r.text);
    near.lastIndex = 0;
    const m = near.exec(t);
    if (!m) continue;
    const a = Math.max(0, m.index - 150), b = Math.min(r.text.length, m.index + m[0].length + 350);
    (r.dir === "Libros/" + p.name ? own : rest).push(`[${r.dir === "Libros/" + p.name ? "propio" : "otro"} #${r.doc_id} ${r.title.slice(0, 40)}] …${r.text.slice(a, b).replace(/\s+/g, " ")}…`);
  }
  const seen = new Set();
  for (const o of [...own.slice(0, max), ...rest.slice(0, max)]) { const k = o.slice(o.indexOf("…"), o.indexOf("…") + 100); if (!seen.has(k)) { seen.add(k); console.log(o); } }
}
