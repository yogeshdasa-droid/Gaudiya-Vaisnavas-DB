// What is said on some lines of the Tree, from a list: node notas-de-lineas.mjs <port> <list.json>   (27-12-2026)
// [{ id, guru (null: its place in the Tree), from, to }]: it changes only if it says «from»; whether it is disputed stays as it is.
import fs from "node:fs";
const [port, file] = process.argv.slice(2), list = JSON.parse(fs.readFileSync(file, "utf8"));
const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((p) => p.type === "page"); const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
const js = `(async () => { const inv = window.__TAURI_INTERNALS__.invoke, all = new Map((await inv("list_persons")).map((p) => [p.id, p])); const out = { changed: 0, already: 0, other: [] };
  for (const l of ${JSON.stringify(list)}) { const p = all.get(l.id), at = l.guru === null ? p?.tree : p?.links.find((x) => x.guru === l.guru); if (!at) { out.other.push(l.id + " no tiene esa línea"); continue; }
    if (at.note === l.to) { out.already++; continue; } if (at.note !== l.from) { out.other.push(l.id + ": " + at.note); continue; }
    if (await inv("set_line_info", { id: l.id, guru: l.guru, note: l.to, disputed: at.disputed })) out.changed++; else out.other.push(l.id + " no se pudo"); } return out; })()`;
ws.onmessage = (m) => { const d = JSON.parse(m.data); console.log(JSON.stringify(d.result.result.value ?? d.result)); process.exit(0); };
ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression: js, awaitPromise: true, returnByValue: true } }));
