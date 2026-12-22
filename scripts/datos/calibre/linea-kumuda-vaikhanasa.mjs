// node linea-kumuda-vaikhanasa.mjs [puerto]   (21-12-2026, Whisper: «añade la línea hacia Vaikhānasa marcada como dudosa»)
// Bhakti Kumuda Santa Gosvāmī Mahārāja (#810): + sannyāsa line to Bhakti Gaurava Vaikhānasa Gosvāmī Mahārāja (#2439),
// marked «disputed» with a note. His record says sannyāsa from Yāyāvara (#1667, 12-02-1942, Remuṇā): that line stays.
// Source of the new line: The Harmonist, Vyāsa-pūjā 2011 (#6043). Twice = nothing new.
const port = process.argv.find((a) => /^\d{4,5}$/.test(a)) || "9336";
const WHO = 810, GURU = 2439, KIND = "sannyasa";
const NOTE = "The Harmonist (Vyāsa-pūjā 2011): sannyāsa from Vaikhānasa Mahārāja at Remuṇā, 1942; his record: from Yāyāvara Mahārāja";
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
const err = (r) => r && r.__err;
const r = (await inv("list_persons")).find((x) => x.id === WHO);
const now = (r.links || []).filter((l) => l.kind !== "family").map((l) => [l.guru, l.kind]);
if (now.some(([g, k]) => g === GURU && k === KIND)) console.log("la línea ya está");
else {
  const s = await inv("set_links", { id: WHO, links: [...now, [GURU, KIND]] });
  console.log(err(s) ? `✗ ${err(s)}` : `+ línea #${WHO} → #${GURU} (${KIND})`);
}
const t = await inv("set_line_info", { id: WHO, guru: GURU, note: NOTE, disputed: true });
console.log(err(t) ? `✗ ${err(t)}` : `  marcada como dudosa (${t} línea)`);
ws.close();
