// The working notes of the records («Taken out of the record «…» #656, which mixed several persons (07-11-2026)») go to
// a paragraph of their own at the end of the notes, under «About this record:»; the app shows it small and folded
// (src/notesLinks.ts). Nothing is lost: whole sentences move, none is written again.
//   node sobre-la-ficha.mjs <biodata.db> <out.json>      reads only; the JSON is applied with aplica-fichas.mjs
import { DatabaseSync } from "node:sqlite"; import fs from "node:fs";
const [file, out, show] = process.argv.slice(2); const db = new DatabaseSync(file, { readOnly: true });
const ABOUT = "About this record:", LINKS = "<!-- links -->", DAY = String.raw`\d\d-\d\d-20\d\d`;
const HISTORY = [
  /^\(?(?:The|This) record(?: \(?«[^»]*»\)?)?(?: #\d+)?,? (?:also )?(?:held|mixed|said|had|put|repeated|gave|was joined|was merged|was the same|«)/,
  new RegExp(String.raw`^\(?The (?:other )?records? .*\b(?:joined|merged|separated)\b.*`), /^\(?(?:It was )?[Tt]aken out of (?:the|a) record/, /^\(?One record since \d/, /^\(?(?:Joined|Merged|Separated) \d\d-/,
  /^\(?(?:This came f|F)rom the record\b/, /\b(?:has|have) (?:his|her|its|their|a) (?:own )?records?(?: of (?:his|her|its|their) own)? since \d/, new RegExp(String.raw`\b(?:went|moved|go) to (?:his|her|its|their)(?: own)? records?\b.*${DAY}`), /^\(?(?:His|Her|Its|Their) texts were in record/,
  new RegExp(String.raw`^\(?(?:On )?${DAY}\b`), new RegExp(String.raw`^(?:Another|The entry|The first part|The padāvalī|Named in the record|Record made|New record|He was in the branch) .*${DAY}`),
];
// these say something of the person, or that two of the same name are not one: they stay in sight
const STAY = new Map([[204, /^The Caitanya-bhāgavata names two/], [297, /^The record said he was also/], [439, /^From the record «Mukunda Ojhā»/], [516, /^The record had Nityānanda/]]);
/** The sentences of a line, with their spaces: a full stop closes one only before a capital, and not after an initial («B. V. Tīrtha»). */
export function sentences(line) {
  const r = []; let at = 0, deep = 0, quote = 0;
  for (let i = 0; i < line.length; i++) { const c = line[i]; if (c === "(") deep++; else if (c === ")") deep = Math.max(0, deep - 1); else if (c === "«") quote++; else if (c === "»") quote = Math.max(0, quote - 1);
    const end = (/[.!?]/.test(c) && !deep && !quote) || (c === ")" && !deep && !quote && (/[.!?]/.test(line[i - 1]) || /^\s+\(The record/.test(line.slice(i + 1))));
    if (end && /^\s+[\p{Lu}(«*]/u.test(line.slice(i + 1)) && !/(?:^|[\s(])(?:\p{Lu}|vol|pp?|vv?|St|no|cf|c|Dr|Śr[īi]|ed|ch)\.$/u.test(line.slice(at, i + 1))) { const sp = line.slice(i + 1).match(/^\s+/)[0]; r.push(line.slice(at, i + 1) + sp); at = i + 1 + sp.length; i = at - 1; } }
  if (at < line.length) r.push(line.slice(at)); return r;
}
if (file) {
  const rows = db.prepare("SELECT id,name,notes FROM persons WHERE notes <> '' ORDER BY id").all(); const res = [], left = []; let n = 0;
  for (const p of rows) {
    const cut = p.notes.lastIndexOf(LINKS); const body = cut < 0 ? p.notes : p.notes.slice(0, cut), links = cut < 0 ? "" : p.notes.slice(cut); if (body.includes(ABOUT)) continue;
    const moved = []; const lines = body.split("\n").map((line) => { const kept = sentences(line).filter((s) => { const h = HISTORY.some((r) => r.test(s.trim())) && !STAY.get(p.id)?.test(s.trim()); if (h) moved.push(s.trim().replace(/^\((.*)\)\.?$/s, "$1")); return !h; }).join(""); return kept === line ? line : kept.trimEnd(); });
    let rest = lines.join("\n"); rest = rest.replace(new RegExp(String.raw`\(Gauḍīya Sampradāya chart, ${DAY}\)`, "g"), "(Gauḍīya Sampradāya chart)").replace(new RegExp(String.raw`(own record) since ${DAY}`, "g"), "$1"); if (moved.length) rest = rest.replace(/\n{3,}/g, "\n\n").trim();
    if (!moved.length && rest === body) { if (/\brecord\b/i.test(body)) left.push([p.id, sentences(body).filter((s) => /\brecords?\b|\d\d-\d\d-20\d\d/i.test(s)).join(" | ").replace(/\n/g, "⏎")]); continue; }
    n += moved.length; const about = moved.length ? `${ABOUT}\n${moved.join("\n")}` : ""; const notes = [rest.trimEnd(), about, links].filter(Boolean).join("\n\n");
    res.push({ id: p.id, name: p.name, fields: { notes }, before: { notes: p.notes }, moved, empty: !rest.trim() });
    const more = sentences(rest).filter((s) => /\brecords?\b|\d\d-\d\d-20\d\d/i.test(s)); if (more.length) left.push([p.id, more.join(" | ").replace(/\n/g, "⏎")]);
  }
  fs.writeFileSync(out, JSON.stringify(res, null, 1)); console.log(res.length, "fichas,", n, "frases movidas;", res.filter((r) => r.empty).length, "se quedan sin más notas;", left.length, "aún nombran una ficha");
  if (show) { fs.writeFileSync(show, `${res.map((r) => r.moved.map((m) => `#${r.id} ${m}`).join("\n")).join("\n")}\n\n=== QUEDAN\n${left.map(([i, l]) => `#${i} ${l}`).join("\n")}`); }
}
