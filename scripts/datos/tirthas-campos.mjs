// node tirthas-campos.mjs <plan.json> [puerto]   (25-12-2026)
// Plan: [{ id, name, set: { field: { from, to } }, people: [{ personId, name, role }] }] — name, aka, region, location, about, source, lat, lon.
// A field becomes «to» only if it is now exactly «from», so nothing changed by hand is lost: it is told instead. The people are
// added to those the place already has (a person who is there keeps their own role). One save per place, its texts and pictures are
// left as they are, and the earlier version of the place is kept by the app. Everything is checked before the first save. Twice = nothing.
import fs from "node:fs";
const [, , file, port = "9333"] = process.argv;
const plan = JSON.parse(fs.readFileSync(file, "utf8"));
const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const ws = new WebSocket(list.find((p) => p.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
const expr = `(async () => { try {
  const inv = window.__TAURI_INTERNALS__.invoke;
  const plan = ${JSON.stringify(plan)};
  const keys = ["name", "aka", "region", "location", "about", "source", "lat", "lon"], may = keys;
  const persons = new Map((await inv("list_persons")).map((p) => [p.id, p.name]));
  const places = new Map((await inv("list_places")).map((p) => [p.id, p]));
  const wrong = [], other = [];
  for (const g of plan) {
    const p = places.get(g.id);
    if (!p || (p.name !== g.name && p.name !== g.set.name?.to)) wrong.push(g.id + ": " + (p ? p.name : "no place") + " is not " + g.name);
    for (const k of Object.keys(g.set)) if (!may.includes(k)) wrong.push(g.id + ": field " + k);
    for (const x of g.people) if (persons.get(x.personId) !== x.name) wrong.push(g.id + ": person " + x.personId + " is not " + x.name);
  }
  if (wrong.length) return { nothingSaved: true, wrong };
  const n = { places: 0, fields: 0, already: 0, people: 0 };
  for (const g of plan) {
    const p = places.get(g.id);
    const fields = Object.fromEntries(keys.map((k) => [k, p[k] ?? (k === "lat" || k === "lon" ? null : "")]));
    fields.people = p.people.map((x) => ({ personId: x.personId, role: x.role }));
    let f = 0, w = 0;
    for (const [k, v] of Object.entries(g.set)) {
      const now = fields[k];
      if (now === v.to) { n.already++; continue; }
      if (now !== (v.from ?? (k === "lat" || k === "lon" ? null : ""))) { other.push(g.id + " " + g.name + " " + k + ": " + now); continue; }
      fields[k] = v.to; f++;
    }
    for (const x of g.people) if (!fields.people.some((y) => y.personId === x.personId)) { fields.people.push({ personId: x.personId, role: x.role }); w++; }
    if (f || w) { await inv("save_place", { id: g.id, fields }); n.places++; n.fields += f; n.people += w; }
  }
  return { ...n, changedByHandSince: other };
} catch (e) { return { error: String(e) }; } })()`;
ws.onmessage = (m) => { const d = JSON.parse(m.data); console.log(JSON.stringify(d.result?.result?.value ?? d.result?.exceptionDetails ?? d, null, 1)); ws.close(); process.exit(0); };
ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression: expr, awaitPromise: true, returnByValue: true } }));
