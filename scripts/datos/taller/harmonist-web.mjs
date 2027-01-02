// The text of The Harmonist from bhaktinotes.org (June 1927 – December 1934), that is corrected and has its verses in letters with their signs, in
// the place of what was read from the photo. Ours is the control: a passage that the web does not have stays as it is here.   (1-1-2027)
//   node harmonist-web.mjs --baja                    the articles, by the API of the site → harmonist\web\posts-N.json
//   node harmonist-web.mjs <cut folder> <out folder> [--solo=27-,31-01] [--ver]
import fs from "node:fs";
import path from "node:path";
import { DIR, known } from "./harmonist-paginas.mjs";
import { fold } from "./letras.mjs";

const WEB = path.join(DIR, "web"), API = "https://bhaktinotes.org/wp-json/wp/v2/", o = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3), SEE = process.argv.includes("--ver");
const MONTHS = "january february march april may june july august september october november december".split(" ");

async function download() {
  fs.mkdirSync(WEB, { recursive: true });
  const cats = await (await fetch(API + "categories?per_page=100")).json(), home = cats.find((c) => c.slug === "harmonist").id, ids = cats.filter((c) => c.parent === home).map((c) => c.id);
  fs.writeFileSync(path.join(WEB, "categorias.json"), JSON.stringify(cats));
  for (let n = 1, all = 1; n <= all; n++) {
    const r = await fetch(`${API}posts?per_page=100&page=${n}&orderby=id&order=asc&categories=${ids}&_fields=id,slug,link,title,categories,content`);
    if (!r.ok) throw new Error(`página ${n}: ${r.status}`);
    all = +r.headers.get("x-wp-totalpages");
    fs.writeFileSync(path.join(WEB, `posts-${n}.json`), await r.text());
    await new Promise((s) => setTimeout(s, 1000));
  }
}

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", mdash: "—", ndash: "–", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”" };
const entities = (t) => t.replace(/&#x([\da-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&(\w+);/g, (m, n) => ENT[n] ?? m);
/** the HTML of an article → its paragraphs, as the app writes them (*italics*, **bold**, two spaces at the end of a line of a verse) */
export function paragraphs(html) {
  const mark = (t, tag, m) => t.replace(new RegExp(`<(${tag})(?:\\s[^>]*)?>([\\s\\S]*?)</\\1>`, "gi"), (_, __, x) => { const [, a, b, c] = /^(\s*)([\s\S]*?)(\s*)$/.exec(x); return b.replace(/<[^>]*>|&nbsp;/g, "").trim() ? a + b.split(/(<br\s*\/?>\s*|<\/?(?:p|div)[^>]*>)/i).map((p, i) => (i % 2 || !p.replace(/<[^>]*>/g, "").trim() ? p : p.replace(/^(\s*)([\s\S]*?)(\s*)$/, `$1${m}$2${m}$3`))).join("") + c : x; });
  let t = html.replace(/\[\/?et_pb_[^\]]*\]/g, "").replace(/<span class="vnum">\s*([\d–-]+)[\s.,]*<\/span>\s*/gi, "$1. ").replace(/<!--[\s\S]*?-->|<(script|style)[\s\S]*?<\/\1>|<img[^>]*>/gi, "").replace(/<\/?span[^>]*>/gi, "");
  t = mark(mark(t, "strong|b", "\u0002"), "em|i", "\u0001");
  t = t.replace(/\r?\n/g, " ").replace(/<br\s*\/?>/gi, "\n").replace(/<li[^>]*>/gi, "\n\n- ").replace(/<\/?(?:p|div|h\d|ul|ol|li|blockquote|hr|center|table|tr)[^>]*>/gi, "\n\n").replace(/<[^>]+>/g, "");
  return entities(t).replace(/[ \t\u00a0]+/g, " ").split(/\n\s*\n/).map((p) => p.split("\n").map((l) => l.trim()).filter(Boolean).join("  \n")
    .replace(/\u0001{2,}|\u0002{2,}/g, "").replace(/\u0002\u0001|\u0001\u0002/g, "\u0002").replace(/\*/g, "＊").replace(/\u0002/g, "**").replace(/\u0001/g, "*")
    .replace(/(?<=[\p{L}\p{N}’”)*]) +(?=[,;:!?](?:\s|$))/gu, "").replace(/([[(]) +(?=\S)/g, "$1").replace(/(\S) +([\])])/g, "$1$2").replace(/_{2,}/g, "").replace(/\u00ad/g, "")
    .replace(/^[*([ ]*to be continued[*.)\] ]*$/i, "*(To be continued)*").trim()).filter((p) => /[\p{L}\p{N}]/u.test(p));
}

