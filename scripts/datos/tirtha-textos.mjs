// node tirtha-textos.mjs <plan.json> [puerto]   (14-11-2026, «Bhakti-ratnākara»: texts for the tīrthas)
// Plan: [{ id, name, title, body } | { create: { name, aka, region, location, about, source, texts } }] — create: a new
// place (no coordinates unless known), only if no place has that name. The other entries: adds a text «title» to the place (its «Textos»), only if the place has no text
// with that title yet; the place's name is checked first. The place keeps its earlier version. Twice = nothing.
import fs from "node:fs";
const [, , file, port = "9334"] = process.argv;
const plan = JSON.parse(fs.readFileSync(file, "utf8"));
const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const ws = new WebSocket(list.find((p) => p.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
const expr = `(async () => { try {
  const inv = window.__TAURI_INTERNALS__.invoke;
  const plan = ${JSON.stringify(plan)};
  const places = await inv("list_places");
  const log = [];
  for (const g of plan) {
    if (g.create) {
      // a new place, only if none has that name
      if (places.some((x) => x.name === g.create.name)) { log.push("ya existe: " + g.create.name); continue; }
      const c = g.create;
      const id = await inv("save_place", { id: null, fields: { name: c.name, aka: c.aka ?? "", region: c.region ?? "", location: c.location ?? "",
        about: c.about ?? "", source: c.source ?? "", lat: c.lat ?? null, lon: c.lon ?? null, people: [], texts: c.texts ?? [] } });
      log.push("NUEVO #" + id + " " + c.name);
      continue;
    }
    const p = places.find((x) => x.id === g.id);
    if (!p || p.name !== g.name) { log.push(g.id + ": name is not «" + g.name + "» — skipped"); continue; }
    const texts = p.texts ?? [];
    if (texts.some((t) => t.title === g.title)) continue;
    const fields = { name: p.name, aka: p.aka, region: p.region, location: p.location, about: p.about, source: p.source,
      lat: p.lat, lon: p.lon, people: p.people, texts: [...texts, { title: g.title, body: g.body }] };
    await inv("save_place", { id: g.id, fields });
    log.push(g.id + " " + g.name + ": + «" + g.title + "»");
  }
  return log;
} catch (e) { return { error: String(e) }; } })()`;
ws.onmessage = (m) => { const d = JSON.parse(m.data); console.log(JSON.stringify(d.result?.result?.value ?? d.result?.exceptionDetails ?? d, null, 1)); ws.close(); process.exit(0); };
ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression: expr, awaitPromise: true, returnByValue: true } }));
