// node deidades-nuevas.mjs <plan.json> [puerto]   (25-12-2026, Whisper: «sigue con las Deidades»)
// Plan: [{ name, fields: { aka, place, notes }, title, text, places: [[id, "name of the tīrtha"]] }] — the records of the Deities.
//  - the record is made if none has that exact name; if it is there, only its EMPTY fields are filled (what was written by hand stays);
//  - label «Deidades»; one text (collection «Fichas») with that title, made only if the record has not got it;
//  - the Deity is added to the people of its tīrthas (role «other»), with the people and texts the tīrtha already has.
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
  const DEITY = "Deidades";
  const all = await inv("list_persons");
  const places = await inv("list_places");
  const wrong = [], made = [];
  let filled = 0, texts = 0, linked = 0, tagged = 0;
  for (const g of plan) {
    const hits = all.filter((x) => x.name === g.name);
    if (hits.length > 1) { wrong.push(g.name + ": " + hits.length + " records with this name"); continue; }
    const bad = g.places.filter(([id, n]) => places.find((p) => p.id === id)?.name !== n);
    if (bad.length) { wrong.push(g.name + ": tīrtha " + JSON.stringify(bad)); continue; }
    let id = hits[0]?.id;
    if (!id) {
      id = await inv("new_person", { fields: { ...Object.fromEntries(keys.map((k) => [k, ""])), ...g.fields, name: g.name } });
      made.push(id);
    }
    const p = await inv("get_person", { id });
    const f = Object.fromEntries(keys.map((k) => [k, Array.isArray(p[k]) ? p[k].join(", ") : (p[k] ?? "")]));
    const empty = Object.keys(g.fields).filter((k) => !f[k].trim() && g.fields[k]);
    if (empty.length) { for (const k of empty) f[k] = g.fields[k]; await inv("update_person", { id, fields: f }); filled += empty.length; }
    if (!f.tags.split(",").some((x) => x.trim().toLowerCase() === DEITY.toLowerCase())) { await inv("set_tag", { ids: [id], tag: DEITY, on: true }); tagged++; }
    if (g.text && !p.docs.some((d) => d.title === g.title)) {
      const docId = await inv("create_doc", { personId: id, title: g.title, collection: "Fichas" });
      await inv("save_section", { docId, ordinal: 0, text: g.text });
      texts++;
    }
    for (const [pid] of g.places) {
      const pl = places.find((x) => x.id === pid);
      if (pl.people.some((x) => x.personId === id)) continue;
      const people = [...pl.people.map((x) => ({ personId: x.personId, role: x.role })), { personId: id, role: "other" }];
      const fields = { name: pl.name, aka: pl.aka, region: pl.region, location: pl.location, about: pl.about, source: pl.source, lat: pl.lat, lon: pl.lon, people };
      await inv("save_place", { id: pid, fields });
      pl.people = [...pl.people, { personId: id, role: "other" }];
      linked++;
    }
  }
  return { records: made.length, ids: made.length ? made[0] + "–" + made[made.length - 1] : "", filled, tagged, texts, linked, wrong };
} catch (e) { return { error: String(e) }; } })()`;
ws.onmessage = (m) => { const d = JSON.parse(m.data); console.log(JSON.stringify(d.result?.result?.value ?? d.result?.exceptionDetails ?? d, null, 1)); ws.close(); process.exit(0); };
ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression: expr, awaitPromise: true, returnByValue: true } }));
