// node unpack.mjs <blobsDir> <outDir> : Chromium IndexedDB blob (ff 11 02 + snappy) → V8 {bytes: ArrayBuffer} → .db
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import snappy from "snappyjs";
const [inDir, outDir] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
for (const f of fs.readdirSync(inDir)) {
  const b = fs.readFileSync(path.join(inDir, f));
  let raw = b;
  if (b[0] === 0xff && b[2] === 0x02) raw = Buffer.from(snappy.uncompress(b.subarray(3)));
  const i = raw.indexOf("SQLite format 3");
  if (i < 0) { console.log(f, "no sqlite"); continue; }
  const out = path.join(outDir, f + ".db");
  fs.writeFileSync(out, raw.subarray(i));
  try {
    const db = new DatabaseSync(out, { readOnly: true });
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'search_%'").all().map((r) => r.name);
    const info = {};
    for (const t of tables) info[t] = db.prepare(`SELECT count(*) n FROM "${t}"`).get().n;
    let title = "";
    if (tables.includes("meta")) title = JSON.stringify(db.prepare("SELECT * FROM meta LIMIT 6").all());
    console.log(f, JSON.stringify(info), title.slice(0, 300));
    db.close();
  } catch (e) { console.log(f, "error", e.message); }
}
