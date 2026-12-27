// node titulos-pon.mjs <port of the app> : puts the titles of titulos.json through the app itself (each text keeps its version of before)
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const plan = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "titulos.json"), "utf8"));
const page = (await (await fetch(`http://127.0.0.1:${process.argv[2]}/json`)).json()).find((p) => p.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); let n = 0;
const send = (method, params) => new Promise((r) => { const id = ++n; const f = (m) => { const d = JSON.parse(m.data); if (d.id === id) (ws.removeEventListener("message", f), r(d.result)); }; ws.addEventListener("message", f); ws.send(JSON.stringify({ id, method, params })); });
const run = async (e) => { const r = await send("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails.exception?.description ?? r.exceptionDetails.exception?.value)); return r.result.value; };
const res = await run(`(async () => { const inv = window.__TAURI_INTERNALS__.invoke; const out = { puestos: 0, igual: 0, otro: [] };
  for (const x of ${JSON.stringify(plan)}) { const { doc } = await inv("get_doc", { id: x.id });
    if (doc.title === x.title) { out.igual++; continue; } if (doc.title !== x.old) { out.otro.push([x.id, doc.title]); continue; }
    await inv("update_doc", { docId: x.id, meta: { title: x.title, date: doc.date ?? "", collection: doc.collection, personId: doc.personId ?? null } }); out.puestos++; }
  return JSON.stringify(out); })()`);
console.log(res); process.exit(0);
