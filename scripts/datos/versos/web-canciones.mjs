// node web-canciones.mjs <carpeta de páginas .html> <salida.json> [otras-canciones.json]      (29-12-2026, Whisper: «trae a tu biblioteca las
// canciones de esa web que te faltan»). Songs that no song book of the library has, from the pages of vaishnavsongs.iskcondesiretree.com
// (one .html for each, called as the page), as one more song book: «Songs from the web» (source web:songs, verse_sets.rs). READ ONLY.
// A page says who wrote it and which book it is from, then the stanzas («(1)», «(Refrain)») and, nearly always, «TRANSLATION» and what
// each one means («1) …»). What it says is kept as it is; only «ń» and «ḿ», that some fonts write for «ṅ» and «ṁ», are put right.
// The songs that a song book already has (its first stanza is there) are left out, and said. A page that is not read well too.
// To the app: ocr/pdfjs/cargar-uno.mjs <puerto> nuevo <salida.json> "Libros/Vaiṣṇava Song Book" "Songs from the web" web:songs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const SITE = "vaishnavsongs.iskcondesiretree.com";
const NAMED = { amp: "&", nbsp: " ", quot: '"', lt: "<", gt: ">", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "—", hellip: "…", shy: "", eacute: "é", larr: "", rarr: "" };
const plain = (h) =>
  h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, "").replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|li|h\d|tr|blockquote)>/gi, "\n").replace(/<[^>]+>/g, "")
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&(\w+);/g, (m, n) => NAMED[n] ?? m)
    .replace(/[\u200b\u00ad]/g, "").replace(/[ \t\u00a0]+/g, " ").normalize("NFC").replace(/ń/g, "ṅ").replace(/Ń/g, "Ṅ").replace(/ḿ/g, "ṁ").replace(/Ḿ/g, "Ṁ");
/** the letters alone, to know a verse however it is written */
export const letters = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z]/g, "").replace(/v/g, "b").replace(/([kgcjtdpb])h/g, "$1").replace(/o/g, "a").replace(/y/g, "j").replace(/ee/g, "i").replace(/(.)\1+/g, "$1");

const NUMBER = /^(?:\(\s*(refrain|chorus|\d+(?:\s*[-–&,]\s*\d+)?)\s*:?\s*\)|(refrain|chorus)\s*:|(\d+(?:\s*[-–&,]\s*\d+)?)\s*[).:]|(?:verse|text)\s+(\d+)\s*:?)\s*/i;
const numberOf = (line) => { const l = line.replace(/^\((\d+)\)\s*[-–&,]\s*\((\d+)\)/, "($1-$2)"), m = l.match(NUMBER); return m ? { n: (m[1] ?? m[2] ?? m[3] ?? m[4]).replace(/\s+/g, "").toLowerCase().replace("chorus", "refrain").replace(/[–&,]/, "-"), rest: l.slice(m[0].length).trim() } : null; };
/** a line that is English, and no verse */
const ENGLISH = new Set("the of and is are in with you your his her my who all from when as will not that this have has upon their our by for at was it on she they we be an or like him please o oh me he i to am can do does did what how there if but so then its were had been into which these those only".split(" "));
const english = (l, least = 6, share = 0.25) => { const w = l.toLowerCase().replace(/[^\p{L}\s]/gu, " ").split(/\s+/).filter(Boolean); return w.length >= least && w.filter((x) => ENGLISH.has(x)).length / w.length > share; };
const MEANING = /^\(?\s*(translations?|meaning)\s*\)?\s*:?\s*$/i;
const END = /^(this entry was posted|post navigation|related songs|listen\s*:|listen to|videos?\s*:|audios?\s*:|download|click here|.* sung by .*|.* [–-] watch videos?)/i;
const AFTER = /^\(?\s*(purports?|remarks?\b.*|extra information.*|explanation|commentary|word for word.*|glossary|audio.*|videos?.*|notes?|related songs.*)\s*\)?\s*:?\s*$/i;

