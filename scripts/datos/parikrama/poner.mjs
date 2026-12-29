// node poner.mjs <plan.mjs> <folder of fotos.mjs> [port]   (29-12-2026)
// Makes the tīrthas of a plan that are not there yet (found by their exact name: twice = nothing), each with its photographs: the first
// one is its picture, all of them go in its gallery with their caption. It never touches a tīrtha that exists.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
const [, , plan, photos, port = "9333"] = process.argv;
const { PLACES, REGION } = await import(pathToFileURL(path.resolve(plan)).href);
const BOOK = "Śrī Vraja-maṇḍala Parikramā";
const CREDIT = " Photos: Śrī Vraja-maṇḍala Parikramā (Gaudiya Vedanta Publications, 2007; photographs courtesy of Hemant Kumar, Kāliya-damana dāsa, Śāradā dāsī, Rūpa-Raghunātha dāsa Brahmacārī, Bhakta Charles and others), for private use.";
const all = PLACES.map((p) => ({
  fields: { name: p.name, aka: p.aka, region: REGION, location: p.location, about: p.about, source: `${BOOK}, p. ${p.p}.${p.lat ? " Map: OpenStreetMap." : ""}${p.photo.length ? CREDIT : ""}`, lat: p.lat, lon: p.lon, people: [] },
  photos: p.photo.map((x) => ({ path: path.resolve(photos, `${x.page}-${x.n}.jpg`).replaceAll("\\", "/"), cap: x.cap })),
}));
const gone = all.flatMap((p) => p.photos).filter((x) => !fs.existsSync(x.path));
if (gone.length) throw new Error("no file: " + gone.map((x) => x.path).join(", "));
const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const ws = new WebSocket(list.find((p) => p.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
const expression = `(async () => { try {
  const inv = window.__TAURI_INTERNALS__.invoke, plan = ${JSON.stringify(all)}, made = [], there = [];
  const names = new Map((await inv("list_places")).map((p) => [p.name, p.id]));
  for (const g of plan) {
    if (names.has(g.fields.name)) { there.push(g.fields.name); continue; }
    const id = await inv("save_place", { id: null, fields: g.fields });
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
  return { made, there };
} catch (e) { return { error: String(e?.message ?? e) }; } })()`;
ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression, awaitPromise: true, returnByValue: true } }));
const r = await new Promise((ok) => (ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id === 1) ok(d.result?.result?.value ?? d); }));
console.log(JSON.stringify(r, null, 1));
ws.close();
