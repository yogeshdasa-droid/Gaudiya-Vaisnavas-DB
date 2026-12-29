// known words lost and gained, book by book, between the text in the app and the new one (read only)
import fs from "node:fs"; import { DatabaseSync } from "node:sqlite"; import path from "node:path";
const [dir, ids] = process.argv.slice(2);
const db = new DatabaseSync(path.join(process.env.APPDATA, "com.whispers.biodata", "biodata.db"), { readOnly: true });
const known = new Set(Object.keys(JSON.parse(fs.readFileSync("O:/Gaudiya Vaisnavas DB/Taller de libros/vocabulario.json", "utf8"))));
const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const bag = (s) => { const m = new Map(); let n = 0, k = 0; for (const w of s.toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? []) { if (w.length < 3) continue; n++; if (!known.has(w)) continue; k++; const p = plain(w); m.set(p, (m.get(p) ?? 0) + 1); } return { m, n, k }; };
const less = (a, b) => { let t = 0; const l = []; for (const [w, c] of a) { const d = c - (b.get(w) ?? 0); if (d > 0) { t += d; l.push([w, d]); } } return [t, l.sort((x, y) => y[1] - x[1]).slice(0, 14).map((x) => x.join(" ")).join(", ")]; };
for (const id of ids.split(",")) {
  const old = db.prepare("SELECT heading, text FROM sections WHERE doc_id=? ORDER BY ordinal").all(+id), now = JSON.parse(fs.readFileSync(`${dir}/${id}.json`, "utf8")).sections;
  const a = bag(old.map((s) => s.text).join("\n")), b = bag(now.map((s) => s.text).join("\n")), [lost, l] = less(a.m, b.m), [won, w] = less(b.m, a.m);
  const sg = (x) => (x.map((s) => s.text).join("").match(/[āīūṛṝṇṣśṭḍḥṁṅñ]/gi) ?? []).length;
  console.log(`#${id}: secciones ${old.length} → ${now.length}; palabras ${a.n} → ${b.n}; conocidas ${a.k} → ${b.k}; signos ${sg(old)} → ${sg(now)}; se pierden ${lost}, se ganan ${won}\n   pierde: ${l}\n   gana: ${w}\n   títulos antes: ${old.slice(0, 5).map((s) => s.heading).join(" | ")}\n   títulos ahora: ${now.slice(0, 5).map((s) => s.heading).join(" | ")}`);
}
