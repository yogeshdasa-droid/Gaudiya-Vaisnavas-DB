// node backup.mjs "<label>"  → one-file copy of the real database in Documents\Gaudiya Vaisnavas DB\Copias de seguridad
// Never more than three copies in all (Whisper, 23-12-2026: 113 of them had taken 91 GB): once the new one is seen to be
// good the ones left over go, by the same rule as the program (src-tauri/src/backup.rs, `too_many`): the newest ones, and
// one at least six days older if there is one; and if the newest is suddenly less than half, the big one stays.
// node backup.mjs --list  → only says which would stay and which would go; it makes and deletes nothing.
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
const KEEP = 3;
const DAY = 86400000;
const dir = path.join(process.env.USERPROFILE, "Documents", "Gaudiya Vaisnavas DB", "Copias de seguridad");

/** the program's own copies in the folder (nothing else there, nor its sub-folders), newest first */
function copies() {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith(".db") && /^(Gaudiya Vaisnavas DB|Bio-Data) /.test(d.name))
    .map((d) => ({ name: d.name, ...(({ mtimeMs, size }) => ({ at: mtimeMs, size }))(fs.statSync(path.join(dir, d.name))) }))
    .sort((a, b) => b.at - a.at || (a.name < b.name ? 1 : -1));
}
/** those that are too many */
export function tooMany(list, keep = KEEP) {
  if (list.length <= keep) return [];
  const [newest, ...rest] = list;
  let old = rest.findIndex((c) => c.size / 2 > newest.size);
  if (old < 0) old = rest.findIndex((c) => newest.at - c.at >= 6 * DAY);
  if (old < 0) old = rest.length - 1;
  const stay = new Set([newest, rest[old]]);
  for (const c of rest) if (stay.size < keep) stay.add(c);
  return list.filter((c) => !stay.has(c));
}
const line = (c) => `  ${new Date(c.at).toISOString().slice(0, 16).replace("T", " ")}  ${(c.size / 1e9).toFixed(2)} GB  ${c.name}`;

const label = process.argv[2];
// (26-12-2026: «--help» was taken for the reason of a copy, that was made and took the place of another)
if (!label || (label.startsWith("-") && label !== "--list")) {
  console.log('node backup.mjs "<reason>"   makes a copy («antes de <reason>») and deletes those over three\nnode backup.mjs --list       only says which would stay');
  process.exit(1);
}
if (label === "--list") {
  const all = copies(), go = tooMany(all);
  console.log(`stay (${all.length - go.length}):\n${all.filter((c) => !go.includes(c)).map(line).join("\n")}`);
  console.log(`go (${go.length}, ${(go.reduce((a, c) => a + c.size, 0) / 1e9).toFixed(1)} GB)`);
  process.exit(0);
}
if (!label) throw new Error('node backup.mjs "<label>"');
const src = path.join(process.env.APPDATA, "com.whispers.biodata", "biodata.db");
fs.mkdirSync(dir, { recursive: true });
const out = path.join(dir, `Gaudiya Vaisnavas DB antes de ${label} ${new Date().toISOString().slice(0, 10)}.db`);
if (fs.existsSync(out)) throw new Error("already exists: " + out);
const db = new DatabaseSync(src);
db.exec(`VACUUM INTO '${out.replace(/'/g, "''")}'`);
const n = db.prepare("SELECT count(*) AS n FROM persons").get().n;
db.close();
const check = new DatabaseSync(out, { readOnly: true });
const ok = check.prepare("PRAGMA quick_check(1)").get().quick_check;
const m = check.prepare("SELECT count(*) AS n FROM persons").get().n;
check.close();
console.log(out, fs.statSync(out).size, "persons", n, m, ok);
if (ok !== "ok" || n !== m) throw new Error("the new copy is not good: no other one is deleted");
// The first time there are more than a hundred, and Whisper has to say yes to that: --tidy
const go = tooMany(copies());
if (go.length > 5 && !process.argv.includes("--tidy")) console.log(`${go.length} copies left over: not deleted (ask Whisper first, then --tidy)`);
else for (const c of go) (fs.unlinkSync(path.join(dir, c.name)), console.log("deleted:", c.name));
