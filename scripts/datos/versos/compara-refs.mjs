// every entry of each reference, before and after (compara-base keeps only one of them, and gives false changes)
import { DatabaseSync } from "node:sqlite"; const [a, b] = process.argv.slice(2).map((f) => new DatabaseSync(f, { readOnly: true }));
console.log("columnas:", a.prepare("PRAGMA table_info(verse_index)").all().map((c) => c.name).join(","));
const by = (d) => { const m = new Map(); for (const v of d.prepare("SELECT reference, best FROM verse_index WHERE reference IS NOT NULL AND reference <> ''").all()) (m.get(v.reference) ?? m.set(v.reference, new Set()).get(v.reference)).add(v.best); return m; };
const x = by(a), y = by(b); let gone = [], ch = [], neu = []; for (const [r, s] of x) { const t = y.get(r); if (!t) { gone.push([r, [...s][0]]); continue; } const l = [...s].filter((v) => !t.has(v)); if (l.length) ch.push([r, l[0], [...t].filter((v) => !s.has(v))[0] ?? "(ninguna nueva)"]); } for (const r of y.keys()) if (!x.has(r)) neu.push(r);
const one = (s) => s.replace(/\n/g, " / ").slice(0, 150); console.log(`REFERENCIAS ${x.size} → ${y.size}; ya no ${gone.length}; nuevas ${neu.length}; con otra forma ${ch.length}`);
for (const [r, v] of gone.slice(0, 15)) console.log("  ya no:", r, "·", one(v)); for (const [r, p, q] of ch.slice(0, 40)) console.log(" ", r, "\n    -", one(p), "\n    +", one(q)); console.log("nuevas:", neu.slice(0, 25).join(" | "));