/** One page: { title, author, from, stanzas: [{ n, lines, means }], notes, problems } */
export function read(html) {
  const problems = [], title = plain(html.match(/<h1[^>]*entry-title[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? "").trim();
  const at = html.indexOf("entry-content"), rest = html.slice(html.indexOf(">", at) + 1);
  const end = rest.search(/<\/?(?:footer|nav)\b|class=["'][^"']*(?:entry-meta|entry-utility|post-navigation|yarpp|related)[^"']*["']/i);
  let lines = plain(end > 0 ? rest.slice(0, rest.lastIndexOf("<", end + 1)) : rest).split("\n").map((l) => l.trim());
  const intro = [], stanzas = [], notes = [];
  let where = "intro", here = null, gap = false;
  const loose = [];
  lines = lines.map((l) => l.replace(/^[-–•*]\s*(?=\()/, ""));
  for (const [i, l] of lines.entries()) {
    if (!l) { gap = true; continue; }
    if (END.test(l) && where !== "intro") break;
    if (MEANING.test(l)) { where = "means"; here = null; gap = false; continue; }
    if (AFTER.test(l)) { where = "notes"; notes.push(`**${l.replace(/[:()]/g, "").trim()}**`); gap = false; continue; }
    const num = numberOf(l);
    if (where === "intro" && num && !/ (has written|is taken|this song) /i.test(l)) where = "song";
    // (what they mean, with no title before it: the numbers begin again)
    if (where === "song" && num && stanzas.some((s) => s.n === num.n || s.n === num.n.split("-")[0]) && english(num.rest || (lines.slice(i + 1).find(Boolean) ?? ""), 3, 0.15)) { where = "means"; here = null; }
    if (where === "song" && !num && english(l)) { where = "means"; here = null; }
    if (where === "intro") intro.push(l);
    else if (where === "song") {
      if (num) { here = { n: num.n, lines: [], means: "" }; stanzas.push(here); if (num.rest) here.lines.push(num.rest); }
      else here.lines.push(l);
    } else if (where === "means") {
      if (num) { const both = num.n.match(/^(\d+)-(\d+)$/); here = stanzas.find((s) => s.n === num.n && !s.means) ?? (both && stanzas.find((s) => s.n === both[2] && !s.means)) ?? null; if (here) { here.means = both && here.n !== num.n ? `(${both[1]}–${both[2]}) ${num.rest}` : num.rest; if (both) for (const s of stanzas) if (+s.n >= +both[1] && +s.n < +both[2]) s.with = true; } else loose.push(`(${num.n}) ${num.rest}`); }
      else if (here) here.means += (gap && here.means ? "\n" : " ") + l;
      else loose.push(l);
    } else notes.push(l);
    gap = false;
  }
  const said = intro.join(" ").replace(/\s+/g, " ").trim();
  // a song with no numbers: its verses are what comes after what the page says of it
  if (!stanzas.length) {
    const own = intro.filter((l) => !/this song|has written|official name/i.test(l)), first = own.findIndex((l) => !english(l));
    const until = own.findIndex((l, i) => i > first && english(l)), verse = own.slice(first, until < 0 ? undefined : until), after = until < 0 ? [] : own.slice(until);
    if (first >= 0 && verse.length > 1) { stanzas.push({ n: "", lines: verse, means: [...after, ...loose.splice(0)].join("\n") }); problems.push("sin números"); }
  }
  const author = said.match(/^(.{3,60}?)\s*(?:has written|wrote|composed|is the (?:author|composer))/i)?.[1]?.replace(/^(the )?(song|author)\s*:?\s*/i, "").trim() ?? "";
  const official = said.match(/official name of this song is\s*(.{3,90}?)\s*\.(?:\s|$)/i)?.[1]?.trim() ?? "";
  const from = said.match(/taken from (?:the )?(?:book )?\s*(?:titled |entitled )?(.{3,90}?)\s*(?:\.(?:\s|$)|\(|, )/i)?.[1]?.trim() ?? "";
  if (!stanzas.length) problems.push("sin letra");
  const without = stanzas.filter((s) => !s.means && !s.with).length;
  if (without && without < stanzas.length) problems.push(`${without} de ${stanzas.length} estrofas sin traducción`);
  if (loose.length) problems.push(`${loose.length} trozos de traducción sueltos`);
  if (stanzas.some((s) => !s.lines.length)) problems.push("estrofa vacía");
  return { title, author, official, from, said, stanzas: stanzas.filter((s) => s.lines.length), loose, notes, problems };
}

const block = (n, lines, means) => `::: verse${n ? ` ${n === "refrain" ? "Refrain" : n}` : ""}\n${lines.join("\n")}\n:::${means ? `\n\n**Translation.** ${means.replace(/\s*\n\s*/g, " ").replace(/\s+/g, " ").trim()}` : ""}`;
const SIGNS = /[āīūṛṣṇṭḍṁṅñśḥ]/;
/** how many letters two texts are apart */
function apart(a, b) { let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } return p[b.length]; }
// how the song books of the library write who made each song, and the books they are from
const AUTHORS = [
  ["Śrīla Rūpa Gosvāmī", /^(srila )?rupa gos/], ["Śrīla Sanātana Gosvāmī", /^(srila )?sanatana gos/], ["Śrīla Jīva Gosvāmī", /^(srila )?ji[bv]a gos/], ["Śrīla Raghunātha dāsa Gosvāmī", /^(srila )?raghunatha das/],
  ["Śrīla Bhaktisiddhānta Sarasvatī Ṭhākura", /^(srila )?bhaktis+id+hanta/], ["Śrīla Bhaktivinoda Ṭhākura", /^(srila )?bhaktivinod/], ["Śrīla Narottama dāsa Ṭhākura", /^(srila )?narottama? /], ["Śrīla A.C. Bhaktivedānta Svāmī Prabhupāda", /bhaktivedanta s[wv]ami/],
  ["Śrīla Viśvanātha Cakravartī Ṭhākura", /visvanatha? ch?akravart/], ["Śrīla Vṛndāvana dāsa Ṭhākura", /^(srila )?vr[iu]?ndavana? das/], ["Śrīla Locana dāsa Ṭhākura", /^(srila )?loch?ana? das/], ["Śrī Jayadeva Gosvāmī", /^(srila )?jayadeva/], ["Śrīla Kṛṣṇadāsa Kavirāja Gosvāmī", /krsna ?dasa? kaviraj/],
  ["Śrīla Govinda dāsa Kavirāja", /^govinda das/], ["Śrī Vyāsadeva", /vyasa/], ["Śrīla Sārvabhauma Bhaṭṭācārya", /^sarvabhaum/], ["Śrīla Bilvamaṅgala Ṭhākura", /bilvamangala/], ["Śrīla Narahari Sarakāra", /^narahari sar/], ["Śrīla Jagannātha dāsa Bābājī", /^jagannatha das/], ["Mīrābāī", /^mira ?bai/],
  ["Śrīla Śrīnivāsa Ācārya", /^srinivasa/], ["Śrīla Prabodhānanda Sarasvatī", /prabodhananda/], ["Śrī Vāsudeva Ghoṣa", /^vasu(deva)? ghos/], ["Śrī Śaṅkarācārya", /[sś]ankara? ?ach?arya/], ["Śrī Vidyāpati", /^vidyapati/], ["Śrī Caitanya Mahāprabhu", /^(sri )?(krsna )?ch?aitanya maha/], ["Śrīmad Vallabhācārya", /^vallabha ?ach?ar/],
];
const FROM = [["Stavamālā", /^stava ?mala/], ["Stavāvalī", /^stavavali/], ["Śaraṇāgati", /^sara(na|n)?gati/], ["Gītāvalī", /^gitavali/], ["Prārthanā", /^prarthana$/], ["Prema-bhakti-candrikā", /^prema bhakti ch?andrika/], ["Kalyāṇa-kalpataru", /^kalyana ?kalpa ?taru/], ["Gīta-govinda", /^gita ?govinda/], ["Gīta-mālā", /^gita ?mala/],
  ["Gopāla-campū", /^gopala ?ch?ampu/], ["Stavāmṛta-laharī", /^stavamrta ?lahari/], ["Śrī Kṛṣṇa-saṁhitā", /^(sri )?krsna ?samhita/], ["Harivaṁśa", /^harivamsa/], ["Mukunda-mālā-stotra", /^mukunda ?mala/], ["Śrīmad-Bhāgavatam", /^srimad ?bhagavatam?/]];
const bareOf = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[-–]/g, " ").replace(/\s+/g, " ").trim();
const called = (list, s) => { const b = bareOf(s), m = list.find(([, re]) => re.test(b)); return !m ? s : list === FROM ? m[0] + (s.match(/\s*(?:[–-] )?((?:volume|chapter|canto|song|verse|text)\b.*)$/i)?.[1]?.replace(/^/, ", ") ?? "") : m[0]; };
/** As the song books of the app are written: the author, the stanzas, each with what it means, and where it is from. */
export function text(s, page) {
  const all = !s.stanzas.some((x) => x.means) && s.loose.length ? [`**Translation.** ${s.loose.join(" ").replace(/\s+/g, " ")}`] : s.loose;
  const who = [s.author && called(AUTHORS, s.author), s.from && called(FROM, s.from)].filter(Boolean).join(" – ");
  return [who && `*${who}*`, ...s.stanzas.map((x) => block(x.n, x.lines, x.means)), ...all, ...s.notes, `Page: ${page}`].filter(Boolean).join("\n\n") + "\n";
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [dir, out, more] = process.argv.slice(2);
  const db = new DatabaseSync(path.join(process.env.APPDATA, "com.whispers.biodata", "biodata.db"), { readOnly: true, timeout: 30000 });
  const sets = [...fs.readFileSync(new URL("../../../src-tauri/src/verse_sets.rs", import.meta.url), "utf8").matchAll(/^ {4}\("([^"]+)", "([^"]+)", true\)/gm)].filter((m) => m[1] !== "web:songs");
  // every stanza of the song books, by its letters → the book and its song
  const mine = [];
  for (const [, source, book] of sets) for (const r of db.prepare("SELECT s.heading, s.text FROM sections s JOIN docs d ON d.id = s.doc_id WHERE d.source = ? AND d.deleted IS NULL").iterate(source))
    for (const m of r.text.matchAll(/^::: verse[^\n]*\n([\s\S]*?)\n:::/gm)) mine.push({ l: letters(m[1].replace(/\[[^\]]*\]|\([^)]*\)/g, " ")), at: `${book}: ${r.heading.split(" › ").pop()}` });
  const whole = mine.map((x) => x.l).join("|"), starts = []; { let n = 0; for (const x of mine) { starts.push(n); n += x.l.length + 1; } }
  const has = (s) => { const l = letters(s); for (const k of [l.slice(0, 26), l.slice(8, 34)]) { if (k.length < 20) continue; const i = whole.indexOf(k); if (i >= 0) return mine[starts.findLastIndex((x) => x <= i)].at; } return null; };
  // the verses of the library, with their signs: a page that has none takes the letter of the book that has the same verse
  const books = new Map(); for (const r of db.prepare("SELECT best FROM verse_index").iterate()) if (SIGNS.test(r.best)) { const l = letters(r.best), k = l.slice(0, 9); (books.get(k) ?? books.set(k, []).get(k)).push({ l, best: r.best }); }
  const signed = (lines) => { const l = letters(lines.join(" ")); if (l.length < 25) return null; let best = null; for (const x of books.get(l.slice(0, 9)) ?? []) { if (Math.abs(x.l.length - l.length) > l.length * 0.06) continue; const d = apart(x.l, l); if (d <= l.length * 0.06 && d < (best?.d ?? Infinity)) best = { d, best: x.best }; } return best?.best.split("\n").map((x) => x.trim()).filter(Boolean) ?? null; };
  let dressed = 0, bare = 0;
  const songs = [], have = [], odd = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".html")).sort()) {
    const s = read(fs.readFileSync(path.join(dir, f), "utf8")), page = `${SITE}/${f.slice(0, -5)}`;
    if (!s.stanzas.length) { odd.push(`${s.title || f}: ${s.problems.join(", ")}`); continue; }
    const found = s.stanzas.slice(0, 4).map((x) => has(x.lines.join(" "))).filter(Boolean);
    if (found.length >= Math.min(2, s.stanzas.length)) { have.push(`${s.title} = ${found[0]}`); continue; }
    if (!SIGNS.test(s.stanzas.map((x) => x.lines.join(" ")).join(" "))) for (const x of s.stanzas) { x.lines = x.lines.map((l) => l.replace(/js/g, "jn").replace(/Js/g, "Jn")); const y = signed(x.lines); if (y) { x.lines = y; dressed++; } else bare++; }
    if (s.problems.length) odd.push(`${s.title}: ${s.problems.join(", ")}`);
    songs.push({ heading: `Songs › ${s.title}`, text: text(s, page), marks: SIGNS.test(s.stanzas.map((x) => x.lines.join(" ")).join(" ")), means: s.stanzas.some((x) => x.means) || s.loose.length > 0, author: s.author, from: s.from });
  }
  const extra = more ? JSON.parse(fs.readFileSync(more, "utf8")).sections : [];
  const names = new Set(extra.map((x) => letters(x.heading).slice(0, 26)));
  const all = [...extra, ...songs.filter((x) => !names.has(letters(x.heading).slice(0, 26)))].sort((a, b) => letters(a.heading) < letters(b.heading) ? -1 : 1);
  fs.writeFileSync(out, JSON.stringify({ sections: all.map(({ heading, text }) => ({ heading, text })) }, null, 1));
  console.log(`${all.length} canciones; con signos ${songs.filter((x) => x.marks).length}, con traducción ${songs.filter((x) => x.means).length}, con autor ${songs.filter((x) => x.author).length}; estrofas sin signos: ${dressed} con la letra de un libro, ${bare} como en la página`);
  const by = new Map(); for (const x of songs) by.set(called(AUTHORS, x.author), (by.get(called(AUTHORS, x.author)) ?? 0) + 1); console.log("autores:", [...by].sort((a, b) => b[1] - a[1]).map(([a, n]) => `${a || "(ninguno)"} ${n}`).join(" · "));
  console.log("de:", [...new Set(songs.map((x) => x.from && called(FROM, x.from)))].join(" · "));
  console.log(`ya en un cancionero (${have.length}):\n  ${have.join("\n  ")}`);
  console.log(`por mirar (${odd.length}):\n  ${odd.join("\n  ")}`);
}
