// Two readings of the same book, joined: the one of the workshop (with its signs) and, where a word of it is none, the one that the app
// had, if that one is a word and looks like it («Vishúu» ← «Vishnu», «couutry» ← «country»). Nothing is added nor taken away: word for
// word, inside the same pages. It was made for the Viṣṇu Purāṇa of Wilson (#6304): «Vishnu» was read 1.689 times by one and 777 by the
// other.   (28-12-2026)
//   node junta.mjs <folder> <record>     changes <folder>/<record>.json, after pone.mjs (the text of the app, only read)
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { corrector } from "./letras.mjs";

const c = corrector(), WORD = /[\p{L}\p{M}]+/gu;
const bare = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** how many letters are different */
function apart(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
/** The words of `now` that are none, by those of `was` in the same place: between two words that both have alike. */
export function joined(was, now, has = (w) => c.has(w)) {
  const A = [...was.matchAll(WORD)].map((m) => m[0]), B = [...now.matchAll(WORD)], a = A.map(bare), b = B.map((m) => bare(m[0])), at = new Map();
  a.forEach((w, i) => (at.has(w) ? at.get(w).push(i) : at.set(w, [i])));
  const put = new Map();
  let shift = 0; // where one goes in the other: it moves little by little
  for (let i = 0; i < b.length; i++) {
    const same = at.get(b[i])?.filter((k) => Math.abs(k - i - shift) < 60);
    if (same?.length && b[i].length > 2) shift = same.reduce((x, k) => (Math.abs(k - i - shift) < Math.abs(x - i - shift) ? k : x)) - i;
    const w = B[i][0];
    if (w.length < 3 || has(w)) continue;
    // the ones that could be it: those whose neighbour, before or after, is the same
    let best = null;
    for (let k = Math.max(0, i + shift - 25); k < Math.min(a.length, i + shift + 26); k++) {
      if (a[k].length < 3 || a[k] === b[i] || !has(A[k])) continue;
      const near = (a[k - 1] === b[i - 1] && i > 0 ? 1 : 0) + (a[k + 1] === b[i + 1] ? 1 : 0);
      if (!near) continue;
      const d = apart(a[k], b[i]) / Math.max(a[k].length, b[i].length);
      if (d <= 0.4 && (!best || d < best.d || (d === best.d && near > best.near))) best = { d, near, word: A[k] };
    }
    if (best) put.set(B[i].index, [w, best.word]);
  }
  return { text: now.replace(WORD, (w, i) => (put.has(i) ? put.get(i)[1] : w)), put: [...put.values()] };
}

const [dir, id] = process.argv.slice(2);
if (dir && id) {
  const file = path.join(dir, `${id}.json`), book = JSON.parse(fs.readFileSync(file, "utf8"));
  const db = new DatabaseSync(path.join(process.env.APPDATA, "com.whispers.biodata", "biodata.db"), { readOnly: true, timeout: 30000 });
  const was = db.prepare("SELECT heading, text FROM sections WHERE doc_id = ? ORDER BY ordinal").all(+id), by = new Map(was.map((s) => [s.heading, s.text])), times = new Map();
  let without = 0;
  for (const s of book.sections) {
    const old = by.get(s.heading);
    if (old === undefined) { without++; continue; }
    const r = joined(old, s.text);
    s.text = r.text;
    for (const p of r.put) times.set(p.join(" → "), (times.get(p.join(" → ")) ?? 0) + 1);
  }
  fs.writeFileSync(file, JSON.stringify(book, null, 1));
  const l = [...times].sort((x, y) => y[1] - x[1]);
  console.log(`#${id}: ${l.reduce((n, x) => n + x[1], 0)} palabras de ${book.sections.length} partes${without ? ` (${without} sin pareja en la app)` : ""}\n  más veces: ${l.slice(0, 40).map((x) => `${x[0]} ${x[1]}`).join(", ")}\n  sueltas: ${l.filter((x) => x[1] === 1).filter((_, i, a) => i % Math.ceil(a.length / 40) === 0).map((x) => x[0]).join(", ")}`);
}
