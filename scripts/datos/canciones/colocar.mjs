// The recordings of «Canciones › Sin canción» put in their song or in a group, in an open app (CDP), with the app's own functions.
// What has already been put somewhere by hand is not touched.   (27-12-2026)
//   node scripts/datos/canciones/colocar.mjs <port> <placements.json> [--pon]      without --pon it only says what it would do
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { pathToFileURL } from "node:url"; import { buildSync } from "esbuild";
const [port, file, go] = process.argv.slice(2), plan = JSON.parse(fs.readFileSync(file, "utf8"));
const out = path.join(os.tmpdir(), `canciones-${process.pid}.mjs`);
buildSync({ stdin: { contents: `export * from "./src/songAudio"; export * from "./src/looseSongs"; export { allSongs } from "./src/songs";`, resolveDir: process.cwd(), loader: "ts" }, bundle: true, format: "esm", platform: "node", outfile: out });
const c = await import(pathToFileURL(out).href); fs.rmSync(out);
const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((p) => p.type === "page"); const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); let n = 0;
const app = (cmd, args = {}) => new Promise((ok, no) => { const id = ++n; const f = (m) => { const d = JSON.parse(m.data); if (d.id !== id) return; ws.removeEventListener("message", f); const r = d.result; r.exceptionDetails ? no(new Error(JSON.stringify(r.exceptionDetails.exception))) : ok(JSON.parse(r.result.value ?? "null")); }; ws.addEventListener("message", f); ws.send(JSON.stringify({ id, method: "Runtime.evaluate", params: { expression: `window.__TAURI_INTERNALS__.invoke(${JSON.stringify(cmd)}, ${JSON.stringify(args)}).then((x) => JSON.stringify(x ?? null))`, awaitPromise: true, returnByValue: true } })); });
const [sets, lib, prefs] = [await app("verse_sets"), await app("get_library", { id: -2 }), await app("get_prefs")];
const was = JSON.parse(prefs.songAudio ?? "{}"), songs = c.allSongs(sets), auto = c.bySound(lib.entries, songs.known), key = new Map([...songs.names].map(([k, name]) => [name, k]));
const where = (ch, rel) => { const s = ch.of?.[rel] ?? auto.get(rel) ?? []; return s.length ? s.map((k) => songs.names.get(k)).join(" + ") : c.placed(ch, rel) && `[${c.placed(ch, rel)}]`; };
let now = { ...was, singers: { ...was.singers, ...plan.singers } }, put = 0, already = 0; const errors = [];
const free = (rel) => { if (!auto.has(rel)) return errors.push(`no está: ${rel}`), false; if (where(now, rel)) return already++, false; return true; };
for (const [rel, names] of Object.entries(plan.songs)) { if (!free(rel)) continue; const keys = names.map((x) => key.get(x) ?? errors.push(`no hay canción: ${x}`)); if (keys.some((k) => typeof k === "number")) continue; for (const k of keys) now = c.putInSong(now, auto, rel, k); put++; }
for (const [group, list] of Object.entries(plan.groups)) for (const rel of list.flatMap((r) => (r.endsWith("*") ? [...auto.keys()].filter((k) => k.startsWith(r.slice(0, -1))) : [r]))) if (free(rel)) { now = c.putInGroup(now, auto, [rel], group); put++; }
const nowhere = (ch) => [...auto.keys()].filter((r) => !where(ch, r));
console.log(`${put} puestas, ${already} que ya estaban; sin sitio: ${nowhere(was).length} → ${nowhere(now).length}`, errors);
const moved = [...auto.keys()].filter((r) => where(was, r) && where(was, r) !== where(now, r)); console.log("cambiadas de sitio (tiene que ser 0):", moved.length);
if (go === "--pon" && !errors.length && !moved.length) { await app("set_pref", { name: "songAudio", value: JSON.stringify(now) }); const back = (await app("get_prefs")).songAudio; console.log(back === JSON.stringify(now) ? "escrito y leído otra vez: igual" : "NO SE HA ESCRITO BIEN"); }
process.exit(0);
