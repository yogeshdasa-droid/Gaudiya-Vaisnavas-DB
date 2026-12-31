// The four «4 Acaryas»: the text of the app, with its titles as in the table of contents, and its letters with marks from the deciphered PDF
//   node acaryas.mjs [--ver] id…      writes acaryas/app-<id>.json
import fs from "node:fs"; import { DatabaseSync } from "node:sqlite";
import { back as back0 } from "./runs2.mjs"; import { plain } from "./titulos.mjs"; import { HAND, COVER } from "./acaryas-mano.mjs";
import { corrector } from "file:///O:/Whispers/Bio-DataBase/scripts/datos/taller/letras.mjs";
const known = corrector();
// (in one font «Ś» and «Ī» come out as «N» and «A»)
const back = (w) => { const b = back0(w); return /[a-z]{2}/.test(b.replace(/k/g, "")) ? b : b.replace(/[k^]/g, "·"); };
const S = process.cwd() + "/", db = new DatabaseSync(process.env.APPDATA + "/com.whispers.biodata/biodata.db", { readOnly: true });
const LOST = new Set([6672, 6674]); // (their letters with marks are lost in the whole text)
const isPlain = (w) => /^[“‘"'(]*[A-Z][A-Z’'‘“”\-—–.,:;!?()]*$/.test(w) && /[AEIOUY]/.test(w) || /[a-z]{3}/.test(w) || /^[“‘(]?[\d.,–-]+[)”’.,;]*$/.test(w);
export const garbled = (w) => !isPlain(w) && !/[a-z]/.test(w) && w.length > 1 && /[$%&'()*+<=>@\\]|\d/.test(w) && back(w).replace(/[^A-Z·]/g, "").length >= w.length * 0.6 && /[A-Z]/.test(back(w));
// the titles of the contents: «Coming to Śrī Vraja-maṇḍala ......8»
export function contents(id) { const t = plain(id), a = t.search(/C ?ONTENTS/i), z = t.indexOf("\n", Math.max(...[...t.slice(a, a + 16000).matchAll(/\.{4,}\s*\d+/g)].map((m) => a + m.index))); return [...t.slice(a + 8, z).replace(/[#*]/g, "").replace(/\s+/g, " ").matchAll(/(.+?)\s*\.{3,}\s*(\d+)\s*/g)].map((m) => [m[1].trim().replace(/^~ /, ""), m[2]]); }
export function titles(id) {
  const t = plain(id), a = t.search(/C ?ONTENTS/i), z = t.indexOf("\n", Math.max(...[...t.slice(a, a + 16000).matchAll(/\.{4,}\s*\d+/g)].map((m) => a + m.index))), toc = t.slice(a + 8, z);
  return toc.replace(/[#*]/g, "").replace(/\s+/g, " ").split(/\s*\.{3,}\s*\d+\s*/).map((x) => x.trim().replace(/^~ /, "")).filter((x) => x.length > 3);
}
const normT = (s) => { const c = [], at = []; [...s].forEach((x, i) => { if (/[\p{L}\d]/u.test(x)) { c.push(x.charCodeAt(0) < 128 ? x.toUpperCase() : "·"); at.push(i); } }); return { c, at }; };
const SIGNS = /^[\d$%&'()*+,./:;<=>?@A-Z\x01-\x1f-]+$/;
function normS(line) { const c = [], at = [], up = [], all = [...line.matchAll(/\S+/g)], G = all.map((m) => garbled(m[0])); all.forEach((m, i) => { if (!G[i] && m[0].length < 5 && SIGNS.test(m[0]) && !/[AEIOU]/.test(m[0]) && (G[i - 1] && all[i - 1][0].length > 2 || G[i + 1] && all[i + 1][0].length > 2)) G[i] = true; }); for (const [mi, m] of all.entries()) { const g = G[mi], w = g ? back(m[0]) : m[0]; [...w].forEach((x, i) => { const k = x.charCodeAt(0) > 127; if (k && /[’‘“”—–…]/.test(x)) return; if (k || /[A-Za-z0-9]/.test(x)) { c.push(k ? "·" : x.toUpperCase()); at.push(m.index + i); up.push(g || !/[a-zāīūṛṣśṇṭḍḥṁṅñ]/.test(m[0][i])); } }); } return { c, at, up }; }
/** where T[a..b) ends in S, from each place of `from` */
function run(s, from, T, a, b) {
  let set = new Set(from);
  for (let k = a; k < b; k++) {
    const next = new Set();
    for (const p of set) for (let q = p; q <= p + 2; q++) {
      if (q > p && s.c[q - 1] !== "·") break;
      if (T[k] === "·") { if (s.c[q] === "·" && s.up[q]) next.add(q + 1); if (q === p) next.add(p); }
      else if (s.c[q] === T[k] && s.up[q]) next.add(q + 1);
    }
    set = next; if (!set.size) break;
  }
  return set;
}
function match(s, i, title) {
  const T = title.n, cuts = title.cuts, L = T.length; let best = -1;
  const go = (from, a, twice) => {
    if (a === L) { best = Math.max(best, ...from); return true; }
    for (const b of cuts) { if (b <= a) continue; const one = run(s, from, T, a, b); if (!one.size) continue; const two = run(s, one, T, a, b); if (two.size && go(two, b, true)) return true; }
    const rest = run(s, from, T, a, L); if (rest.size) { best = Math.max(best, ...rest); return true; }
    for (const b of cuts) { if (b <= a) continue; const one = run(s, from, T, a, b); if (one.size && b < L && go(one, b, twice)) return true; }
    return false;
  };
  return go(new Set([i]), 0, false) ? best : -1;
}
const prep = (t) => { const { c, at } = normT(t); const cuts = []; for (let k = 1; k < at.length; k++) if (/[\s—-]/.test(t.slice(at[k - 1] + 1, at[k]))) cuts.push(k); cuts.push(c.length); return { t, n: c, cuts: cuts.reverse() }; };
// ---- the letters with marks: the words of the app one beside another with the deciphered ones
const key = (w, lost) => (lost ? w.normalize("NFC").replace(/[^A-Za-z0-9]/g, "") : w.normalize("NFD").replace(/[^A-Za-z0-9]/g, "")).toLowerCase();
const words = (t) => [...t.matchAll(/[\p{L}\p{M}\d]+(?:[’'-](?=[\p{L}\d])[\p{L}\p{M}\d]+)*/gu)].map((m) => ({ w: m[0], i: m.index }));
/** pairs of equal words of both texts, by pieces: a run of 3 words that is only once in each, and what is around it */
function align(A, B) {
  const pair = new Int32Array(A.length).fill(-1), N = 3, idx = new Map();
  const g = (X, i) => X[i].k + " " + X[i + 1].k + " " + X[i + 2].k;
  for (let j = 0; j + N <= B.length; j++) { const k = g(B, j); idx.set(k, idx.has(k) ? [...idx.get(k), j] : [j]); }
  let last = 0;
  for (let i = 0; i + N <= A.length; i++) {
    const c = idx.get(g(A, i)); if (!c) continue;
    const j = c.includes(pair[i]) ? pair[i] : c.reduce((x, y) => Math.abs(y - last) < Math.abs(x - last) ? y : x);
    if (c.length > 1 && Math.abs(j - last) > 400) continue;
    for (let k = 0; k < N; k++) if (pair[i + k] < 0) pair[i + k] = j + k;
    last = j;
  }
  // (and the words beside, one by one)
  for (let i = 1; i < A.length; i++) if (pair[i] < 0 && pair[i - 1] >= 0 && B[pair[i - 1] + 1]?.k === A[i].k) pair[i] = pair[i - 1] + 1;
  for (let i = A.length - 2; i >= 0; i--) if (pair[i] < 0 && pair[i + 1] > 0 && B[pair[i + 1] - 1].k === A[i].k) pair[i] = pair[i + 1] - 1;
  return pair;
}
const vocab = new Map(); // word without its marks → with them, how many times (the four books)
for (const id of [6671, 6672, 6673, 6674]) for (const { w } of words(plain(id))) { if (/^\p{Lu}+$/u.test(w) && w.length > 1) continue; const k = w.replace(/[^\x00-\x7f]/g, ""); if (k === w && w.length < 3) continue; const m = vocab.get(k) ?? vocab.set(k, new Map()).get(k); m.set(w, (m.get(w) ?? 0) + 1); }
const top = (k) => { const m = [...(vocab.get(k) ?? [])].sort((a, b) => b[1] - a[1]); return m[0]; };
const marks = (w) => w.replace(/[\x00-\x7f’]/g, "").length;
const SUFFIX = /^(?:ing|ed|tion|tions|ment|ments|ance|ness|able|er|est|time|times|one|ble|cal|tures|fest|dental|dered|sures|phy|tees|ship|ally|ously|ences?|fication|science)$/;
/** the letters of the deciphered word, with the hyphens and the capitals of the one of the app */
function onto(a, b) { const x = [...b.replace(/[’'-]/g, "")]; let i = 0; return [...a.normalize("NFC")].map((c) => { if (/[’'-]/.test(c)) return c; const y = x[i++] ?? c; return /\p{Lu}/u.test(c) ? y.toUpperCase() : /\p{Ll}/u.test(c) ? y.toLowerCase() : y; }).join(""); }
/** «transcen-dental» → «transcendental» */
function joined(a, id) { const m = /^(\p{Ll}+|\p{Lu}\p{Ll}+)-(\p{Ll}+)(’s)?$/u.exec(a); if (!m || /[^\x00-\x7f]/.test(m[1] + m[2])) return null; const j = m[1] + m[2], l = j.toLowerCase(); if (known.has(l) <= 5) return null; return SUFFIX.test(m[2]) || known.has(m[1].toLowerCase()) < 3 || known.has(m[2]) < 3 || /^(?:con|com|re|per|pre|pro|inter|sur|tran|mani|sub|dis)$/.test(m[1].toLowerCase()) && known.has(l) > 20 ? j + (m[3] ?? "") : null; }
const report = { };
for (const id of process.argv.slice(2).filter((x) => /^\d+$/.test(x)).map(Number)) {
  const say = [], tt = titles(id).map(prep).filter((x) => x.n.length > 4), used = new Set(), left = [], fixes = new Map(), alone = new Map();
  const secs = db.prepare("select ordinal,heading,text from sections where doc_id=? order by ordinal").all(id).map((s) => ({ ...s, before: s.text }));
  const done = new Set();
  for (const s of secs) {
    for (const [o, a, b] of HAND[id] ?? []) if (o === s.ordinal || o === "*") { const m = typeof a === "string" ? (s.text.includes(a) ? { index: s.text.indexOf(a), 0: a } : null) : a.exec(s.text), i = m ? m.index : -1; if (i < 0 && o === "*") continue; done.add(a); if (i < 0) throw new Error(`${id} ${o}: «${a}» is not there`); s.text = s.text.slice(0, i) + b + s.text.slice(i + m[0].length); say.push(`${o} HAND ${b.slice(0, 160)}`); }
    { const ls = s.text.split("\n"), out = []; for (const l of ls) { let p = out.length - 1; while (p >= 0 && !out[p].trim()) p--; const wsP = p >= 0 ? out[p].trim().split(/\s+/) : [], first = l.trim().split(/\s+/)[0] ?? ""; if (p >= 0 && !out[p].startsWith("#") && l.trim() && garbled(first) && first.length > 6 && wsP.every((w) => garbled(w) || SIGNS.test(w)) ) { out.length = p + 1; out[p] += " " + l.trim(); } else out.push(l); } s.text = out.join("\n"); }
    s.text = s.text.replace(/\s*@@(.+?)@@\s*/g, (_, x) => { used.add(tt.find((q) => q.t.toLowerCase() === x.toLowerCase())?.t); return "\n\n### " + x + "\n\n"; });
    s.text = s.text.split("\n").map((l, li) => {
      if (l.startsWith("### ") && !l.split(/\s+/).some(garbled)) return l;
      const lead = /^#+ /.exec(l)?.[0] ?? ""; let line = l.slice(lead.length), out = "", pos = 0;
      if (/\.{5}/.test(line)) return l; // (the contents itself)
      const n = normS(line); let k = 0;
      while (k < n.c.length) {
        const start = n.at[k], first = k === 0 || /\s/.test(line[start - 1] ?? " ") || /\s\W+$/.test(line.slice(Math.max(0, start - 4), start));
        if (!first || !n.up[k] || !n.up[k + 1]) { k++; continue; }
        let win = -1, wt; for (const t of tt) { const e = match(n, k, t); if (e > win || (e === win && e > 0 && t.n.length > wt.n.length)) { win = e; wt = t; } }
        if (win < 0) { k++; continue; }
        let end = n.at[win - 1] + 1; while (end < line.length && !/\s/.test(line[end])) end++;
        // (a title of one word that is an ordinary word of a line in capitals is no title)
        out += line.slice(pos, start).replace(/[“‘"'(]+$/, "").trimEnd() + (out || line.slice(pos, start).trim() ? "\n\n" : "") + "### " + wt.t + "\n\n"; used.add(wt.t); say.push(`${s.ordinal}:${li} ${wt.t}`);
        pos = end; k = win; while (k < n.at.length && n.at[k] < end) k++;
      }
      if (!out) return l;
      const rest = line.slice(pos).trimStart();
      return (out + rest).trimEnd().replace(/\n{3,}/g, "\n\n");
    }).join("\n");
  }
  for (const [, a] of HAND[id] ?? []) if (!done.has(a)) console.log("!!", id, "not found:", String(a).slice(0, 90));
  // the marks
  const lost = LOST.has(id), B = words(plain(id)).map((x) => ({ ...x, k: key(x.w, lost) })), A = [];
  secs.forEach((s, si) => { for (const x of words(s.text)) A.push({ ...x, si, k: key(x.w, lost) }); });
  const pair = align(A, B); let same = 0, changed = 0, byVocab = 0;
  const put = secs.map(() => []);
  const title = (a) => secs[a.si].text.lastIndexOf("### ", a.i) > secs[a.si].text.lastIndexOf("\n", a.i);
  const text = plain(id), skip = new Set(); let gaps = 0;
  // («BrahmaMadhva-Gauya-Vaiavas», «Surya- kua»: words that are joined or cut in another place)
  for (let i = 0; i < A.length; i++) {
    if (pair[i] >= 0) continue; let e = i; while (e < A.length && pair[e] < 0) e++;
    if (i && e < A.length && e - i < 9 && A[i].si === A[e - 1].si && !title(A[i])) { const j1 = pair[i - 1] + 1, j2 = pair[e]; if (j2 > j1 && j2 - j1 < 9 && A.slice(i, e).map((x) => x.k).join("") === B.slice(j1, j2).map((x) => x.k).join("")) {
      const from = A[i].i, to = A[e - 1].i + A[e - 1].w.length, was = secs[A[i].si].text.slice(from, to), now = text.slice(B[j1].i, B[j2 - 1].i + B[j2 - 1].w.length).replace(/\s+/g, " ").replace(/(\p{L})- (?=\p{L})/gu, "$1-");
      if (!/[#*\n]/.test(was + now) && (lost || marks(now) > marks(was))) { put[A[i].si].push([from, to - from, now]); gaps++; const q = `GAP ${was} → ${now}`; alone.set(q, (alone.get(q) ?? 0) + 1); for (let k = i; k < e; k++) skip.add(k); }
    } }
    i = e;
  }
  A.forEach((a, i) => {
    let to = null; const j = pair[i];
    if (skip.has(i) || title(a) || garbled(a.w) || !a.w.replace(/[^\x00-\x7f]/g, "")) return;
    const fix = a.w.replace(/jṣ/g, "jñ").replace(/ṣ(?=[cj])/g, "ñ").replace(/ã/g, "ā");
    if (j >= 0 && B[j].k === a.k) {
      const b = B[j].w; same++;
      if (lost) to = /^[^\p{Ll}]+$/u.test(b) && /[a-z]/.test(a.w) ? null : b;
      else if (!(/^\P{Ll}+$/u.test(b) && /\p{Ll}/u.test(a.w)) && marks(b) >= marks(fix)) to = onto(fix, b);
      if (to && lost && (a.w.match(/-/g) ?? []).length > (b.match(/-/g) ?? []).length) { const q = `HYPHEN ${a.w} → ${b}`; alone.set(q, (alone.get(q) ?? 0) + 1); }
    } else if (lost && a.w.length < 2) to = a.w === "r" ? "Śrī" : null;
    else if (lost && (a.w.length < 3 || known.has(a.w.toLowerCase()) > 20 && (top(a.w)?.[1] ?? 0) < 4)) to = a.w === "o" ? "oṁ" : null; else if (lost) { const v = top(a.w.replace(/[^\x00-\x7f]/g, "")); if (v && v[0] !== a.w) { to = v[0]; byVocab++; const q = `${a.w} → ${to}`; alone.set(q, (alone.get(q) ?? 0) + 1); } else if (!v) left.push(a.w); }
    else to = fix;
    if (!lost) to = joined(to ?? fix, id) ?? to ?? fix;
    if (to === a.w) to = null;
    if (to && !lost) { const q = `${a.w} → ${to}`; fixes.set(q, (fixes.get(q) ?? 0) + 1); }
    if (to) { changed++; put[a.si].push([a.i, a.w.length, to]); }
  });
  secs.forEach((s, si) => { let t = s.text; for (const [i, len, to] of put[si].sort((a, b) => b[0] - a[0])) t = t.slice(0, i) + to + t.slice(i + len); s.text = t; });
  if (lost) for (const s of secs) s.text = s.text.replace(/(\S)--(?=\S)/g, "$1—");
  let whole = secs.map((s) => s.text).join("\n\n").replace(/(\p{L}{2,})- ?\n\n(\p{Ll}{3,})/gu, (m, a, b) => { const j = joined(a + "-" + b, id); if (j) say.push("page: " + j); return j ?? m; });
  // the cover (with the prayers that follow it) and the contents, in order
  for (const q of tt) if (!used.has(q.t)) { const flat = (x) => x.toLowerCase().replace(/[^\p{L}\p{M}\d]/gu, "");
    for (const m of whole.matchAll(/::: verse\n([^]*?)\n:::/g)) { const one = flat(m[1]) === flat(q.t), first = !one && flat(m[1].split("\n")[0]) === flat(q.t); if (!one && !first) continue; whole = whole.slice(0, m.index) + "### " + q.t + (first ? "\n\n::: verse\n" + m[1].split("\n").slice(1).join("\n") + "\n:::" : "") + whole.slice(m.index + m[0].length); used.add(q.t); say.push("verse: " + q.t); break; } }
  whole = whole.replace(/^## XXyyW$/gm, "\\* \\* \\*").replace(/`(?=\p{L})/gu, "‘").replace(/(^|\s)\((\d{1,2})\)(?=[\p{L}“"])/gmu, "$1($2) ");
  const at0 = whole.search(/^### An Offering$/m); if (at0 < 0) throw new Error(id + ": where does it begin?");
  const dec = text.slice(0, text.search(/C ?ONTENTS/i)), from = (lost ? dec : secs[0].text), k0 = from.search(/ISBN 978|First Edition Printing/), cover = from.slice(k0).trim();
  const parts = [{ heading: "Cover", text: COVER[id] + "\n\n" + cover }, { heading: "Contents", text: "## Contents\n\n" + contents(id).map(([a, b]) => `${a} ..... ${b}`).join("\n\n") }];
  const body = whole.slice(at0);
  for (const p of body.split(/^(?=### )/m)) { const m = /^### (.+)\n*/.exec(p); if (!m) { if (p.trim()) parts.push({ heading: "An Offering", text: p.trim() }); continue; } const rest = p.slice(m[0].length).trim(); parts.push({ heading: m[1], text: `## ${m[1]}` + (rest ? "\n\n" + rest : "") }); }
  // the poem at the end: each verse in its four lines (12 syllables in one book, 11 in the other)
  const poem = { 6672: 11, 6674: 12 }[id];
  if (poem) { const p = parts.at(-1); p.text = p.text.replace(/(Śrīdhara Gosvāmī Mahārāja) (?=\p{Ll})/u, "$1\n\n").replace(/((?:^|[.”"’)] |Mahārāja |\n))(\p{Ll}[^.”"\n()]*?) ?\((\d{1,2})\)/gmu, (_, b, v, n) => {
    const lines = [""]; let k = 0; for (const w of v.replace(/,(?=\s)/g, "").trim().split(/(?<=[\s-])/)) { const s = (w.toLowerCase().match(/ai|au|[aāiīuūṛṝeo]/g) ?? []).length; if (k >= poem && lines.length < 4) { lines.push(""); k = 0; } lines[lines.length - 1] += w; k += s; }
    return b.trimEnd() + "\n\n::: verse\n" + lines.map((l) => l.trim()).join("\n") + ` (${n})\n:::\n\n`; }).replace(/\n{3,}/g, "\n\n").replace(/(?<=:::\n\n) +/g, "").trim(); }
  const still = secs.flatMap((s) => s.text.split("\n").flatMap((l, i) => l.split(/\s+/).filter((w) => garbled(w) && !/^[“‘(]*\*/.test(w)).map((w) => `${s.ordinal}:${i} ${w.slice(0, 60)} (${back(w).slice(0, 60)})`)));
  console.log(`\n===== ${id}: ${secs.length} parts; ${say.length} titles put, ${tt.length} in the contents, not used: ${tt.filter((t) => !used.has(t.t)).length}; ${parts.length} parts now; gaps ${gaps}; words ${A.length}, with their marks ${changed} (by themselves ${byVocab}), without pair ${[...pair].filter((x) => x < 0).length}`);
  fs.writeFileSync(S + `acaryas/informe-${id}.txt`, ["TITLES", ...say, "", "NOT USED", ...tt.filter((t) => !used.has(t.t)).map((t) => t.t), "", "STILL GARBLED", ...still, "", "CHANGES", ...[...fixes].sort((a, b) => b[1] - a[1]).map(([k, n]) => n + " " + k), "", "ALONE", ...[...alone].sort((a, b) => b[1] - a[1]).map(([k, n]) => n + " " + k), "", "UNKNOWN", [...new Set(left)].join(" ")].join("\n"));
  fs.writeFileSync(S + `acaryas/app-${id}.json`, JSON.stringify({ sections: parts }));
}
