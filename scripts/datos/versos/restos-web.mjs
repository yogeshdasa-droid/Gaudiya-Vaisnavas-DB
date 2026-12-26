// node restos-web.mjs <puerto> [--ver]   (26-12-2026, Whisper: «quita también los restos de la web de los libros»)
// The leftovers of the web page at the end of a translation («…Your supreme abode.Text 4Text 6», «…Caitanya.CHAPTER ONE»), out of
// the books of «Versos»: 1771 verses, nearly all of ŚB 10 and CC Ādi. Nothing else of the text is touched, and each book is written
// at once (put_book by its source: same number, title, cover). The app must be open with CDP on <puerto>: 9333 the test copy
// ($env:BIO_DB), 9336 the installed one (a backup first). A second run finds nothing.
const [port, flag] = process.argv.slice(2);
const STEPS = /(?:(?:Text|TEXT)[sS]? \d+(?:[-–]\d+)?|CHAPTER [A-Z]+(?:-[A-Z]+)?){1,2}$/; // (the same as without_steps in verse_index.rs)
const clean = (text) => {
  const m = /^(::: verse [\s\S]*?\*\*Translation\.\*\*)([\s\S]*?)(\s*)((?:\n\n\*Synonyms\.\*[\s\S]*)?)$/.exec(text);
  const k = m && STEPS.exec(m[2]);
  return k && k.index > 0 && !/\s/.test(m[2][k.index - 1]) ? m[1] + m[2].slice(0, k.index) + m[3] + m[4] : text;
};
const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((p) => p.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res) => (ws.onopen = res));
let n = 0;
const inv = (cmd, a) => new Promise((res) => {
  const id = ++n;
  const h = (m) => { const d = JSON.parse(m.data); if (d.id === id) { ws.removeEventListener("message", h); res(d.result?.result?.value); } };
  ws.addEventListener("message", h);
  ws.send(JSON.stringify({ id, method: "Runtime.evaluate", params: { expression: `window.__TAURI_INTERNALS__.invoke(${JSON.stringify(cmd)}, ${JSON.stringify(a)}).catch((e) => ({ __err: String(e) }))`, awaitPromise: true, returnByValue: true } }));
});
let docs;
for (let i = 0; i < 40 && !Array.isArray(docs); i++) { docs = await inv("list_docs", {}); if (!Array.isArray(docs)) await new Promise((r) => setTimeout(r, 1000)); }
if (!Array.isArray(docs)) throw new Error("la app no contesta");
let all = 0;
for (const { id } of docs.filter((d) => /^Versos(\/|$)/.test(d.dir))) {
  const r = await inv("get_doc", { id });
  const was = await inv("get_sections", { docId: id, from: 0, to: 100000 }), now = was.map((s) => ({ heading: s.heading ?? null, text: clean(s.text) }));
  if (!Array.isArray(was) || !was.length || was.some((s) => typeof s.text !== "string") || was.length !== r.doc.sections) throw new Error(`#${id}: no se ha leído entero`);
  const k = was.filter((s, i) => s.text !== now[i].text);
  if (!k.length) continue;
  all += k.length;
  const d = r.doc;
  const done = flag === "--ver" ? "(solo mirar)" : await inv("put_book", { collection: d.collection, dir: d.dir, title: d.title, date: d.date ?? null, source: d.source, sections: now, cover: null });
  console.log(`#${id} «${d.title}»: ${k.length} de ${was.length} · ${flag === "--ver" ? done : done === id ? "puesto" : "✗ " + JSON.stringify(done)} · «…${k[0].text.split("**Translation.**")[1].split("\n\n")[0].slice(-34)}»`);
}
console.log("total", all);
ws.close();
