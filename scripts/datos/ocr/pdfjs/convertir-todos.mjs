// node convertir-todos.mjs [--solo=docId,docId] [--a-la-vez=2]   (21-12-2026, Whisper: «conviértelos todos»)
// Phase A (READ ONLY, the app can be open): every book of the app that came from a Calibre PDF with text
// (source «calibre:<id>») read again with its shape → «O:/CHECK PDFS/estructura/<docId>.json» (convertir-uno.mjs,
// one process per book, 10 min at most). Left out: the books that open on their PDF (tag «original»: broken
// letters), those with names linked by hand («[[»), those with saved versions (edited by hand).
// A book already done is skipped: it can be stopped and started again. Report: estructura/informe.json.
// Phase B (cargar-todos.mjs) puts the «ok» ones into the app.
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split("=")[1] ?? d;
const ONLY = opt("solo", "") ? new Set(opt("solo").split(",").map(Number)) : null;
const AT_ONCE = +opt("a-la-vez", 2);
const OUT = "O:/CHECK PDFS/estructura";
fs.mkdirSync(OUT, { recursive: true });

const db = new DatabaseSync(process.env.APPDATA + "/com.whispers.biodata/biodata.db", { readOnly: true });
const CAL = db.prepare("select value from meta where key = 'calibre_library'").get()?.value || "O:/Gaudiya Vaisnavas DB/Biblioteca/Whisper Library";
const docs = db.prepare(`select d.id, d.title, d.source, d.tags, d.size,
    exists(select 1 from sections s where s.doc_id = d.id and s.text like '%[[%') links,
    exists(select 1 from history h where h.kind = 'doc' and h.target = d.id) hist
  from docs d where d.deleted is null and d.source like 'calibre:%'`).all();
db.close();
const cal = new DatabaseSync(path.join(CAL, "metadata.db"), { readOnly: true });
const pdfOf = (calId) => {
  const b = cal.prepare("select path from books where id = ?").get(calId);
  const f = cal.prepare("select name from data where book = ? and format = 'PDF'").get(calId);
  if (!b || !f) return null;
  const p = path.join(CAL, b.path, f.name + ".pdf");
  return fs.existsSync(p) ? p : null;
};

const report = { fuera: [], hechos: 0 };
const todo = [];
for (const d of docs) {
  if (ONLY && !ONLY.has(d.id)) continue;
  const why = /\boriginal\b/.test(d.tags) ? "se abre en su PDF" : d.links ? "nombres enlazados a mano" : d.hist ? "editado a mano" : null;
  if (why) { report.fuera.push({ id: d.id, title: d.title, why }); continue; }
  const pdf = pdfOf(+d.source.slice(8));
  if (!pdf) { report.fuera.push({ id: d.id, title: d.title, why: "sin PDF en Calibre" }); continue; }
  if (fs.existsSync(`${OUT}/${d.id}.json`)) { report.hechos++; continue; }
  todo.push({ ...d, pdf, bytes: fs.statSync(pdf).size });
}
todo.sort((a, b) => a.bytes - b.bytes);
const log = (s) => { const l = `${new Date().toLocaleString("es-ES")}  ${s}`; console.log(l); fs.appendFileSync(OUT + "/lote.log", l + "\n"); };
log(`${todo.length} libros por convertir (${report.hechos} ya hechos, ${report.fuera.length} fuera)`);
fs.writeFileSync(OUT + "/fuera.json", JSON.stringify(report.fuera, null, 1));

let n = 0;
const one = (d) => new Promise((res) => {
  const p = spawn(process.execPath, ["--max-old-space-size=4096", path.join(here, "convertir-uno.mjs"), String(d.id), d.pdf, `${OUT}/${d.id}.json`], { windowsHide: true });
  let outS = "";
  p.stdout.on("data", (x) => (outS += x));
  p.stderr.on("data", (x) => (outS += x));
  const timer = setTimeout(() => p.kill(), 10 * 60 * 1000);
  p.on("close", () => {
    clearTimeout(timer);
    n++;
    if (!fs.existsSync(`${OUT}/${d.id}.json`)) fs.writeFileSync(`${OUT}/${d.id}.json`, JSON.stringify({ docId: d.id, ok: false, reason: "falló o tardó demasiado: " + outS.trim().split("\n").pop()?.slice(0, 200) }));
    log(`${n}/${todo.length} ${outS.trim().split("\n").pop()} — ${d.title}`);
    res();
  });
});
const queue = [...todo];
await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (queue.length) await one(queue.shift()); }));
// summary
const all = fs.readdirSync(OUT).filter((f) => /^\d+\.json$/.test(f)).map((f) => JSON.parse(fs.readFileSync(`${OUT}/${f}`, "utf8")));
const ok = all.filter((r) => r.ok), no = all.filter((r) => !r.ok);
fs.writeFileSync(OUT + "/informe.json", JSON.stringify({ ok: ok.length, no: no.map((r) => ({ id: r.docId, reason: r.reason })), fuera: report.fuera }, null, 1));
log(`TERMINADO: ${ok.length} listos para cargar, ${no.length} se quedan como están, ${report.fuera.length} fuera`);
