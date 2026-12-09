// node migrar-claves.mjs <puerto> [--aplicar]   (09-12-2026, Whisper: «borrar los WMV si ya los tenemos en MP4»)
// Lo que la app recuerda de cada vídeo (meta `audio_texts`: charla escrita, título, favorito, visto, marcas; y las
// listas de `audio_lists`) va por el NOMBRE del archivo en minúsculas («charla.wmv»). Antes de borrar los WMV, cada
// clave de un vídeo que ya tiene su MP4 al lado pasa a «charla.mp4». Por la app (CDP), con su propio guardado.
// Sin --aplicar solo cuenta. También los 6 que no eran WMV (.asf, .avi, .3gp).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = "O:/Gaudiya Vaisnavas DB/Biblioteca/Srila Gurudeva Videos";
const port = process.argv.find((a) => /^\d{4,5}$/.test(a));
const aplicar = process.argv.includes("--aplicar");
const VIEJO = /\.(wmv|asf|avi|3gp)$/i;

// nombres (minúsculas) de los vídeos viejos que tienen su MP4 al lado
const conMp4 = new Map();
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (VIEJO.test(e.name) && fs.existsSync(p.replace(VIEJO, ".mp4"))) conMp4.set(e.name.toLowerCase(), e.name.replace(VIEJO, ".mp4").toLowerCase());
  }
};
walk(RAIZ);
console.log(`${conMp4.size} vídeos viejos con su MP4`);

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

const texts = JSON.parse(await inv("audio_texts", {}));
const lists = JSON.parse(await inv("audio_lists", {}));
// copia de lo que había, por si acaso
fs.writeFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), `claves-antes-${Date.now()}.json`), JSON.stringify({ texts, lists }));
let movidas = 0, juntadas = 0, enListas = 0;
const nuevo = {};
for (const [k, v] of Object.entries(texts)) {
  const mp4 = conMp4.get(k);
  if (!mp4) { nuevo[k] = { ...(nuevo[k] ?? {}), ...v }; continue; }
  if (texts[mp4] || nuevo[mp4]) juntadas++;
  nuevo[mp4] = { ...(texts[mp4] ?? {}), ...(nuevo[mp4] ?? {}), ...v };
  movidas++;
}
for (const l of lists) l.items = [...new Set(l.items.map((it) => { const m = conMp4.get(it); if (m) enListas++; return m ?? it; }))];
const quedan = Object.keys(nuevo).filter((k) => VIEJO.test(k)).length;
console.log(`claves de vídeos movidas a .mp4: ${movidas} (juntadas con una que ya había: ${juntadas}); en listas: ${enListas}; claves viejas que quedan (su vídeo no tiene MP4): ${quedan}`);
if (aplicar) {
  const a = await inv("set_audio_texts", { links: JSON.stringify(nuevo) });
  const b = await inv("set_audio_lists", { lists: JSON.stringify(lists) });
  console.log(a?.__err || b?.__err ? `✗ ${a?.__err ?? ""} ${b?.__err ?? ""}` : "✓ guardado");
}
ws.close();
