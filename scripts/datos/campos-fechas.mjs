// node campos-fechas.mjs <plan.json> [puerto]   (25-12-2026)
// Plan: [{ id, name, set: { field: { from, to } } }] — a field becomes «to» only if it is now exactly «from» (the name is checked
// first), so a change made by hand since the plan was written is never lost: it is told instead. Each ficha keeps its earlier version.
// Twice = nothing.
import fs from "node:fs";
const [, , file, port = "9333"] = process.argv;
const plan = JSON.parse(fs.readFileSync(file, "utf8"));
const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const ws = new WebSocket(list.find((p) => p.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
const expr = `(async () => { try {
  const inv = window.__TAURI_INTERNALS__.invoke;
  const plan = ${JSON.stringify(plan)};
  const keys = ["name", "aka", "appearance", "disappearance", "place", "guru", "disciples", "works", "notes", "tags"];
  const wrong = [], other = [];
  let records = 0, fields = 0, already = 0;
  for (const g of plan) {
    const p = await inv("get_person", { id: g.id });
    if (!p || p.name !== g.name) { wrong.push(g.id + ": " + (p ? p.name : "no ficha") + " is not " + g.name); continue; }
    const f = Object.fromEntries(keys.map((k) => [k, Array.isArray(p[k]) ? p[k].join(", ") : (p[k] ?? "")]));
    let n = 0;
    for (const [k, v] of Object.entries(g.set)) {
      if (!keys.includes(k)) { wrong.push(g.id + ": field " + k); continue; }
      if (f[k] === v.to) { already++; continue; }
      if (f[k] !== v.from) { other.push(g.id + " " + k + ": " + f[k]); continue; }
      f[k] = v.to; n++;
    }
    if (n) { await inv("update_person", { id: g.id, fields: f }); records++; fields += n; }
  }
  return { records, fields, already, wrong, changedByHandSince: other };
} catch (e) { return { error: String(e) }; } })()`;
ws.onmessage = (m) => { const d = JSON.parse(m.data); console.log(JSON.stringify(d.result?.result?.value ?? d.result?.exceptionDetails ?? d, null, 1)); ws.close(); process.exit(0); };
ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression: expr, awaitPromise: true, returnByValue: true } }));
