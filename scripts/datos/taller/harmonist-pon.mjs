// The issues of The Harmonist into the app: the old ones (harmonist-corta.mjs), Rays (rays-parte.mjs) and the Monthly (harmonist-mensual-libros.mjs),
// each with an EPUB of its own; and the Anubhāṣya (anubhasya.mjs).   (1-1-2027)
//   node harmonist-pon.mjs <port> <folder of the .json> [--solo=27-,r-,m-]
// 9333: the test copy, in which neither the EPUBs nor their list are touched; 9336: the installed app (a backup first).
// The Rays were already in the library: they keep their source, and so their number. What was read from a photo goes to the preference «photoBooks»,
// so that its slips never go before what the other books write.
import fs from "node:fs";
import path from "node:path";
import { epub, lost } from "./epub.mjs";
import { EPUBS, note } from "./indice.mjs";

const [port, dir] = process.argv.slice(2), only = process.argv.find((a) => a.startsWith("--solo="))?.slice(7).split(","), real = port === "9336";
const AUTHOR = { "Libros/The Harmonist (1927–1937)": "Śrīla Bhaktisiddhānta Sarasvatī Ṭhākura Prabhupāda (ed.)", "Libros/Rays of The Harmonist": "Rays of The Harmonist", "Libros/Harmonist Monthly": "Rays of The Harmonist", "Libros/Śrīla Bhakti Siddhānta Sarasvatī": "Śrīla Bhaktisiddhānta Sarasvatī Ṭhākura Prabhupāda" };
const KEY = { "Libros/The Harmonist (1927–1937)": "The Harmonist", "Libros/Rays of The Harmonist": "Rays of The Harmonist", "Libros/Harmonist Monthly": "Harmonist Monthly", "Libros/Śrīla Bhakti Siddhānta Sarasvatī": "Śrīla Bhakti Siddhānta Sarasvatī" };
const list = fs.readdirSync(dir).filter((f) => /^(?:\d\d-\d\d(?:–\d\d)?|r-\d+|m-.+|a-.+)\.json$/.test(f) && (!only || only.some((x) => f.startsWith(x)))).sort();
const all = list.map((f) => ({ f, ...JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) }));
// (all of them are looked at before the first one goes in)
for (const b of all) {
  if (!b.title || !b.source || !KEY[b.dir] || !b.sections?.length || b.sections.some((s) => typeof s.text !== "string" || !s.text.trim())) throw new Error(`${b.f}: le falta algo`);
  if (/^[A-Z]:/.test(b.source) && !fs.existsSync(b.source)) throw new Error(`${b.f}: no está ${b.source}`);
  if (b.cover && !fs.existsSync(b.cover)) throw new Error(`${b.f}: no está ${b.cover}`);
}
if (new Set(all.map((b) => b.source)).size !== all.length || new Set(all.map((b) => b.title)).size !== all.length) throw new Error("hay dos con el mismo origen o el mismo título");

const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((p) => p.type === "page"), ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let n = 0;
const inv = (cmd, a) => new Promise((res) => {
  const k = ++n, h = (m) => { const d = JSON.parse(m.data); if (d.id === k) { ws.removeEventListener("message", h); res(d.result?.result?.value); } };
  ws.addEventListener("message", h);
  ws.send(JSON.stringify({ id: k, method: "Runtime.evaluate", params: { expression: `window.__TAURI_INTERNALS__.invoke(${JSON.stringify(cmd)}, ${JSON.stringify(a)}).catch((e) => ({ __err: String(e) }))`, awaitPromise: true, returnByValue: true } }));
});
let docs; // (the app may be still starting)
for (let i = 0; i < 40 && !Array.isArray(docs); i++) { docs = await inv("list_docs", {}); if (!Array.isArray(docs)) await new Promise((r) => setTimeout(r, 1000)); }
if (!Array.isArray(docs)) throw new Error(`la app no contesta: ${JSON.stringify(docs)}`);
const live = new Set(docs.map((d) => d.id)), photos = new Set(JSON.parse((await inv("get_prefs", {}))?.photoBooks || "[]"));
let bad = 0;
for (const b of all) {
  if (b.id && !live.has(b.id)) { console.log(`✗ ${b.f}: #${b.id} está en la papelera, o no existe`); bad++; continue; }
  const sections = b.sections.map((s) => ({ heading: s.heading, text: s.text }));
  const r = await inv("put_book", { collection: b.dir.split("/")[0], dir: b.dir, title: b.title, date: b.date ?? null, source: b.source, sections, cover: b.cover ?? null });
  if (!Number.isInteger(r) || (b.id && r !== b.id)) { console.log(`✗ ${b.f} ${JSON.stringify(r)}`); bad++; continue; }
  if (b.photo || /^https?:/.test(b.source)) photos.add(b.source);
  // its EPUB
  const art = b.cover && fs.existsSync(b.cover) ? fs.readFileSync(b.cover) : null, x = epub(sections, { title: b.title, author: AUTHOR[b.dir], lang: "en", cover: art, note: KEY[b.dir] }), less = lost(sections, x.files).less;
  if (less > 0) { console.log(`✗ ${b.f}: al EPUB le faltan ${less} letras`); bad++; }
  const file = path.join(EPUBS, KEY[b.dir], b.title.replace(/[\\/:*?"<>|]/g, "-").replace(/\s+/g, " ").slice(0, 140).trim() + ".epub");
  if (real && less <= 0) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, x.data); note(b.source, file, true); }
  console.log(`#${r} «${b.title}»: ${sections.length} partes, EPUB ${Math.round(x.data.length / 1024)} KB`);
}
await inv("set_pref", { name: "photoBooks", value: JSON.stringify([...photos]) });
console.log(`${all.length - bad} de ${all.length}`);
ws.close();
process.exit(bad ? 1 : 0);
