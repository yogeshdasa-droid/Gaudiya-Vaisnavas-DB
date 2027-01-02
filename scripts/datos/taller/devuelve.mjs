// The lines that the workshop took for a running title and were not («Hare Krishna Mantra. This chanting will…»): forma.mjs looked only at how they
// begin, and 120 books lost some at the top or at the foot of a page. Here they go back into the text that the app has now, each in its place.   (1-1-2027)
//   node devuelve.mjs <library.db> <texts with the old rule> <texts with the new one> <folder> [id,id] [--ver]
// The two texts of a book (pone.mjs, with forma.mjs as it was and as it is) say what is missing and between which words; it goes in only where the
// app has those same words, one after the other. Writes <folder>/<id>.json for ../ocr/pdfjs/cargar-uno.mjs, and <folder>/lineas.txt, to be looked at.
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fold } from "./letras.mjs";

const [file, before, now, out, ids] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
if (!out) throw new Error("node devuelve.mjs <biblioteca.db> <antes> <ahora> <carpeta> [ficha,ficha]");
fs.mkdirSync(out, { recursive: true });
const db = new DatabaseSync(file, { readOnly: true, timeout: 30000 });
const WORD = /[\p{L}\p{M}\p{N}]+(?:[-’'][\p{L}\p{M}\p{N}]+)*/gu;
/** the words of a text, with where they are: [{ k: folded, a, b }] */
const wordsOf = (t) => [...t.matchAll(WORD)].map((m) => ({ k: fold(m[0]).replace(/[^a-z0-9]/g, "") || m[0], a: m.index, b: m.index + m[0].length }));
const same = (x, i, y, j, n) => { for (let q = 0; q < n; q++) if (!x[i + q] || !y[j + q] || x[i + q].k !== y[j + q].k) return false; return true; };
const JOIN = "\n\u0001\n"; // between two sections
const join = (sections) => sections.map((s) => s.text).join(JOIN);

/** what the new text has and the old one has not: [{ i, n, j, m }], n words of the old one from i are m words of the new one from j */
function changes(x, y) {
  const list = [];
  let i = 0, j = 0;
  while (i < x.length && j < y.length) {
    if (x[i].k === y[j].k) { i++; j++; continue; }
    let best = null;
    for (let sum = 1; sum < 260 && !best; sum++) for (let n = 0; n <= Math.min(sum, 60); n++) { const m = sum - n; if (same(x, i + n, y, j + m, 5)) { best = { n, m }; break; } }
    if (!best) return { list, lost: [i, j] };
    list.push({ i, n: best.n, j, m: best.m });
    i += best.n; j += best.m;
  }
  return { list, lost: null };
}

// ---- what is a running title after all, and stays out
const SAYS = /(?:\b(?:said|uv[aā]ca|dijo)\b[^\p{L}]*|continued[,. ]*\)\W*|^\W*(?:chapter|section|canto|appendix|act|translation|founder)\b[^\]]*)$/iu;
const HEAD = /\b(?:PAR[VY]A|PUR[ĀA][NṆ]A?M?)\b[.,:]*\s*[\dIl/Ī]+\W*$|V ?ISHNU PUR|GARUDA PUR|^\W*\d{1,4}\s*[|•+]\s*(?:ŚRĪ|Śrī)|[•|]\s*\d{1,4}\W*$|\[PART ON|^\W{0,4}[\p{L}' ]*[IH]APTER FIVE\]|^\W*\d{3,4}\s+(?:Padma|Skanda|Śiva) Pur|Cap[ií]tulo \d+ ~|EXTRACT FROM THE MAH|^\d{1,4} Ujjvala|^Teachings to .* [\dI]+$|^(?:Killing|The Killing|Prayers|Deliverance) .* \d{2,3}$/u;
/** the books in which every page has a title of its own at its head, and how they are */
const EACH = { 6625: /^[^a-zāīū]*$|CHAIT|^Sk[i!]/u, 6649: /^[^\p{Ll}]*$/u, 6769: /^(?:\S{1,3} ){4}/u, 6759: /Nity[aā]nanda/, 6571: /^\d+i? /, 6308: /^[^a-zāīū]*$|Lo?RD /u, 6737: /W ?[Oo]RS?[Hh]?IPING|^[^a-zāīū]*$/u };
/** letters, each one with its place and its day above it, and the Mahābhārata, a list of names after another: they say the same many times */
const LETTERS = new Set("6018 6019 6020 6021 6022 6024 6025 6029 6030 6031 6033 6034 6035 6036 6274".split(" "));
const plain = (t) => fold(t).replace(/[^a-z]+/g, "");
function titled(t) {
  const x = t.replace(/^\W*#+ |[*_]/g, "").trim(), w = x.match(/\p{L}{4,}/gu) ?? [];
  return x.length < 90 && w.length > 0 && !/^[^\p{L}\d]*\p{Ll}/u.test(x) && !SAYS.test(x) && !/[.,;!?][”"’')]*$/.test(x) && (w.filter((q) => /^\p{Lu}/u.test(q)).length / w.length > 0.7 || HEAD.test(x));
}
/** the piece without them: what was before it, and what comes after, say whether a title cuts a sentence */
function sift(piece, prev, next, id, text, seen) {
  const ps = piece.split("\n\n"), out = [];
  let cut = false;
  ps.forEach((p, k) => {
    if (!titled(p)) { out.push(p); return; }
    // (the first bit goes on with the line before it, and the last one with the line after it)
    if ((k === 0 && /^\S/.test(p) && !/^#/.test(p)) || (k === ps.length - 1 && /\S$/.test(p) && ps.length > 1)) { out.push(p); return; }
    const a = (out.filter((q) => q.trim()).at(-1) ?? prev).trim(), b = (ps.slice(k + 1).find((q) => q.trim()) ?? next).trim(), key = plain(p), bare = p.replace(/^\W*#+ /, "");
    const caps = (bare.match(/\p{Lu}/gu) ?? []).length / (bare.match(/\p{L}/gu) ?? [1]).length > 0.7, breaks = !/[.!?:”"’')\]|—]\W*$/.test(a) || /^[^\p{L}\d]{0,2}\p{Ll}/u.test(b), again = key.length > 9 && (seen.has(key) || text().includes(key));
    if (key.length > 9) seen.add(key);
    if (!LETTERS.has(id) && (again || (caps && breaks) || HEAD.test(bare) || EACH[id]?.test(bare))) { cut = true; heads.push(`#${id} ${again ? "otra vez" : ""} ${p.trim()}`); return; }
    out.push(p);
  });
  if (!cut) return piece;
  const t = out.join("\n\n"), a = (out.filter((q) => q.trim()).at(-1) ?? prev).trim();
  // (and the sentence that it cut is one again)
  return /[\p{L},;-]$/u.test(a) && /^\p{Ll}/u.test(next) ? t.replace(/\s*$/, " ") : t;
}
const fences = (t) => (t.match(/^::: verse$/gm) ?? []).length - (t.match(/^:::$/gm) ?? []).length;
const heads = [];

const log = [], ids2 = ids ? ids.split(",") : fs.readdirSync(now).filter((f) => /^\d+\.json$/.test(f)).map((f) => f.slice(0, -5));
let books = 0, put = 0, words = 0, not = 0;
for (const id of ids2) {
  const doc = db.prepare("SELECT title, source, dir FROM docs WHERE id = ? AND deleted IS NULL").get(+id);
  // (6725, The Harmonist in one volume: it goes, its issues are in; the Rays have a text of their own, rays-parte.mjs)
  if (!doc || id === "6725" || doc.dir === "Libros/Rays of The Harmonist" || !fs.existsSync(path.join(before, `${id}.json`))) continue;
  const A = join(JSON.parse(fs.readFileSync(path.join(before, `${id}.json`), "utf8")).sections), B = join(JSON.parse(fs.readFileSync(path.join(now, `${id}.json`), "utf8")).sections);
  if (A === B) continue;
  const x = wordsOf(A), y = wordsOf(B), { list, lost } = changes(x, y), more = list.filter((c) => c.m > c.n);
  if (lost) log.push(`#${id} «${doc.title}»: los dos textos dejan de parecerse en ${lost}`);
  if (!more.length) continue;
  const have = db.prepare("SELECT heading, text FROM sections WHERE doc_id = ? ORDER BY ordinal").all(+id), C = join(have), z = wordsOf(C);
  const at = new Map();
  z.forEach((w, k) => { const key = w.k + " " + (z[k + 1]?.k ?? ""); (at.get(key) ?? at.set(key, []).get(key)).push(k); });
  const edits = [], seen = new Set();
  let miss = 0;
  log.push(`\n#${id} «${doc.title}»`);
  for (const c of more) {
    // the words before and after, the nearer the better; in the text of the app, a word of each five may be another (it was put right)
    const say = B.slice(y[c.j]?.a ?? 0, y[c.j + c.m - 1]?.b ?? 0).replace(/\s+/g, " ");
    const pre = y.slice(Math.max(0, c.j - 8), c.j), mid = x.slice(c.i, c.i + c.n), post = y.slice(c.j + c.m, c.j + c.m + 8), pattern = [...pre, ...mid, ...post];
    let found = [];
    const hope = (c.i / x.length) * z.length, tried = new Set();
    for (let q = 0; q + 1 < pattern.length; q++) for (const k of at.get(pattern[q].k + " " + pattern[q + 1].k) ?? []) {
      const s = k - q;
      if (tried.has(s) || Math.abs(s - hope) > Math.max(3000, z.length * 0.08)) continue;
      tried.add(s);
      const hit = pattern.map((w, r) => z[s + r]?.k === w.k), n1 = pre.length, n2 = n1 + mid.length;
      // the word at each side, or the one next to it, has to be there
      if (hit.filter(Boolean).length >= pattern.length * 0.75 && (!n1 || hit[n1 - 1]) && (!post.length || hit[n2])) found.push({ s, n: hit.filter(Boolean).length });
    }
    found.sort((a, b) => b.n - a.n || Math.abs(a.s - hope) - Math.abs(b.s - hope));
    if (!found.length || (found[1] && found[1].n === found[0].n && Math.abs(found[1].s - hope) < Math.abs(found[0].s - hope) * 1.5 + 400)) {
      miss++;
      // (it is already there: the text of the app is not that of the workshop)
      log.push(`  ? ${say.slice(0, 160)}`);
      continue;
    }
    const s = found[0].s, a = pre.length ? z[s + pre.length - 1].b : 0, b = post.length ? z[s + pre.length + mid.length].a : C.length;
    const from = c.j ? y[c.j - 1].b : 0, to = y[c.j + c.m]?.a ?? B.length;
    let piece = B.slice(from, to);
    // the sections of the app are not those of this text: a paragraph that goes on in the next page is, here, whole; the line opens that page
    const cut = C.slice(a, b).includes("\u0001"), cut2 = piece.includes("\u0001");
    if (cut2 && !cut) piece = piece.replace(/\n*\u0001\n*/g, "\n\n");
    if (cut && !cut2) piece = C.slice(a, b) + B.slice(y[c.j].a, to);
    const was = C.slice(a, b);
    let near;
    piece = sift(piece, C.slice(Math.max(0, a - 60), a), C.slice(b, b + 40), id, () => (near ??= plain(C.slice(Math.max(0, a - 30000), a))), seen);
    // (a verse that begins or ends where the one of the app does not)
    if (fences(piece) !== fences(was)) piece = fences(was) ? null : piece.replace(/^::: verse\n|\n:::(?=\n|$)/gm, "");
    if (piece === null || fences(piece) !== fences(was)) { miss++; log.push(`  ; ${say.slice(0, 160)}`); continue; }
    if (wordsOf(piece).length <= c.n) continue;
    // (what the piece takes the place of is in it: the two halves of a cut word, «tion» → «invitation»; if not, nothing is touched)
    const all = fold(piece).replace(/[^a-z0-9]/g, "");
    if (!mid.every((w) => A.slice(w.a, w.b).split(/[-’']/).every((h) => all.includes(fold(h).replace(/[^a-z0-9]/g, ""))))) { miss++; log.push(`  = ${mid.map((w) => w.k).join(" ")} → ${say.slice(0, 160)}`); continue; }
    edits.push({ a, b, piece, say, was });
  }
  edits.sort((p, q) => p.a - q.a);
  const good = edits.filter((e, k) => !k || e.a >= edits[k - 1].b);
  miss += edits.length - good.length;
  let T = "", last = 0;
  for (const e of good) { T += C.slice(last, e.a) + e.piece; last = e.b; log.push(`  + ${C.slice(Math.max(0, e.a - 30), e.a).replace(/\s+/g, " ")}⟦${e.piece.replace(/\n\n/g, " ¶ ").replace(/\s+/g, " ")}⟧${C.slice(e.b, e.b + 30).replace(/\s+/g, " ")}`); }
  T += C.slice(last);
  const texts = T.split(JOIN);
  if (texts.length !== have.length) { log.push(`  ✗ salen ${texts.length} partes, y eran ${have.length}`); continue; }
  const n = wordsOf(T).length - z.length;
  log.push(`  = ${good.length} puestas, ${miss} sin sitio, ${n} palabras`);
  books++; put += good.length; not += miss; words += n;
  if (good.length) fs.writeFileSync(path.join(out, `${id}.json`), JSON.stringify({ id: +id, title: doc.title, source: doc.source, changed: good.length, sections: have.map((s, k) => ({ heading: s.heading, text: texts[k] })) }));
}
fs.writeFileSync(path.join(out, "lineas.txt"), log.join("\n"));
fs.writeFileSync(path.join(out, "titulos.txt"), heads.join("\n"));
console.log(`${books} libros: ${put} trozos puestos en su sitio (${words} palabras), ${not} sin sitio`);
