import fs from "node:fs";
const ask = async (name, q) => { for (const host of ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]) try {
  const r = await fetch(host, { method: "POST", body: new URLSearchParams({ data: `[out:json][timeout:45];${q}` }), headers: { "User-Agent": "parikrama-map-script/1.0" }, signal: AbortSignal.timeout(50000) });
  if (!r.ok) { console.log(name, r.status); continue; } const j = await r.json(); fs.writeFileSync(`osm-${name}.json`, JSON.stringify(j)); return j; } catch (e) { console.log(name, e.message); } };
const [a, b, c] = await Promise.all([ask("caminos-v", 'way["highway"](27.632,77.355,27.672,77.392);out geom tags;'), ask("caminos-k", 'way["highway"](27.632,77.232,27.690,77.300);out geom tags;'), ask("relaciones", 'relation["route"~"hiking|foot|walking|pilgrimage"](27.40,77.20,27.85,77.75);out tags bb;(way["name"~"parikr|परिक्र",i](27.40,77.10,27.85,77.75););out tags center;')]);
for (const [n, j] of [["v", a], ["k", b]]) { const k = {}; for (const e of j?.elements ?? []) k[e.tags.highway] = (k[e.tags.highway] ?? 0) + 1; console.log(n, k, (j?.elements ?? []).filter((e) => e.tags.name).map((e) => e.tags.name).join(" | ").slice(0, 400)); }
for (const e of c?.elements ?? []) console.log(e.type, e.id, e.tags?.name, e.tags?.["name:en"] ?? "", JSON.stringify(e.bounds ?? e.center));
