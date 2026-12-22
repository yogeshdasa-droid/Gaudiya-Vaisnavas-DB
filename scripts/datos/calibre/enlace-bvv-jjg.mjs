// node enlace-bvv-jjg.mjs [puerto]   (21-12-2026, Whisper: «pon el enlace en la ficha de Viṣṇu Mahārāja»)
// In the «Texto principal» of Bhakti Vicāra Viṣṇu Mahārāja (#2437, doc 7021) his sannyāsa-guru becomes a link to
// the new record #2438 (Bhakti Jīvana Janārdana Gosvāmī Mahārāja). One set_section_text call. Twice = nothing.
import { DatabaseSync } from "node:sqlite";
const port = process.argv.find((a) => /^\d{4,5}$/.test(a)) || "9336";
const DOC = 7021;
const LINK = "[[Bhakti Jīvana Janārdana Gosvāmī Mahārāja#ficha-2438|Bhakti Jīvana Janārdana Gosvāmī Mahārāja]]";
const db = new DatabaseSync(process.env.APPDATA + "/com.whispers.biodata/biodata.db", { readOnly: true });
const old = db.prepare("select text from sections where doc_id=? and ordinal=0").get(DOC).text;
db.close();
if (old.includes("#ficha-2438")) { console.log("el enlace ya está"); process.exit(0); }
const text = old
  .replace("- **sannyāsa-guru:** Bhakti Jīvana Janārdana Gosvāmī Mahārāja,", `- **sannyāsa-guru:** ${LINK},`)
  .replace("with a short life of Bhakti Jīvana Janārdana Gosvāmī Mahārāja.", `with a short life of ${LINK}.`);
const n = (text.match(/#ficha-2438/g) || []).length;
if (n !== 2) { console.log(`✗ se esperaban 2 enlaces y salen ${n}: no se cambia nada`); process.exit(1); }
const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const page = list.find((p) => p.type === "page" && /tauri.localhost|localhost:1421/.test(p.url));
if (!page) { console.error("No hay app con CDP en el puerto " + port); process.exit(1); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
ws.onmessage = (m) => { const v = JSON.parse(m.data).result?.result?.value; console.log(v?.__err ? `✗ ${v.__err}` : "✓ 2 enlaces puestos"); ws.close(); };
ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { awaitPromise: true, returnByValue: true,
  expression: `(async()=>{try{return await window.__TAURI_INTERNALS__.invoke("set_section_text",${JSON.stringify({ docId: DOC, ordinal: 0, text })})}catch(e){return {__err:String(e)}}})()` } }));
