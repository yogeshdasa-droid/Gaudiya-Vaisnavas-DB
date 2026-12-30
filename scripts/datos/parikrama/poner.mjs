// node poner.mjs <plan.mjs> <folder of fotos.mjs> [port]   (29-12-2026)
// Makes the tīrthas of a plan that are not there yet (found by their exact name: twice = nothing), each with its photographs: the first
// one is its picture, all of them go in its gallery with their caption; and with the records of its people (`people`: by their name, or
// «#989» when two have the same one). Of a tīrtha that
// exists it only adds to its gallery the maps of the plan (`MAPS`; one with the same caption is there already: nothing), and puts a better
// point (`POINTS`) in place of the one the plan says it had; if it has another one now, it is left alone.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
const [, , plan, photos, port = "9333"] = process.argv;
const {
  PLACES, REGION, MAPS = [], POINTS = [],
  BOOK = "Śrī Vraja-maṇḍala Parikramā",
  MAPPED = " Map: OpenStreetMap.",
  CREDIT = " Photos: Śrī Vraja-maṇḍala Parikramā (Gaudiya Vedanta Publications, 2007; photographs courtesy of Hemant Kumar, Kāliya-damana dāsa, Śāradā dāsī, Rūpa-Raghunātha dāsa Brahmacārī, Bhakta Charles and others), for private use.",
} = await import(pathToFileURL(path.resolve(plan)).href);
const all = PLACES.map((p) => ({
  fields: { name: p.name, aka: p.aka, region: p.region ?? REGION, location: p.location, about: p.about, source: p.source ?? `${BOOK}, p. ${p.p}.${p.lat ? MAPPED : ""}${p.photo.length ? CREDIT : ""}`, lat: p.lat, lon: p.lon, people: [] },
  people: p.people ?? [],
  photos: p.photo.map((x) => ({ path: path.resolve(photos, x.file ?? `${x.page}-${x.n}.jpg`).replaceAll("\\", "/"), cap: x.cap })),
}));
const maps = MAPS.map(([name, , cap], i) => ({ name, cap, path: path.resolve(photos, `map-${i}.jpg`).replaceAll("\\", "/") }));
const gone = [...all.flatMap((p) => p.photos), ...maps].filter((x) => !fs.existsSync(x.path));
if (gone.length) throw new Error("no file: " + gone.map((x) => x.path).join(", "));
const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const ws = new WebSocket(list.find((p) => p.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
const expression = `(async () => { try {
  const inv = window.__TAURI_INTERNALS__.invoke, plan = ${JSON.stringify(all)}, maps = ${JSON.stringify(maps)}, points = ${JSON.stringify(POINTS)}, made = [], there = [], added = [], moved = [], left = [];
  const names = new Map((await inv("list_places")).map((p) => [p.name, p.id]));
  const persons = new Map((await inv("list_persons")).flatMap((p) => [[p.name, p.id], ["#" + p.id, p.id]]));
  const lost = plan.flatMap((g) => g.people.map((x) => x[0])).filter((n) => !persons.has(n)).concat([...maps.map((m) => m.name), ...points.map((x) => x[0])].filter((n) => !names.has(n)));
  if (lost.length) throw new Error("not in the library: " + lost.join(", "));
  for (const g of plan) {
    if (names.has(g.fields.name)) { there.push(g.fields.name); continue; }
    const id = await inv("save_place", { id: null, fields: { ...g.fields, people: g.people.map(([n, role]) => ({ personId: persons.get(n), role })) } });
    if (g.photos.length) {
      await inv("set_place_photo", { id, path: g.photos[0].path });
      if (g.photos.length > 1) {
        await inv("add_place_images", { id, paths: g.photos.slice(1).map((x) => x.path) });
        const p = (await inv("list_places")).find((x) => x.id === id);
        for (const [i, im] of p.images.entries()) await inv("rename_place_image", { imageId: im.id, name: g.photos[i + 1].cap });
      }
    }
    made.push("#" + id + " " + g.fields.name);
  }
  const of = async (name) => (await inv("list_places")).find((p) => p.name === name);
  for (const m of maps) {
    const p = await of(m.name);
    if (p.images.some((x) => x.name === m.cap)) continue;
    await inv("add_place_images", { id: p.id, paths: [m.path] });
    const had = new Set(p.images.map((x) => x.id));
    await inv("rename_place_image", { imageId: (await of(m.name)).images.find((x) => !had.has(x.id)).id, name: m.cap });
    added.push(m.cap);
  }
  for (const [name, old, now, where] of points) {
    const p = await of(name);
    if (p.lat === now[0] && p.lon === now[1]) continue;
    if (p.lat !== old[0] || p.lon !== old[1]) { left.push(name + " " + p.lat + ", " + p.lon); continue; }
    const { aka, region, location, about, source, people } = p;
    await inv("save_place", { id: p.id, fields: { name, aka, region, location: where ?? location, about, source, people, lat: now[0], lon: now[1] } });
    moved.push(name);
  }
  return { made, there, added, moved, left };
} catch (e) { return { error: String(e?.message ?? e) }; } })()`;
ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression, awaitPromise: true, returnByValue: true } }));
const r = await new Promise((ok) => (ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id === 1) ok(d.result?.result?.value ?? d); }));
console.log(JSON.stringify(r, null, 1));
ws.close();