const key = (w) => fold(w).replace(/[^a-z0-9]/g, "");
/** the words of some paragraphs: [{ k, p (paragraph), at, to }] */
const wordsOf = (ps) => ps.flatMap((t, p) => [...t.matchAll(/[\p{L}\p{N}\p{M}]+(?:['’][\p{L}]+)*/gu)].map((m) => ({ k: key(m[0]), w: m[0], p, at: m.index, to: m.index + m[0].length })).filter((x) => x.k));
/** which word of b is each word of a: first the runs of words that are only once in both, in order; then, between them, the rest */
export function align(a, b) {
  const to = new Int32Array(a.length).fill(-1);
  const plain = (a0, a1, b0, b1) => {
    const n = a1 - a0, m = b1 - b0;
    if (!n || !m || n * m > 4e6) return;
    const d = new Uint16Array((n + 1) * (m + 1)), W = m + 1;
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) d[i * W + j] = a[a0 + i].k === b[b0 + j].k ? d[(i + 1) * W + j + 1] + 1 : Math.max(d[(i + 1) * W + j], d[i * W + j + 1]);
    for (let i = 0, j = 0; i < n && j < m; ) if (a[a0 + i].k === b[b0 + j].k) to[a0 + i++] = b0 + j++; else if (d[(i + 1) * W + j] >= d[i * W + j + 1]) i++; else j++;
  };
  const go = (a0, a1, b0, b1, run) => {
    if (a0 >= a1 || b0 >= b1) return;
    if ((a1 - a0) * (b1 - b0) < 60000 || !run) return plain(a0, a1, b0, b1);
    const once = (x, i0, i1) => { const s = new Map(); for (let i = i0; i + run <= i1; i++) { let k = ""; for (let j = 0; j < run; j++) k += x[i + j].k + " "; s.set(k, s.has(k) ? -1 : i); } return s; };
    const B = once(b, b0, b1), pairs = [...once(a, a0, a1)].filter(([k, i]) => i >= 0 && (B.get(k) ?? -1) >= 0).map(([k, i]) => [i, B.get(k)]).sort((x, y) => x[0] - y[0]);
    // the longest row of them that goes forward in both
    const tails = [], from = pairs.map(() => -1);
    pairs.forEach(([, j], n) => { let l = 0, r = tails.length; while (l < r) { const m = (l + r) >> 1; if (pairs[tails[m]][1] < j) l = m + 1; else r = m; } from[n] = l ? tails[l - 1] : -1; tails[l] = n; });
    const row = []; for (let n = tails.at(-1) ?? -1; n >= 0; n = from[n]) row.push(pairs[n]);
    row.reverse();
    if (!row.length) return go(a0, a1, b0, b1, run - 1);
    let x = a0, y = b0;
    for (const [i, j] of row) { if (i < x || j < y) continue; go(x, i, y, j, run - 1); for (let k = 0; k < run; k++) to[i + k] = j + k; x = i + run; y = j + run; }
    go(x, a1, y, b1, run - 1);
  };
  go(0, a.length, 0, b.length, 4);
  return to;
}

export function articles() {
  const cats = new Map(JSON.parse(fs.readFileSync(path.join(WEB, "categorias.json"), "utf8")).map((c) => [c.id, c.slug]));
  return fs.readdirSync(WEB).filter((f) => /^posts-\d+\.json$/.test(f)).sort().flatMap((f) => JSON.parse(fs.readFileSync(path.join(WEB, f), "utf8"))).map((p) => {
    const slug = p.categories.map((c) => cats.get(c)).find((s) => /\d{4}$/.test(s ?? "")) ?? "", ps = paragraphs(p.content.rendered);
    return { id: p.id, slug, title: entities(p.title.rendered), when: +slug.slice(-4) * 12 + MONTHS.findIndex((m) => slug.startsWith(m)) + 1, ps, words: wordsOf(ps) };
  });
}

/** the issue of each article of the web: the one of its month whose words it has */
function byIssue(files, arts) {
  const bag = files.map((x) => ({ ...x, set: new Set(x.A.map((w) => w.k).filter((k) => k.length > 6)) })), sums = new Map();
  for (const a of arts) for (const x of bag) {
    if (Math.abs(x.when - a.when) > 1) continue;
    const rare = a.words.filter((w) => w.k.length > 6), k = a.slug + " " + x.no;
    sums.set(k, (sums.get(k) ?? 0) + rare.filter((w) => x.set.has(w.k)).length);
  }
  const of = new Map();
  for (const a of arts) if (!of.has(a.slug)) of.set(a.slug, [...sums].filter(([k]) => k.startsWith(a.slug + " ")).sort((p, q) => q[1] - p[1])[0]?.[0].split(" ")[1]);
  return of;
}
const good = (ws) => { const t = ws.filter((w) => w.w.length > 2); return t.length ? t.filter((w) => known(w.w) > 20).length / t.length : 0; };
const q = (a, k) => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * k)];

const threes = (ws) => ws.slice(2).map((_, i) => ws[i].k + " " + ws[i + 1].k + " " + ws[i + 2].k);
/** written by hand from the photo, with its two titles */
const OURS = /^Prayer, and Pure Service/;
/** an issue, with the text of the web: its sections, and what is to be looked at */
export function merge(file, arts) {
  const secs = file.d.sections, out = secs.map(() => []), notes = [], A = file.A, cover = new Uint8Array(A.length), last = A.length;
  const main = new Map();
  for (const a of arts) {
    const to = align(A, a.words), on = [...to.keys()].filter((i) => to[i] >= 0);
    // (a word that is alike by chance, far from the others, says nothing)
    const sure = on.filter((i, n) => { let c = 0; for (let k = n - 1; k >= 0 && i - on[k] < 16; k--) c++; for (let k = n + 1; k < on.length && on[k] - i < 16; k++) c++; return c > 6; });
    if (sure.length < Math.min(20, a.words.length * 0.3)) { notes.push(`SIN SITIO «${a.title}» (${a.words.length} palabras)`); continue; }
    const at = a.ps.map(() => []), size = a.ps.map(() => 0);
    for (const w of a.words) size[w.p]++;
    for (const i of sure) at[a.words[to[i]].p].push(i), (cover[i] = 1);
    // where each paragraph goes: after the one before it, and never back
    let pos = -1, sec = null;
    const place = at.map((is, p) => {
      if (is.length < Math.max(2, size[p] * 0.25)) return null;
      const n = new Map(); for (const i of is) n.set(A[i].s, (n.get(A[i].s) ?? 0) + 1);
      return { s: [...n].sort((x, y) => y[1] - x[1])[0][0], i: q(is, 0.5) };
    });
    const first = place.find(Boolean) ?? { s: A[sure[0]].s, i: sure[0] };
    a.ps.forEach((text, p) => {
      const x = place[p];
      if (x && x.i >= pos) (pos = x.i), (sec = x.s);
      if (sec === null) (sec = first.s), (pos = first.i - 0.5);
      pos += 0.0001;
      out[sec].push({ at: pos, text, web: a, n: size[p] });
    });
    const where = new Map(); for (const i of sure) where.set(A[i].s, (where.get(A[i].s) ?? 0) + 1);
    const [s, n] = [...where].sort((x, y) => y[1] - x[1])[0];
    (main.get(s) ?? main.set(s, []).get(s)).push({ a, n, from: q(sure, 0.02), score: n / a.words.length });
  }
  for (const [s, l] of main) if (l.length > 1) for (const x of l.sort((x, y) => x.from - y.from)) notes.push(`JUNTOS en «${secs[s].heading}»: «${x.a.title}» (${x.a.words.length}) ${(x.from - A.findIndex((w) => w.s === s))}: ${A.slice(x.from, x.from + 9).map((w) => w.w).join(" ")}`);
  // what is only here: what the web does not say anywhere in the issue (our columns are mixed in some page, and then it seems to be missing)
  const said = new Set(arts.flatMap((a) => threes(a.words))), here = (ws) => { const t = threes(ws); return t.length ? t.filter((k) => said.has(k)).length / t.length : 0; };
  let kept = 0;
  const sections = secs.map((sec, s) => {
    if (!out[s].length || OURS.test(sec.heading)) return sec;
    const mine = A.map((w, i) => ({ ...w, i })).filter((w) => w.s === s), ps = new Map();
    for (const w of mine) (ps.get(w.p) ?? ps.set(w.p, []).get(w.p)).push(w);
    const text = sec.text.split(/\n\n+/);
    // (what is surely only here: a whole paragraph, or a long piece of one; and then the small ones that are beside it)
    const found = [], order = [...ps];
    order.forEach(([p, ws], n) => {
      for (let i = 0; i < ws.length; i++) {
        if (cover[ws[i].i]) continue;
        // (one or two words that are alike by chance do not cut it)
        let j = i; for (let k = i + 1, c = 0; k < ws.length; k++) { c = cover[ws[k].i] ? c + 1 : 0; if (c > 2) break; if (!c) j = k; }
        const run = ws.slice(i, j + 1), whole = run.length > ws.length * 0.8;
        i = j;
        if (run.length < 6) continue;
        found.push({ n, p, run, whole, at: run[0].i, sure: here(run) < 0.1 && (whole ? run.length > 9 && good(run) >= 0.88 && run.filter((w) => /^\p{Lu}{3,}$/u.test(w.w)).length < run.length * 0.15 : run.length > 24 && good(run) > 0.8), near: here(run) < 0.3 && good(run) > 0.7 });
      }
    });
    for (let again = true; again; ) { again = false; for (const f of found) if (!f.sure && f.near && f.whole && [f.n - 1, f.n + 1].some((n) => found.some((x) => x.sure && x.n === n && x.run.length > 9))) again = f.sure = true; }
    for (const f of found.filter((x) => x.sure)) {
      const piece = f.whole ? text[f.p] : text[f.p].slice(f.run[0].at, f.run.at(-1).to).trim();
      kept++;
      out[s].push({ at: f.at, text: learned(piece) });
      notes.push(`NUESTRO «${sec.heading}» (${f.run.length}; ${here(f.run).toFixed(2)}): ${piece.slice(0, 200).replace(/\s*\n/g, " / ")}`);
    }
    return { heading: sec.heading, text: out[s].sort((x, y) => x.at - y.at).map((x) => x.text).join("\n\n"), web: true };
  });
  const first = sections[0];
  sections[0] = { heading: first.heading, text: first.text + "\n\n*Text of the articles: bhaktinotes.org, compared with the printed pages. What is not there (notices and news of the Math) was read from the photo.*" };
  return { sections, notes, kept, seen: cover.reduce((n, x) => n + x, 0) / last };
}

// ---- what is only from the photo: the slips corrected by eye (harmonist-ojo.txt), and the words that are always read wrong in the same way, learned
// from the articles that are in both places (aprendido.json, by harmonist-aprende.mjs)
const EYE = new Map();
{
  let at = null;
  for (const l of fs.readFileSync(new URL("harmonist-ojo.txt", import.meta.url), "utf8").split(/\r?\n/)) {
    if (l.startsWith("## ")) { const [no, title] = l.slice(3).split(" | "); at = { title, ops: [] }; (EYE.get(no) ?? EYE.set(no, []).get(no)).push(at); }
    else if (/^@ /.test(l)) at.ops.push({ whole: fs.readFileSync(new URL(`harmonist-a-mano/${l.slice(2).trim()}`, import.meta.url), "utf8").replace(/\r/g, "").trim() });
    else if (/^[=<>] /.test(l)) { const [was, is = ""] = l.slice(2).split(/ => ?/), ln = (x) => x.replace(/ ?\/\/ ?/g, "\n\n").replace(/(?<!\n) \/ /g, "  \n"); at.ops.push({ op: l[0], was: ln(was), is: ln(is), line: l }); }
  }
}
const LEARNED = new Map(Object.entries(fs.existsSync(path.join(WEB, "aprendido.json")) ? JSON.parse(fs.readFileSync(path.join(WEB, "aprendido.json"), "utf8")) : {}));
// (they are words by themselves, or of another language, or were joined by the web)
for (const w of ["trident", "ant", "und", "cf", "wp", "krishnachaitanya", "radhagovinda", "radhakrishna", "sriguru", "chitra", "ganda", "wellbeing", "wellknown", "allpervasive", "crestjewel"]) LEARNED.delete(w);
let taught = 0;
export const learned = (t) => t.replace(/[\p{L}\p{M}]+(?:['’]\p{L}+)*/gu, (w) => {
  const is = LEARNED.get(w.toLowerCase());
  if (!is || (w.length > 1 && w === w.toUpperCase())) return w;
  taught++;
  return /^\p{Lu}/u.test(w) || /^i\b/.test(is) ? is[0].toUpperCase() + is.slice(1) : is.replace(/\bi\b/g, "I");
});
/** the text of an issue that comes from the photo, finished: what was corrected by eye and what was learned */
export function finish(no, sections) {
  const notes = [];
  for (const e of EYE.get(no) ?? []) {
    const s = sections.find((x) => x.heading.startsWith(e.title));
    if (!s) { notes.push(`OJO: no hay «${e.title}»`); continue; }
    for (const { op, was, is, line, whole } of e.ops) {
      if (whole) { s.text = whole; s.hand = true; continue; }
      const k = op === ">" ? s.text.lastIndexOf(was) : s.text.indexOf(was);
      if (k < 0) notes.push(`OJO «${e.title}» no dice: ${line.slice(0, 90)}`);
      else s.text = (op === "<" ? is + s.text.slice(k + was.length) : op === ">" ? s.text.slice(0, k) + is : s.text.slice(0, k) + is + s.text.slice(k + was.length)).trim();
    }
  }
  return { notes, sections: sections.map((s, k) => (!k || s.web || s.hand || /\(in (?:German|Sanskrit)/.test(s.heading) ? s : { ...s, text: learned(s.text) })) };
}

const [from, to] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
if (process.argv.includes("--baja")) await download();
else if (from && process.argv[1].endsWith("harmonist-web.mjs")) {
  const only = o("solo")?.split(","), arts = articles().filter((a) => a.ps.length);
  const files = fs.readdirSync(from).filter((f) => /^(?:2[5-9]|3[0-4])-.*\.json$/.test(f)).sort().map((f) => {
    const d = JSON.parse(fs.readFileSync(path.join(from, f), "utf8")), [y, m] = d.date.split("-").map(Number);
    return { f, no: f.slice(0, -5), d, when: y * 12 + m, A: d.sections.flatMap((s, k) => (k ? wordsOf(s.text.split(/\n\n+/)).map((w) => ({ ...w, s: k })) : [])) };
  });
  const of = byIssue(files, arts);
  let n = 0, put = 0, alone = 0;
  if (to) fs.mkdirSync(to, { recursive: true });
  for (const x of files) {
    if (only && !only.some((k) => x.f.startsWith(k))) continue;
    const mine = arts.filter((a) => of.get(a.slug) === x.no);
    const save = (sections) => { if (to && !SEE) fs.writeFileSync(path.join(to, x.f), JSON.stringify({ ...x.d, sections: sections.map(({ heading, text, web }) => ({ heading, text, ...(web ? { web } : {}) })) }, null, 1)); };
    if (!mine.length) { const r = finish(x.no, x.d.sections); alone++; console.log(`${x.no}: no está en la web${r.notes.length ? "\n   " + r.notes.join("\n   ") : ""}`); save(r.sections); continue; }
    const r = merge(x, mine), done = finish(x.no, r.sections), web = r.sections.filter((s) => s.web).length;
    n++, (put += web);
    console.log(`${x.no} ← ${mine[0].slug}: ${web}/${r.sections.length - 1} de la web (${mine.length} suyos), ${Math.round(r.seen * 100)}% visto${r.notes.length ? "\n   " + r.notes.join("\n   ") : ""}`);
    if (done.notes.length) console.log("   " + done.notes.join("\n   "));
    save(done.sections);
  }
  console.log(`${n} números, ${put} artículos con el texto de la web; ${alone} números solo de la foto; ${taught} palabras que se leen siempre mal, corregidas`);
}
