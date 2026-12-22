// node fichas-repetidas.mjs   (20-12-2026) SOLO LECTURA. ¿Las 17 fichas nuevas de Calibre ya existían con otro nombre?
// Compara las palabras «fuertes» del nombre y otros nombres (sin títulos: Śrīla, Mahārāja, Svāmī…) con todas las fichas.
import { DatabaseSync } from "node:sqlite";
const db = new DatabaseSync(process.env.APPDATA + "/com.whispers.biodata/biodata.db", { readOnly: true });
const fold = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const TIT = /\b(sri|srila|srimad|b|v|hh|his|divine|grace|om|vishnupada|visnupada|swami|svami|maharaja?|maharaj|goswami|gosvami|thakura?|prabhu|lectures|bhaktivedanta|bhakti|tridandi|bhiksu|dr|das|dasa|dasi|devi)\b/g;
const key = (s) => [...new Set(fold(s).replace(/[^a-z ]+/g, " ").replace(TIT, " ").split(/\s+/).filter((w) => w.length >= 3))];
const all = db.prepare("SELECT id, name, aka, (SELECT count(*) FROM docs d WHERE d.person_id = persons.id AND d.deleted IS NULL) AS n FROM persons").all();
const nuevas = db.prepare("SELECT id, name, aka FROM persons WHERE notes LIKE ?").all("%Calibre (23-11-2026). Por completar%");
for (const p of nuevas) {
  const k = new Set([p.name, ...String(p.aka || "").split(/[,;]/)].flatMap(key));
  const hits = all.filter((q) => q.id !== p.id).map((q) => {
    const kq = new Set([q.name, ...String(q.aka || "").split(/[,;]/)].flatMap(key));
    const inter = [...k].filter((w) => kq.has(w)).length;
    return { q, s: inter / Math.max(1, Math.min(k.size, kq.size)) };
  }).filter((x) => x.s >= 0.99).slice(0, 6);
  console.log(`#${p.id} ${p.name} [${[...k].join(" ")}]` + (hits.length ? "\n" + hits.map(({ q }) => `     ≈ #${q.id} ${q.name} (${q.aka || ""}) — ${q.n} textos`).join("\n") : "  —"));
}
