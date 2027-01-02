// The books whose letters were broken in the app («K®ß√a», «Va\u0002ndāāvana», «�A�m��ig��o�»): each with the cure that leaves it best.   (01-01-2027)
//   node rotos-2027-01-01.mjs <library.db> <folder of the deciphered (descifra.mjs): <id>.json> <folder to write in> [id,id]
// It writes <id>.json for ../ocr/pdfjs/cargar-uno.mjs (--igual) and says what changes. Three cures:
//   letters: the text of the app, sign by sign (it keeps its chapters and its italics), and the words that the PDF writes better;
//   signs:   the text of the app, without the ornaments and the letters that are of no alphabet;
//   new:     the deciphered text (the app had lost letters, or mixed the two columns of each page), with its chapters put by hand.
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { corrector, fold } from "./letras.mjs";
import { RAYS } from "./rotos-rays-6042.mjs";

const [file, from, out, only] = process.argv.slice(2).filter((a) => a !== "--ver");
if (!out) throw new Error("node rotos-2027-01-01.mjs <biblioteca.db> <carpeta de lo descifrado> <carpeta nueva> [ficha,ficha]");
fs.mkdirSync(out, { recursive: true });
const db = new DatabaseSync(file, { readOnly: true }), c = corrector(), log = process.argv.includes("--ver") ? console.log : () => {};
const app = (id) => db.prepare("SELECT heading, text FROM sections WHERE doc_id = ? ORDER BY ordinal").all(id).map((s) => ({ heading: s.heading ?? "", text: s.text }));
const read = (id) => JSON.parse(fs.readFileSync(path.join(from, `${id}.json`), "utf8")).sections;
const both = (id, f) => app(id).map((s) => ({ heading: f(s.heading), text: f(s.text) }));
const W = /[\p{L}\p{M}]+/gu;

/** The capital of the beginning of a chapter, that the PDF writes in the next line: «offer my … at the Ilotus feet» → «I offer my … at the lotus feet» */
function capital(p) {
  if (!/^\p{Ll}/u.test(p)) return p;
  const m = /^((?:\S+\s+){1,26}?)(\p{Lu})([¿¡“‘]|(?=\p{L}|[¿¡“‘]))(\S*)/u.exec(p), bold = /^([^*]{5,200}?)\s?\*\*(\p{Lu})\*\*\s?/u.exec(p);
  if (bold) { const word = bold[2] + p.match(W)[0], alone = bold[2] === "I" && c.has(p.match(W)[0]) > 0; return (alone ? "I " : bold[2]) + bold[1] + " " + p.slice(bold[0].length); }
  if (!m) return p;
  for (const k of p.slice(0, 330).matchAll(/(?<=\s)(\p{Lu})(?=[\p{L}¿¡])([¿¡]?)(\p{L}+)/gu)) {
    const [, L, , rest] = k, first = p.match(W)[0];
    if (c.has(L + rest) || !(c.has(rest) || rest.length < 3)) continue;
    const cap = [L, L === "S" ? "Ś" : ""].filter(Boolean).find((x) => c.has(x + first));
    const head = L === "I" && c.has(first) && /^[a-z]+$/.test(first) ? "I " : cap ?? (/^[AOÉ]$/.test(L) && c.has(first) ? `${L} ` : null);
    if (!head) continue;
    const now = head + p.slice(0, k.index) + p.slice(k.index + 1);
    log("   letra:", p.slice(0, 40), "…", p.slice(k.index, k.index + 20), "→", now.slice(0, 30));
    return now;
  }
  return p;
}
/** «Rād hikā», «composi tion», «embod-ied»: two pieces that are one word, and are not two */
const rejoin = (t) => t.replace(/(?<![\p{L}\p{M}-])([\p{L}\p{M}]{2,})([ -])(?=([\p{L}\p{M}]{2,})(?![\p{L}\p{M}-]))/gu, (all, a, sep, b) => {
  if (!/^\p{Ll}/u.test(b) || (c.has(a) > 0 && c.has(b) > 0) || !(c.has(a + b) > 2)) return all;
  log("   junto:", a + sep + b);
  return a;
});
const capitals = (t) => t.split("\n").map(capital).join("\n");

