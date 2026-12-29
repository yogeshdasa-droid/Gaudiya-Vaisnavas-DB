// node kanthahara.mjs <biblioteca.db> <salida.json> [informe.txt]      (29-12-2026, Whisper: los Temas, «like in the book Gaudiya Kantahara
// or like the Contents on Sri Slokamrtam»). The Gauḍīya Kaṇṭhahāra (#6174) as the Śrī Ślokāmṛtam is written: one section for each of its 19
// chapters, «Chapter 1 – Guru-tattva», with its topics («###») and each verse as «::: verse SB 11.3.21 … :::» and «**Translation.** …».
// The text of the library came without the signs of Sanskrit («krsna-bhakti»): a verse takes the letter of the same one in the base of
// verses (its lines too), and what no other book has, word by word, only as the books write it nearly always. Nothing it says is left
// out: at the end the letters are counted. READ ONLY. To the app: ocr/pdfjs/cargar-uno.mjs <puerto> 6174 <salida.json>
import fs from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { placed, speller } from "./web-canciones.mjs";

const [file, out, report] = process.argv.slice(2);
const db = new DatabaseSync(file, { readOnly: true, timeout: 30000 });
const SIGNS = /[āīūṛṣṇṭḍṁṅñśḥ]/, WORD = /\p{L}[\p{L}\p{M}]*/gu;
const bare = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const only = (s) => bare(s).replace(/[^a-z0-9]/g, "");
const CHAPTERS = ["Guru-tattva", "Bhāgavata-tattva", "Vaiṣṇava-tattva", "Gaura-tattva", "Nityānanda-tattva", "Advaita-tattva", "Kṛṣṇa-tattva", "Śakti-tattva", "Bhagavad-rasa-tattva", "Jīva-tattva", "Acintya-bhedābheda-tattva", "Abhidheya-tattva", "Sādhana-bhakti-tattva", "Varṇa-dharma-tattva", "Āśrama-dharma-tattva", "Śraddhā-tattva", "Nāma-tattva", "Prayojana-tattva", "Pramāṇa-tattva"];
const said = [], note = (k, s) => said.push([k, s.replace(/\s+/g, " ").slice(0, 200)]);

