// node zonas.mjs <biodata.db>   → zonas.json
// The zones of the map kept in the PC with all their detail: Vraja, Navadvīpa and Gauḍa, Kolkata, Purī, and 5 km around every other tīrtha
import { DatabaseSync } from "node:sqlite"; import fs from "node:fs";
const db = new DatabaseSync(process.argv[2], { readOnly: true });
const BIG = [[77.2, 27.2, 77.98, 27.98], [87.95, 22.95, 88.6, 23.75], [88.2, 22.4, 88.5, 22.95], [85.62, 19.72, 86.0, 20.0]];
const box = ([w, s, e, n]) => [[[w, s], [e, s], [e, n], [w, n], [w, s]]];
const pts = db.prepare("SELECT lat, lon FROM places WHERE lat IS NOT NULL").all().filter((p) => !BIG.some(([w, s, e, n]) => p.lon > w && p.lon < e && p.lat > s && p.lat < n));
const R = 0.05, small = [];
for (const p of pts) if (!small.some(([w, s, e, n]) => Math.abs((w + e) / 2 - p.lon) < 0.012 && Math.abs((s + n) / 2 - p.lat) < 0.012)) small.push([p.lon - R, p.lat - R, p.lon + R, p.lat + R]);
fs.writeFileSync("zonas.json", JSON.stringify({ type: "Feature", properties: {}, geometry: { type: "MultiPolygon", coordinates: [...BIG, ...small].map(box) } }));
console.log("big", BIG.length, "small", small.length);
