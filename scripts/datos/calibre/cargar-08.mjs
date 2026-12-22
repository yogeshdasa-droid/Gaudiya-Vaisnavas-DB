// node cargar-08.mjs [puerto] [--dry]   (21-12-2026)
// The 3 scanned books of «O:\CHECK PDFS\08 Spiritual Books» (OCR in «O:\CHECK PDFS\ocr-tess\corregido\9000N.txt») →
// «Libros/…» with put_book, sections of ≈ 6 pages like calibre/cargar.mjs. The source is the PDF path, so the reader's
// eye can open the PDF. A second run replaces the same book (same source), it does not duplicate.
import fs from "node:fs";
const args = process.argv.slice(2);
const dry = args.includes("--dry");
const port = args.find((a) => /^\d{4,5}$/.test(a)) || "9336";
const OCR = "O:/CHECK PDFS/ocr-tess/corregido";
const LIBROS = [
  { id: 90001, title: "Śrī Guru-vāṇī vol. II", dir: "Libros/Bhakti Vaibhava Purī Gosvāmī Mahārāja", pdf: "O:/CHECK PDFS/08 Spiritual Books/Sri Guru-vani vol. II e-book.pdf" },
  { id: 90002, title: "Rūpānuga Bhajan", dir: "Libros/Bhakti Vicāra Viṣṇu Mahārāja", pdf: "O:/CHECK PDFS/08 Spiritual Books/file_637f7bf5e7bfe_Rupanuga Bhajan_ebook Version.pdf" },
  { id: 90003, title: "Un gusto superior", dir: "Libros/Cocina (Cook Books)", pdf: "O:/CHECK PDFS/08 Spiritual Books/Un_gusto_superior.pdf" },
];
const PAGES_PER_SECTION = 6;

// same as calibre/cargar.mjs
function sectionsOf(text) {
  const pages = text.split("\x0c").map((p) => p.replace(/\r/g, "").split("\n").map((l) => l.trim()));
  while (pages.length && pages[pages.length - 1].every((l) => !l)) pages.pop();
  const norm = (l) => l.replace(/\d+/g, "#").toLowerCase();
  const count = new Map();
  if (pages.length >= 8)
    for (const ls of pages) {
      const once = new Set();
      for (const l of ls) if (l && l.length < 90 && !once.has(norm(l))) (once.add(norm(l)), count.set(norm(l), (count.get(norm(l)) || 0) + 1));
    }
  const isRunning = (l) => pages.length >= 8 && l.length < 90 && (count.get(norm(l)) || 0) >= Math.max(4, pages.length * 0.25);
  const paras = [];
  let cur = "", curPage = 0, prevLen = 0;
  const flush = () => (cur && paras.push({ page: curPage, text: cur }), (cur = ""));
  pages.forEach((ls, pi) => {
    const lens = ls.filter(Boolean).map((l) => l.length).sort((a, b) => a - b);
    const maxLen = lens.length ? lens[Math.floor(lens.length * 0.9)] : 0;
    for (const l of ls) {
      if (!l) { flush(); continue; }
      if (isRunning(l)) continue;
      if (!cur) { cur = l; curPage = pi; prevLen = l.length; continue; }
      if (/[.!?:”"’)\]]$/.test(cur) && prevLen < maxLen * 0.7) { flush(); cur = l; curPage = pi; }
      else if (/[^\s]-$/.test(cur) && /^[a-zāīūṛṭḍṇśṣṁḥñáéíóúü]/.test(l)) cur = cur.slice(0, -1) + l;
      else cur += " " + l;
      prevLen = l.length;
    }
  });
  flush();
  const out = [];
  for (let g = 0; g * PAGES_PER_SECTION < pages.length; g++) {
    const from = g * PAGES_PER_SECTION, to = Math.min(pages.length, from + PAGES_PER_SECTION) - 1;
    const body = paras.filter((p) => p.page >= from && p.page <= to).map((p) => p.text).join("\n\n");
    if (body.trim().length > 20) out.push({ heading: `pp. ${from + 1}–${to + 1}`, text: body });
  }
  return out;
}

const listos = [];
for (const b of LIBROS) {
  const f = `${OCR}/${b.id}.txt`;
  if (!fs.existsSync(f)) { console.log(`— ${b.title}: el OCR aún no está`); continue; }
  const text = fs.readFileSync(f, "utf8").replace(/\r\n/g, "\n").replace(/\u00ad/g, "");
  const sections = sectionsOf(text);
  console.log(`${b.dir} › ${b.title}: ${text.split("\f").length} pp., ${sections.length} secciones, ${(text.length / 1024).toFixed(0)} KB`);
  listos.push({ ...b, sections });
}
if (dry || !listos.length) process.exit(0);

const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const page = list.find((p) => p.type === "page" && /tauri.localhost|localhost:1421/.test(p.url));
if (!page) { console.error("No hay app con CDP en el puerto " + port); process.exit(1); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let n = 0;
const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
const inv = (cmd, a) => new Promise((resolve) => {
  const id = ++n;
  pending.set(id, (d) => resolve(d.result?.result?.value));
  ws.send(JSON.stringify({ id, method: "Runtime.evaluate", params: { awaitPromise: true, returnByValue: true, expression: `(async()=>{try{return await window.__TAURI_INTERNALS__.invoke(${JSON.stringify(cmd)},${JSON.stringify(a)})}catch(e){return {__err:String(e)}}})()` } }));
});
for (const b of listos) {
  const id = await inv("put_book", { collection: "Libros", dir: b.dir, title: b.title, date: null, source: b.pdf, sections: b.sections, cover: null });
  console.log(typeof id === "number" ? `✓ #${id} ${b.dir} › ${b.title}` : `✗ ${b.title}: ${JSON.stringify(id)}`);
}
ws.close();