// ---- the paragraphs of each chapter: it ends with «Thus ends the First Jewel of the Gaudiya Kanthahara, entitled Guru-tattva»
const pars = db.prepare("SELECT text FROM sections WHERE doc_id = 6174 AND ordinal > 0 ORDER BY ordinal").all().flatMap((r) => r.text.replace(/\r/g, "").split(/\n\s*\n+/)).map((p) => p.replace(/\s*\n\s*/g, " ").trim()).filter(Boolean);
if (pars.some((p) => p.startsWith(":::"))) throw new Error("ya está escrito así");
const chapters = [[]];
for (const p of pars) {
  if (/Thus ends the \w+ (?:Jewel|Chapter)/.test(p)) { chapters.push([]); note("fin de capítulo", p); continue; }
  if (/^## /.test(p) || /^\*\*Varnadharma-Tattva\*\*$/.test(p)) { note("título", p); continue; }
  chapters.at(-1).push(p);
}
if (!chapters.at(-1).length) chapters.pop();
if (chapters.length !== CHAPTERS.length) throw new Error(`${chapters.length} capítulos`);

// ---- what each paragraph is
const ENGLISH = new Set("the of and is are in with you your his her my who all from when as will not that this have has their our by for at was it on she they we be an or like him who to can one those which what no if but there only than always am may such other any about into through should without himself done must a renouncing avoiding association therefore if named called".split(" "));
const english = (p) => { const w = bare(p).match(/[a-z]+/g) ?? []; return w.length > 2 && w.filter((x) => ENGLISH.has(x)).length >= w.length * 0.16; };
const kindOf = (p) => {
  if (/^\*\*[^*]+\*\*$/.test(p)) return "topic";
  if (/^\(?\d+\s?\*{0,2}\)\s?\*{0,2}[A-Z][\p{L}\s,-]{5,90}\*{0,2}$/u.test(p.replace(/^\*+|\*+$/g, ""))) return "topic"; // («(4 ) Avoiding Lamentation»)
  if (/─/.test(p)) return "text"; // (a list: «46. sauca ─ cleanliness»)
  if (/^\*\*Appendix\*\*\s*\d+$|^[\d.,\s*]+(?:and\s+[\d.]+)?[a-z]?$/.test(p)) return "number"; // (the number of a verse, that the PDF left alone)
  const rest = p.replace(/\*[^*]+\*/g, " ").replace(/[^\p{L}]/gu, "").length, all = p.replace(/[^\p{L}]/gu, "").length;
  if (!/^\*\*/.test(p) && rest < all * 0.25) return english(p.replace(/\*/g, "")) ? "text" : "verse";
  return !english(p) && !/\(/.test(p) && (p.match(/\p{L}+/gu) ?? []).length > 3 ? "verse" : "text";
};

// ---- the letter of the books: that of the verses, and that of what is said in English
const verses = db.prepare("SELECT best, reference FROM verse_index").all().map((r) => ({ t: r.best.normalize("NFC"), ref: r.reference })).filter((v) => SIGNS.test(v.t));
const { spell, strange } = speller(verses.map((v) => v.t));
const prose = new Map();
for (const r of db.prepare("SELECT s.text FROM sections s JOIN docs d ON d.id = s.doc_id WHERE d.source LIKE 'narayana:%' AND d.deleted IS NULL").iterate())
  for (const w of r.text.normalize("NFC").replace(/^::: verse[\s\S]*?^:::/gm, " ").replace(/^\*Synonyms\.\*.*$/gm, " ").match(WORD) ?? []) { const k = bare(w), l = w.toLowerCase(), m = prose.get(k) ?? prose.set(k, new Map()).get(k); m.set(l, (m.get(l) ?? 0) + 1); }
const inProse = new Map();
for (const [k, m] of prose) { let all = 0, most = 0, form = k; for (const [w, n] of m) { all += n; if (n > most) { most = n; form = w; } } if (form !== k && most >= 5 && most >= all * 0.8) inProse.set(k, form); }
const like = (w, x) => (w === w.toUpperCase() && w.length > 1 ? x.toUpperCase() : w[0] === w[0].toLowerCase() ? x : x[0].toUpperCase() + x.slice(1));
const say = (s) => s.replace(WORD, (w) => { const x = SIGNS.test(w) ? null : inProse.get(bare(w)); return x ? like(w, x) : w; });

// all the verses one after another, by their letters
const starts = [], whole = []; { let n = 0; for (const v of verses) { [v.l, v.at] = placed(v.t); starts.push(n); whole.push(v.l); n += v.l.length + 1; } }
const long = whole.join("|");
// where every run of 11 letters is: a chain for each hash of them
const RUN = 11, BITS = 22, head = new Int32Array(1 << BITS).fill(-1), next = new Int32Array(long.length);
const hash = (s, p) => { let h = 0; for (let i = p; i < p + RUN; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; return (h ^ (h >>> 15)) & ((1 << BITS) - 1); };
for (let p = long.length - RUN; p >= 0; p--) { const h = hash(long, p); next[p] = head[h]; head[h] = p; }
function* placesOf(s, from, most) { const w = s.slice(from, from + RUN); let n = 0; for (let p = head[hash(s, from)]; p >= 0 && n < most; p = next[p]) if (long.startsWith(w, p)) { n++; yield p; } }
const verseAt = (p) => { let a = 0, b = starts.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (starts[m] <= p) a = m; else b = m - 1; } return a; };
const grams = (l) => { const s = new Set(); for (let i = 0; i + 6 <= l.length; i++) s.add(l.slice(i, i + 6)); return s; };
/** The nearest place of `f` in `g`: [how many letters are not the same, where it begins, where it ends]. */
function nearest(f, g) {
  const n = g.length, at = g.indexOf(f); if (at >= 0) return [0, at, at + f.length];
  let cost = new Int32Array(n + 1), from = Int32Array.from({ length: n + 1 }, (_, j) => j), cost2 = new Int32Array(n + 1), from2 = new Int32Array(n + 1);
  for (let i = 1; i <= f.length; i++) {
    cost2[0] = i; from2[0] = 0;
    for (let j = 1; j <= n; j++) {
      const a = cost[j - 1] + (f.charCodeAt(i - 1) === g.charCodeAt(j - 1) ? 0 : 1), b = cost[j] + 1, c = cost2[j - 1] + 1;
      if (a <= b && a <= c) { cost2[j] = a; from2[j] = from[j - 1]; } else if (b <= c) { cost2[j] = b; from2[j] = from[j]; } else { cost2[j] = c; from2[j] = from2[j - 1]; }
    }
    [cost, cost2, from, from2] = [cost2, cost, from2, from];
  }
  let best = 0; for (let j = 1; j <= n; j++) if (cost[j] < cost[best]) best = j;
  return [cost[best], from[best], best];
}
const isWord = (c) => !!c && /[\p{L}\p{M}]/u.test(c);
/** The same verse in the base: its lines, as the books write them, and how far it is. A piece of it, if the book quotes only that. */
function sameAs(text) {
  const [f] = placed(text); if (f.length < 14) return null;
  const seen = new Map(), step = Math.max(6, Math.floor(f.length / 9));
  for (let i = 0; i + RUN <= f.length; i += step) for (const p of placesOf(f, i, 60)) { const k = verseAt(p); seen.set(k, (seen.get(k) ?? 0) + 1); }
  const mine = grams(f); let best = null;
  for (const [k] of [...seen].sort((a, b) => b[1] - a[1]).slice(0, 12)) {
    const v = verses[k]; if (v.l.length > 1500) continue;
    const g = grams(v.l); let same = 0; for (const x of mine) if (g.has(x)) same++; if (same < mine.size * 0.45) continue;
    const [d, a, b] = nearest(f, v.l); if (d > f.length * 0.3) continue;
    const from = v.at[a]; let to = v.at[b - 1] + 1; while (isWord(v.t[to]) && (b >= v.at.length || to < v.at[b])) to++;
    // (it has to begin and end where a word does)
    const cut = (isWord(v.t[from - 1]) ? 2 : 0) + (isWord(v.t[to]) ? 2 : 0);
    // (words that only this one writes are slips of a scan; and a word that it does not have is not left out)
    const odd = strange(v.t.slice(from, to), text); if (odd > 1 + f.length / 60 || Math.abs(b - a - f.length) > (f.length > 60 ? 3 : 1)) continue;
    const score = d + cut + odd * 1.5;
    const signs = (v.t.slice(from, to).match(/[āīūṛṣṇṭḍṁṅñśḥ]/g) ?? []).length;
    if (!best || score < best.score || (score === best.score && signs > best.signs)) best = { score, signs, d, far: d / f.length, cut, text: v.t.slice(from, to), ref: v.ref, whole: a === 0 && b === v.l.length, first: from === 0 || v.t[from - 1] === "\n", last: to >= v.t.length || /^[,;:.!?’'"|]*\s*(?:\n|$)/.test(v.t.slice(to)) };
  }
  return best;
}
const tally = { igual: 0, casi: 0, trozos: 0, palabra: 0 };
/** its «ṅ» came out of the PDF as an «o»: «taora» is «tāṅra»; «saokhya», «sāṅkhya»; «teoho», «teṅho» */
const nasal = (s) => s.replace(/(?<=[aiu])o(?=[kg])/g, "ṅ").replace(/(?<![a-z])([tyk])ao(?=r|h[aeoi])/gi, "$1āṅ").replace(/(?<![a-z])([ty])eo(?=ho)/gi, "$1eṅ").replace(/(?<=\b[pv]a)o(?=k)/g, "ṅ");
/** A verse with its signs. */
function signed(text) {
  const clean = nasal(text.replace(/\*\s*\*/g, " ").replace(/\*/g, "").replace(/\s+/g, " ").trim()), m = sameAs(clean);
  if (m && !m.cut && m.far <= (m.whole ? 0.12 : 0.03)) { tally[m.d ? "casi" : "igual"]++; if (m.d) note("casi", `${clean}  →  ${m.text}`); return { text: m.text.replace(/[ \t]+\n/g, "\n").trim(), ref: m.whole ? m.ref : null }; }
  // piece by piece: the longest run of words that a verse has
  const words = clean.split(" "); let part = 0, got = [], line = "", ended = false;
  const add = (s, first, last) => { line += !line ? s : ended || first ? `\n${s}` : ` ${s}`; ended = last; got.push(...s.split(/\s+/)); };
  for (let i = 0; i < words.length; ) {
    let best = null;
    for (const n of [40, 32, 26, 21, 17, 14, 12, 10, 8, 7, 6, 5, 4, 3, 2]) { if (i + n > words.length) continue; const s = words.slice(i, i + n).join(" "); if (placed(s)[0].length < 14) break; const x = sameAs(s); if (x && !x.cut && x.far <= 0.06) { best = [n, x]; break; } }
    if (best) { add(best[1].text.replace(/[ \t]+\n/g, "\n").trim(), best[1].first, best[1].last); i += best[0]; part++; } else { add(spell(words[i]), false, false); i++; }
  }
  // (not one verse of the base, but near one: better than word by word)
  if (m && !m.cut && m.far <= 0.12 && got.filter((x) => !SIGNS.test(x)).length > words.length * 0.12) { tally.casi++; note("casi", `${clean}  →  ${m.text}`); return { text: m.text.trim(), ref: null }; }
  tally[part ? "trozos" : "palabra"]++; note(part ? "a trozos" : "palabra por palabra", `${clean}  →  ${line}`);
  return { text: line, ref: null };
}

// ---- a reference, as the app writes them
const LILA = { adi: "Ādi", madhya: "Madhya", mad: "Madhya", antya: "Antya" }, PART = { purva: 1, daksina: 2, pascima: 3, uttara: 4 };
/** slips of the PDF in the names */
const SLIPS = [[/(?<=[\d.])l(?=[\d.]|$)|(?<![\p{L}])l(?=[\d.])/gu, "1"], [/\bEg Veda/g, "Ṛg Veda"], [/\bBr ahma/g, "Brahma"], [/\bBnhad-Bhagavatmmnta/g, "Bṛhad-bhāgavatāmṛta"], [/\bBnhad/g, "Bṛhad"], [/\bSiksmntaka/g, "Śikṣāṣṭaka"], [/\bCaitanyanthakam/g, "Caitanyāṣṭakam"],
  [/\bHari-nama-cintmmari/gi, "Hari-nāma-cintāmaṇi"], [/\bManah-Siksm\b/g, "Manaḥ-śikṣā"], [/\bSmma\b/g, "Sāma"], [/\bSmgara/g, "Sāgara"], [/\bstava-malm-vibhunara-bhanya/gi, "Stava-mālā-vibhūṣaṇa-bhāṣya"], [/\bVidyabhnara/g, "Vidyābhūṣaṇa"], [/\bMadhva-bhanya/g, "Madhva-bhāṣya"], [/\bPascaratra/g, "Pañcarātra"],
  [/\bcandamrta/g, "candrāmṛta"], [/\bC\. ?C(?=an)/g, "Caitanya-c"], [/\bUpadesamta/g, "Upadeśāmṛta"], [/\bVibhagaga/g, "vibhāga"], [/\bHari-vaasa/g, "Hari-vaṁśa"], [/\bKatha Upanisad/g, "Kaṭha Upaniṣad"], [/\bMukunda-mala-stotram?/g, "Mukunda-mālā-stotra"], [/\bSuta\b/g, "Sūta"], [/\bUttatra\b/g, "Uttara"], [/\bSnnthi/g, "Sṛṣṭi"],
  [/\bKali-santarara/g, "Kali-santaraṇa"], [/\bMadhva-Bhasyadhrta/g, "Madhva-bhāṣya-dhṛta"], [/\bGita-govinda|\bGita Govinda/g, "Gīta-govinda"], [/\bNimbarkacarya/g, "Nimbārkācārya"], [/\bYamunacarya/g, "Yāmunācārya"], [/\bMalamasattatva-dhnta/g, "Malamāsa-tattva-dhṛta"], [/\bKatyayana/g, "Kātyāyana"], [/\bHarita-/g, "Hārīta-"], [/\bC\.? ?Bhag\b/g, "Cb"], [/\bcommentary to\b/g, "commentary on"]];
function cite(r) {
  for (const [a, b] of SLIPS) r = r.replace(a, b);
  const s = r.replace(/\*/g, "").replace(/\s+/g, " ").replace(/\s+([.,])/g, "$1").replace(/\s*([.,;])\s*$/, "").trim(), b = bare(s);
  let m;
  if ((m = b.match(/^(?:bhag|srimad[- ]bhagavatam?)[.,]*\s*(\d[\d.,\s-]*)$/))) return `SB ${m[1].trim()}`;
  if ((m = b.match(/^(?:bhagava[dt][- ]gita|bg)[.,]*\s*(\d[\d.,\s-]*)$/))) return `BG ${m[1].trim()}`;
  if ((m = b.match(/^(c\.?\s?c|c\.?\s?b|caitanya[- ]caritamrta|caitanya[- ]bhagavata)[.,]*\s*(adi|madhya|mad|antya)(?:[- ]lila|[- ]khanda)?[.,]*\s*(\d[\d.,\s-]*)$/))) return `${/b$|bhagavata$/.test(m[1]) ? "CB" : "CC"} ${LILA[m[2]]} ${m[3].trim()}`;
  if ((m = b.match(/^bhakti[- ]rasamrta[- ]sindhu[.,]*\s*(purva|daksina|pascima|uttara)[- ]vibhaga[.,]*\s*(\d[\d.,\s-]*)$/))) return `BRS ${PART[m[1]]}.${m[2].trim()}`;
  if ((m = b.match(/^(?:sri[- ])?upadesamr?ta[.,]*\s*(\d[\d.,\s-]*)$/))) return `NOI ${m[1].trim()}`;
  if ((m = b.match(/^(?:sri[- ])?siksastakam?[.,]*\s*(\d[\d.,\s-]*)$/))) return `Śikṣāṣṭaka ${m[1].trim()}`;
  if ((m = b.match(/^brahma[- ]samhita[.,]*\s*(\d[\d.,\s-]*)$/))) return `Brahma-saṁhitā ${m[1].trim()}`;
  return say(s).replace(/^Bhāg[.,]*\s*(?=\d)/, "SB ").replace(/\bBhāg\.?\s*(?=\d)/g, "SB ").replace(/^Cc\.?\s*/, "CC ").replace(/^Cb\.?\s*/, "CB ").replace(/\s+and$/, "");
}

// ---- and the book again
const counts = [], sections = [];
const lettersIn = [], lettersOut = [];
for (const [c, list] of chapters.entries()) {
  const out = [], items = list.map((p) => ({ k: kindOf(p), p })); let n = 0, open = null, topics = 0;
  const shut = () => { if (!open) return; const v = signed(open.verse.join(" * * ")), many = open.verse.length > 1;
    // (several paragraphs of it, each with its own line)
    const text = many && !v.ref ? open.verse.map((x) => signed(x).text).join("\n") : v.text;
    let t = open.text.join("\n"), ref = open.ref ?? ""; const m = t.match(/\s*[([]([^()[\]]*(?:\([^()]*\)[^()[\]]*)?)[)\]]\s*\.?\s*$/);
    if (m && !ref && /\d|[A-Z][a-z]+[- ]?[a-zA-Z]*/.test(m[1]) && !/^(?:that is|i\.e\.)/i.test(m[1]) && m[1].length < 160) { ref = cite(m[1]); t = t.slice(0, m.index).trim(); } else if (t && !ref) note("sin referencia", t.slice(-160));
    out.push(`::: verse${ref || v.ref ? ` ${ref || v.ref}` : ""}\n${text}\n:::`); n++;
    if (t) out.push(`**Translation.** ${say(t.replace(/\s*\n\s*/g, " "))}`); else note("sin traducción", text);
    for (const x of open.after) out.push(say(x)); open = null; };
  for (const { k, p } of items) {
    lettersIn.push(p);
    if (k === "number") { note("número suelto", p); continue; }
    if (k === "topic") { shut(); out.push(`### ${say(p.replace(/\*/g, "").replace(/\s+/g, " ").trim().replace(/\.$/, ""))}`); topics++; continue; }
    // (a verse with its reference in the same paragraph)
    const own = k === "verse" && p.match(/^(.*?)\*?\s*\(([^()]*\d[^()]*)\)\*?\s*$/s);
    if (own) { const r = cite(own[2]); if (open && !open.text.length) open.verse.push(own[1]); else { shut(); open = { verse: [own[1]], text: [], after: [], done: false }; } open.ref = r; continue; }
    if (k === "verse") { if (open && !open.text.length) open.verse.push(p); else { shut(); open = { verse: [p], text: [], after: [], done: false }; } continue; }
    if (!open) { out.push(say(p)); note("texto sin verso", p); continue; }
    if (open.done || /^\*\*Note/i.test(p)) { open.done = true; const last = open.after.at(-1); if (last && /^\p{Ll}/u.test(p) && !/[.!?)"”]$/.test(last)) open.after[open.after.length - 1] = `${last} ${p}`; else open.after.push(p); continue; }
    open.text.push(p); if (/[)\]]\s*\.?$/.test(p)) open.done = true;
  }
  shut();
  sections.push({ heading: `Chapter ${c + 1} – ${CHAPTERS[c]}`, text: out.join("\n\n") + "\n" }); lettersOut.push(out.join("\n"));
  counts.push(`${CHAPTERS[c]} ${n} versos, ${topics} temas`);
}
fs.writeFileSync(out, JSON.stringify({ sections }, null, 1));
console.log(counts.join("\n")); console.log(sections.reduce((a, s) => a + (s.text.match(/^::: verse/gm)?.length ?? 0), 0), "versos;", JSON.stringify(tally));
console.log("letras:", only(lettersIn.join(" ")).length, "→", only(lettersOut.join(" ")).length);
console.log("referencias:", [...new Set(sections.flatMap((s) => [...s.text.matchAll(/^::: verse (.+)$/gm)].map((m) => m[1].replace(/[\d.,\s–-]+$/, ""))))].join(" | "));
const by = new Map(); for (const [k, s] of said) (by.get(k) ?? by.set(k, []).get(k)).push(s); console.log([...by].map(([k, l]) => `${k} ${l.length}`).join(" · "));
if (report) fs.writeFileSync(report, [...by].map(([k, l]) => `===== ${k} (${l.length})\n${l.join("\n")}`).join("\n\n"));
