// node notas-anadir.mjs <plan.json> [puerto]   (14-11-2026, «Bhakti-ratnākara»: what the book says, into the records)
// Plan: [{ id, name, add?, place?, placeFrom? }  |  { create: { name, aka, place, guru, notes, … } }]
// - add: a paragraph added at the end of «notes» (before «<!-- links -->» if there is one) — only if its first 60
//   characters are not already there (twice = nothing).
// - place: written in «Lugar» if it is empty, or if it is exactly «placeFrom».
// - guru: written in «Guru» only if it is empty.
// - create: a new record, only if no record has exactly that name.
// The name is checked first; each record keeps its earlier version.
import fs from "node:fs";
const [, , file, port = "9334"] = process.argv;
const plan = JSON.parse(fs.readFileSync(file, "utf8"));
const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const ws = new WebSocket(list.find((p) => p.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
const expr = `(async () => { try {
  const inv = window.__TAURI_INTERNALS__.invoke;
  const plan = ${JSON.stringify(plan)};
  const keys = ["name", "aka", "appearance", "disappearance", "place", "guru", "disciples", "works", "notes", "tags"];
  const log = [];
  const all = await inv("list_persons");
  for (const g of plan) {
    if (g.create) {
      if (all.some((p) => p.name === g.create.name)) { log.push("ya existe: " + g.create.name); continue; }
      const f = Object.fromEntries(keys.map((k) => [k, g.create[k] ?? ""]));
      const id = await inv("new_person", { fields: f });
      log.push("NUEVA #" + id + " " + g.create.name);
      continue;
    }
    const p = await inv("get_person", { id: g.id });
    if (!p || p.name !== g.name) { log.push(g.id + ": name is not «" + g.name + "» — skipped"); continue; }
    const f = Object.fromEntries(keys.map((k) => [k, Array.isArray(p[k]) ? p[k].join(", ") : (p[k] ?? "")]));
    const done = [];
    if (g.add && !f.notes.includes(g.add.slice(0, 60))) {
      const cut = f.notes.indexOf("<!-- links -->");
      const head = (cut >= 0 ? f.notes.slice(0, cut) : f.notes).trimEnd();
      const tail = cut >= 0 ? "\\n\\n" + f.notes.slice(cut) : "";
      f.notes = (head ? head + "\\n\\n" : "") + g.add + tail;
      done.push("notas");
    }
    if (g.guru && !f.guru.trim()) { f.guru = g.guru; done.push("guru"); }
    if (g.place && (!f.place.trim() || (g.placeFrom && f.place === g.placeFrom)) && f.place !== g.place) { f.place = g.place; done.push("lugar"); }
    if (!done.length) continue;
    await inv("update_person", { id: g.id, fields: f });
    log.push(g.id + " " + g.name + ": " + done.join(", "));
  }
  return log;
} catch (e) { return { error: String(e) }; } })()`;
ws.onmessage = (m) => { const d = JSON.parse(m.data); console.log(JSON.stringify(d.result?.result?.value ?? d.result?.exceptionDetails ?? d, null, 1)); ws.close(); process.exit(0); };
ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression: expr, awaitPromise: true, returnByValue: true } }));