/** A text in one piece → its sections: «# Title» begins one, and the long ones are cut between paragraphs, as the app does */
function chapters(t) {
  const sections = [];
  for (const part of `\n${t}`.split(/\n(?=# )/).filter((x) => x.trim())) {
    const [, heading, body] = /^\n?# ([^\n]*)\n([^]*)$/.exec(part) ?? [null, "", part];
    // (out of the verses, each line is a paragraph)
    let verse = false;
    const lines = [];
    for (const l of body.split("\n")) { if (!l.trim()) continue; if (/^:::/.test(l)) { verse = /verse/.test(l); lines.push(verse ? `\n${l}` : `${l}\n`); } else lines.push(verse ? l : `\n${capital(l)}\n`); }
    const blocks = lines.join("\n").replace(/\n{3,}/g, "\n\n").trim().split(/\n\n(?!(?:(?!::: verse)[^])*?^:::$)/m);
    let piece = heading ? [`## ${heading}`] : [], size = 0, k = 1;
    const put = () => { if (piece.length) sections.push({ heading: k > 1 ? `${heading} (${k})` : heading, text: piece.join("\n\n") }); k++; piece = []; size = 0; };
    for (const b of blocks) { if (size > 15000 && size + b.length > 20500) put(); piece.push(b); size += b.length + 2; }
    put();
  }
  return sections;
}
/** The rules [what it says, what it has to say], from the beginning of a line and in the order of the book */
function rules(id, list) {
  let t = `\n${read(id).map((s) => s.text.replace(/^## .* \(\d+\)$/gm, "")).join("\n").replace(/\n{2,}/g, "\n")}\n`, at = 0;
  for (const [a, b] of list) {
    const i = t.indexOf(`\n${a}`, at);
    if (i < 0) throw new Error(`${id}: no está «${a.slice(0, 80)}»`);
    t = t.slice(0, i + 1) + b + t.slice(i + 1 + a.length);
    at = i;
  }
  return t;
}
/** The words of a text that the deciphered book does not have, as it writes them («Saṅkara» → «Śaṅkara»), if it is the only way it writes them */
function asPdf(id) {
  const V = new Map(), by = new Map();
  for (const w of read(id).map((s) => s.text).join("\n").match(W) ?? []) { const l = w.toLowerCase(); V.set(l, (V.get(l) ?? 0) + 1); }
  for (const w of V.keys()) { const k = fold(w); by.set(k, [...(by.get(k) ?? []), w]); }
  return (t) => t.replace(W, (w) => {
    if (/^(?:mañ|ācārya|vedā|gopā|nipuṇaḥ|saḥ|ṣas)$/i.test(w)) return w;
    const l = w.toLowerCase(), can = /[^a-z]/i.test(w) && w.length > 2 && !V.has(l) ? by.get(fold(w)) : null;
    if (can?.length !== 1) return w;
    const now = w === w.toUpperCase() ? can[0].toUpperCase() : /^\p{Lu}/u.test(w) ? can[0][0].toUpperCase() + can[0].slice(1) : can[0];
    log("   como el PDF:", w, "→", now);
    return now;
  });
}

// --- letters: «K®ß√a» is «Kṛṣṇa»; and «å», that is «ā», had been written «ṛ»
const M = { "ṛ": "ā", "Ṛ": "Ā", "®": "ṛ", "‰": "Ṛ", "√": "ṇ", "∂": "ḍ", "ß": "ṣ", "∫": "ṅ", "μ": "ṁ", "˙": "ḥ", "†": "ṭ", "Ê": "Ṭ", "î": "ī", "ṣ": "ñ", "Í": "Ṣ", "ˇ": "Ṭ", "ˆ": "Ī", "È": "Ī" };
const R = { "hṛdr": "hṛdā", "nārāyaṇrd": "nārāyaṇād", "joṣaṇrd": "joṣaṇād", "premṇr": "premṇā", "loṭr": "loṭā", "cūḍr": "cūḍā", "beḍr": "beḍā", "Varṣāṇr": "Varṣāṇā", "koruṇr": "koruṇā", "Vijãnavādins": "Vijñānavādins" };
function letters(id, more = (s) => s) {
  if (!app(id).some((s) => /[®√∫∂]/u.test(s.text))) return app(id); // (already put right: a second time, «ṛ» would be «ā»)
  const pdf = asPdf(id);
  return app(id).map(({ heading, text }) => {
    const f = (t) => pdf(t.replace(/[ṛṚ®‰√∂ß∫μ˙†ÊîṣÍˇˆÈ]/gu, (x) => M[x]).replace(W, (w) => R[w] ?? w).replace(/Kaśyapa Āṣi/g, "Kaśyapa Ṛṣi"));
    return more({ heading: f(heading), text: capitals(rejoin(f(text))) });
  });
}
/** new titles: [the one it has, the good one] (in the list, and in the first line of the chapter) */
const titled = (list) => ({ heading, text }) => {
  const base = heading.replace(/ \(\d+\)$/, ""), to = list[base];
  return to ? { heading: to + heading.slice(base.length), text: text.replace(`## ${base}\n`, `## ${to}\n`) } : { heading, text };
};

/** «g��o�p�ī�s�q��u�e��n�o» → «gopīs que no»: with «��» there may be a space, or not; the way that gives more words */
const SHORT = new Set("a y o e u de la el lo se es en un no su al me te tu mi si ya le él tú sí pp".split(" "));
const isWord = (w) => w.split("-").every((x) => !x || SHORT.has(x.toLowerCase()) || /^\d+$/.test(x) || (x.length === 3 ? c.has(x) > 50 : x.length > 3 && c.has(x) > 2));
function spaced(run) {
  const ch = [], gap = []; // the signs, and how many «�» there are before each
  let n = 0;
  for (const x of run) { if (x === "\ufffd") n++; else { ch.push(x); gap.push(n); n = 0; } }
  const best = [{ cost: 0, text: "" }];
  for (let end = 1; end <= ch.length; end++) for (let at = Math.max(0, end - 24); at < end; at++) {
    if (!best[at] || (at && !gap[at])) continue;
    const w = ch.slice(at, end).join(""), bare = w.trim().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
    const cost = best[at].cost + (at && gap[at] < 2 ? 2 : 0) + (!bare ? 1 : isWord(bare) ? 1 : 6 + bare.length);
    if (!best[end] || cost < best[end].cost) best[end] = { cost, text: best[at].text + (at ? " " : "") + w };
  }
  return (best[ch.length]?.text ?? ch.join("")).replace(/ +/g, " ").replace(/ (?=[.,;:)])/g, "").replace(/(?<=\p{L}[,.:;])(?=\p{L})|(?<=\p{Ll})(?=\p{Lu})/gu, " ").replace("dividida sen", "divididas en");
}
// --- runs of letters with «�» between them: the words of the deciphered text
function runs(id) {
  let key = "";
  const pos = [], D = read(id).map((s) => s.text).join("\n").normalize("NFC"), plain = (s) => s.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  for (let i = 0; i < D.length; i++) if (/[\p{L}\p{N}]/u.test(D[i])) { key += D[i].toLowerCase(); pos.push(i); }
  let left = 0;
  const f = (t) => t.replace(/[^\s\ufffd]*\ufffd(?:[^\ufffd\n]{0,4}\ufffd)*[^\s\ufffd]*/gu, (run) => {
    const k = plain(run), i = k.length > 2 ? key.indexOf(k) : -1, bare = run.replace(/\ufffd/gu, "");
    if (!k) return bare;
    if (i < 0) { const now = spaced(run); left++; log("   a mano:", run.slice(0, 80), "→", now); return now; }
    const pre = /^[^\p{L}\p{N}]*/u.exec(bare)[0], post = /[^\p{L}\p{N}]*$/u.exec(bare)[0];
    const word = D.slice(pos[i], pos[i + k.length - 1] + 1).replace(/\s+/g, " "), one = bare.slice(pre.length)[0];
    const now = pre + (one === one.toUpperCase() ? word[0].toUpperCase() : word[0].toLowerCase()) + word.slice(1) + post;
    log("   ", run.slice(0, 70), "→", now);
    return now;
  });
  return { f, left: () => left };
}
// --- ornaments, and hyphens of the end of a line
const soft = (t) => t.replace(/(\p{L})\u00ad+\s?(?=\p{Ll})/gu, "$1").replace(/\u00ad/g, "");
const bare = (t) => t.replace(/[\u0004\u0018]/g, "").replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n");
const dash = (t) => t.replace(/[\uf8e7―]/gu, "—");

const BOOKS = {
  6839: () => letters(6839, titled({ "By Śrīla Rūpa Gosvāmī": "Śrī Haṁsaduta" })).map((s) => ({ ...s, text: s.text.replace("## Śrī HaṁsadutaŚrī Haṁsaduta\n", "## Śrī Haṁsaduta\n") })),
  6853: () => letters(6853, titled({ "Jof of Self": "Joy of Self" })),
  6886: () => letters(6886, titled({ "Śrī Vilāpa-kusumāñjali NectarŚrī Vilāpa-kusumāñjali Nectar": "Śrī Vilāpa-kusumāñjali Nectar", GVP: "Lectures on Śrī Vilāpa-kusumāñjali" })),
  6849: () => letters(6849, titled({ "Jīva Goswāmī‘s": "Jīva Goswāmī’s Tattva-Sandarbha", "śrī Jīva Jīvanāmṛtam": "Śrī Jīva Jīvanāmṛtam", "In search of valiD evidence": "In Search of Valid Evidence", "The Glory of śrīmad-Bhāgavatam": "The Glory of Śrīmad-Bhāgavatam", "The trance of Vyāsa": "The Trance of Vyāsa", "The ultimate Shelter": "The Ultimate Shelter", "Index A": "Index" }))
    .map((s) => ({ ...s, text: s.text.replace("he principal source materials from which to gather bio-T** graphical information", "The principal source materials from which to gather biographical information") })),

  6624: () => { const S = { s: "ṣ", "ṣ": "ṇ", a: "ṛ", j: "ṭ" }; return both(6624, (t) => t.replace(/(.)\u0002/gu, (_, x) => S[x] ?? x).replace(/ṣṅ/g, "ṅ").replace(/āā/g, "ā").replace(/īā/g, "ī").replace(/ūā/g, "ū").replace(/iā(?=\p{L}|\b)/gu, (x) => x)); },
  5939: () => { const r = runs(5939); return both(5939, (t) => bare(soft(dash(r.f(t)))).replace(/¤anvantara/g, "Manvantara").replace(/Ÿśvara/g, "Īśvara").replace(/±ita/g, "Sītā")); },
  5940: () => { const r = runs(5940); return both(5940, (t) => bare(soft(dash(r.f(t)))).replace(/¶(?=\p{L})/gu, "Ū").replace(/¦avadvīpa/g, "Navadvīpa").replace(/pitŽṇāṁ/g, "pitṝṇāṁ").replace(/‚/g, ",")); },
  5941: () => both(5941, (t) => t.replace(/K\ufffd{3}a/gu, "Kṛṣṇa").replace(/Ya\ufffdod[\ufffdã]/gu, "Yaśodā").replace(/¬ṣi/g, "Ṛṣi").replace(/š(?=di-puruṣa)/g, "Ā").replace(/\uf0e3/gu, "ā").replace(/\uf08b/gu, "ṅ").replace(/\uf08c/gu, "ṇ").replace(/\uf022/gu, "-")),
  5897: () => both(5897, (t) => soft(t.replace(/(\p{L})\u0007 ?(?=\p{Ll})/gu, "$1").replace(/\u0007/g, "").replace(/tattva‚/g, "tattva,"))),
  5908: () => both(5908, (t) => soft(t).replace(/\ufffd{3} SOULo\ufffd BOOK \ufffdi\ufffdt\ufffdibu\ufffd\ufffdo\ufffd/gu, "The Soul of Book Distribution").replace(/Sam\ue048 vāda/gu, "Saṁvāda").replace(/ƙ/g, "k")
    .replace(/S´rì(?=la|\b|\s)/g, "Śrī").replace(/Kes´ ava/g, "Keśava").replace(/Maha¯prabhu/g, "Mahāprabhu").replace(/dìks\.a¯/g, "dīkṣā").replace(/(\p{L})a¯/gu, "$1ā").replace(/mì(?=\b|\s)/g, "mī")),
  6847: () => both(6847, (t) => t.replace(/\ufffd/gu, "").replace(/\ue062/gu, "").replace(/‰g Veda/g, "Ṛg Veda").replace(/K®ṣ√a/g, "Kṛṣṇa").replace(/rΩāsa/g, "rāsa").replace(/\ue04dandwhydoIaskon\?/gu, "and why do I ask on?")),

  6042: () => chapters(rules(6042, RAYS)
    .replace(/^Śrīmad Bhakti Cakora Śrautī Mahāārāāja.*$/m, (l) => l.replace(/([āīūṣṭṅṇḍ])\1+/gu, "$1"))),
  6198: () => chapters(read(6198).map((s) => s.text.replace(/^## (.*) \(\d+\)\n/, "")).join("\n")
    .replace(/^## /gm, "# ").replace("# śrī dāmodarāṣṭakam\n# from śrī padma purāṇa", "# Śrī Dāmodarāṣṭakam\nfrom Śrī Padma Purāṇa").replace("# KRISHNA CHAITANYA MISSION (Regd.)\n", "").replace("# SRI KRISHNA CHAITANYA MISSION\n", "").replace(/hṛ īkeśo/g, "hṛṣīkeśo")),
  5819: () => chapters(rules(5819, [["śrī śrī guru-gaurāṅgau jayataḥ\n## El origen del Ratha-yātrā", "# El origen del Ratha-yātrā\nśrī śrī guru-gaurāṅgau jayataḥ"], ["## PREFACIO", "# Prefacio"], ["## INTRODUCCIÓN", "# Introducción"],
    ["Capítulo Uno\n### PRIMERA HISTORIA", "# Capítulo 1: Primera historia"], ["## CAPÍTULO DOS\n### SEGUNDA HISTORIA", "# Capítulo 2: Segunda historia"], ["## CAPÍTULO TRES\n### GU¦\u009dICHĀ-MANDIRA-MĀRJANA", "# Capítulo 3: Guṇḍichā-mandira-mārjana"],
    ["## CAPÍTULO CUATRO\nMahāprabhu y el rey Pratāparudra", "# Capítulo 4: Mahāprabhu y el rey Pratāparudra"], ["## CAPÍTULO CINCO\n### REUNIÓN EN KURUKṢETRA", "# Capítulo 5: Reencuentro en Kurukṣetra"], ["## CAPÍTULO SEIS\n### KṚṢṆA SE ENCUENTRA CON LAS GOPIS EN KURUKṢETRA", "# Capítulo 6: Kṛṣṇa se encuentra con las gopīs en Kurukṣetra"],
    ["Capítulo Siete\n### HERĀ-PANCAMI", "# Capítulo 7: Herā-pañchamī"], ["Capítulo ocho\n### TERCERA HISTORIA", "# Capítulo 8: Tercera historia"], ["Capítulo Nueve\n### TRAS EL FESTIVAL", "# Capítulo 9: Tras el Festival"],
    ["Capítulo Diez\nLa relación entre Jagannātha Purī y Navadvīpa", "# Capítulo 10: La relación entre Jagannātha Purī y Navadvīpa"], ["Capítulo Once Palabras finales", "# Capítulo 11: Palabras finales"], ["### APÉNDICE", "# Apéndice"], ["### GLOSARIO", "# Glosario"]])
    .replace("MA¥GALĀCARA¦A", "# Maṅgalācaraṇa").replace(/¬g Veda/g, "Ṛg Veda")),
  5834: () => chapters(dash(rules(5834, [["## La Historia del Señor\n", "# La Historia del Señor Jagannātha\n"], ["## La Historia del Señor\n", "La Historia del Señor Jagannātha\n"], ["prefacio\nNuestro venerado", "# Prefacio\nNuestro venerado"], ["## La Historia del Señor\nCapítulo Uno:", "# Capítulo 1: Primera historia"],
    ["Capítulo Dos:", "# Capítulo 2: Segunda historia"], ["Capítulo Tres:", "# Capítulo 3: Guṇḍichā-mandira-mārjana"], ["Capítulo Cuatro:", "# Capítulo 4: Mahāprabhu y el rey Pratāparudra"], ["Capítulo Cinco:", "# Capítulo 5: Reunión en Kurukṣetra"], ["Capítulo Seis:\n\ufffdAquel tiempo pasó\ufffd", "# Capítulo 6: Kṛṣṇa se encuentra con las gopīs en Kurukṣetra\n“Aquel tiempo pasó”"],
    ["Capítulo Siete:", "# Capítulo 7: Herā-pañchamī"], ["Capítulo Ocho:", "# Capítulo 8: Tercera historia"], ["Capítulo Nueve:", "# Capítulo 9: Tras el Festival"], ["Capítulo Diez:\nṛṣṇa es", "# Capítulo 10: La relación entre Jagannātha Purī y Navadvīpa\nKṛṣṇa es"], ["Capítulo Once:", "# Capítulo 11: Palabras finales"]]))),
};

const words = (s) => s.map((x) => x.text).join("\n").match(W) ?? [], known = (w) => (100 * w.filter((x) => x.length < 3 || c.has(x) > 0).length / w.length).toFixed(1);
for (const id of only ? only.split(",").map(Number) : Object.keys(BOOKS).map(Number)) {
  const doc = db.prepare("SELECT title, source FROM docs WHERE id = ? AND deleted IS NULL").get(id);
  log(`#${id}`);
  const was = app(id), now = BOOKS[id]().map((s) => ({ heading: s.heading.trim(), text: s.text.trim() })).filter((s) => s.text);
  const odd = [...new Set(now.map((s) => s.text + s.heading).join("").match(/[^\p{Script=Latin}\p{M}\p{N}\s.,;:!?'"“”‘’()\[\]\-–—…«»*#/|¿¡&_°·§~=+<>•%@©\\]/gu) ?? [])].map((x) => `${x} (${x.codePointAt(0).toString(16)})`);
  const same = JSON.stringify(was) === JSON.stringify(now);
  if (!same) fs.writeFileSync(path.join(out, `${id}.json`), JSON.stringify({ id, title: doc.title, source: doc.source, sections: now }));
  console.log(`#${id} ${doc.title}: ${was.length} → ${now.length} secciones · ${words(was).length} → ${words(now).length} palabras · conocidas ${known(words(was))} → ${known(words(now))} %${same ? " · ya estaba" : ""}${odd.length ? ` · raros: ${odd.join(" ")}` : ""}`);
}
