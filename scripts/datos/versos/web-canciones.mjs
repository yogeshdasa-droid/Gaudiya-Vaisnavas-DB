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

const NUMBER = /^(?:\(\s*(refrain|chorus|invocation|\d+(?:\s*[-–&,]\s*\d+)?)\s*:?\s*\)|(refrain|chorus)\s*:|(\d+(?:\s*[-–&,]\s*\d+)?)\s*[).:]|(?:verse|text)\s+(\d+)\s*:?)\s*/i;
const numberOf = (line) => { const l = line.replace(/^\(!/, "(1").replace(/^\((\d+)\)\s*[-–&,]\s*\((\d+)\)/, "($1-$2)"), m = l.match(NUMBER); return m ? { n: (m[1] ?? m[2] ?? m[3] ?? m[4]).replace(/\s+/g, "").toLowerCase().replace("chorus", "refrain").replace(/[–&,]/, "-"), rest: l.slice(m[0].length).trim() } : null; };
/** a line that is English, and no verse */
const ENGLISH = new Set("the of and is are in with you your his her my who all from when as will not that this have has upon their our by for at was it on she they we be an or like him please o oh me he i to am can do does did what how there if but so then its were had been into which these those only".split(" "));
const english = (l, least = 6, share = 0.25) => { const w = l.toLowerCase().replace(/(?<=\p{L})[-’'](?=\p{L})/gu, "").replace(/[^\p{L}\s]/gu, " ").split(/\s+/).filter(Boolean); return w.length >= least && w.filter((x) => ENGLISH.has(x)).length / w.length > share; };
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
    if (END.test(l) && (where !== "intro" || intro.length > 2)) break;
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
  const from = said.match(/taken from (?:the )?(?:book )?\s*(?:titled |entitled )?(.{3,90}?)\s*(?:\.(?:\s|$)|\(|, )/i)?.[1]?.replace(/^\(.*?\)\s*;?\s*|^[–-]\s*|\s*In this song.*$/g, "").trim() ?? "";
  if (!stanzas.length) problems.push("sin letra");
  const without = stanzas.filter((s) => !s.means && !s.with).length;
  if (without && without < stanzas.length) problems.push(`${without} de ${stanzas.length} estrofas sin traducción`);
  if (loose.length) problems.push(`${loose.length} trozos de traducción sueltos`);
  if (stanzas.some((s) => !s.lines.length)) problems.push("estrofa vacía");
  return { title, author, official, from, said, stanzas: stanzas.filter((s) => s.lines.length), loose, notes, problems };
}

const block = (n, lines, means) => `::: verse${n ? ` ${n[0].toUpperCase()}${n.slice(1)}` : ""}\n${lines.join("\n")}\n:::${means ? `\n\n**Translation.** ${means.replace(/\s*\n\s*/g, " ").replace(/\s+/g, " ").trim()}` : ""}`;
const SIGNS = /[āīūṛṣṇṭḍṁṅñśḥ]/;
// how the song books of the library write who made each song, and the books they are from
const AUTHORS = [
  ["Śrīla Rūpa Gosvāmī", /^(srila )?rupa gos/], ["Śrīla Sanātana Gosvāmī", /^(srila )?sanatana gos/], ["Śrīla Jīva Gosvāmī", /^(srila )?ji[bv]a gos/], ["Śrīla Raghunātha dāsa Gosvāmī", /^(srila )?raghunatha das/],
  ["Śrīla Bhaktisiddhānta Sarasvatī Ṭhākura", /^(srila )?bhaktis+id+hanta/], ["Śrīla Bhaktivinoda Ṭhākura", /^(srila )?bhaktivinod/], ["Śrīla Narottama dāsa Ṭhākura", /^(srila )?narottama? /], ["Śrīla A.C. Bhaktivedānta Svāmī Prabhupāda", /bhaktivedanta s[wv]ami/],
  ["Śrīla Viśvanātha Cakravartī Ṭhākura", /visvanatha? ch?akravart/], ["Śrīla Vṛndāvana dāsa Ṭhākura", /^(srila )?vr[iu]?ndavana? das/], ["Śrīla Locana dāsa Ṭhākura", /^(srila )?loch?ana? das/], ["Śrī Jayadeva Gosvāmī", /^(srila )?jayadeva/], ["Śrīla Kṛṣṇadāsa Kavirāja Gosvāmī", /krsna ?dasa? kaviraj/],
  ["Śrīla Govinda dāsa Kavirāja", /^govinda das/], ["Śrī Vyāsadeva", /vyasa/], ["Śrīla Sārvabhauma Bhaṭṭācārya", /^sarvabhaum/], ["Śrīla Bilvamaṅgala Ṭhākura", /bilvamangala/], ["Śrīla Narahari Sarakāra", /^narahari sar/], ["Śrīla Jagannātha dāsa Bābājī", /^jagannatha das/], ["Śrīla Murāri Gupta", /^murari gupta/], ["Kṛṣṇadāsa", /^krsna ?das$|^krsna ?dasa$/], ["Mīrābāī", /^mira ?bai/],
  ["Śrīla Śrīnivāsa Ācārya", /^srinivasa/], ["Śrīla Mādhavendra Purī", /^madhavendra puri/], ["Śrīla Prabodhānanda Sarasvatī", /prabodhananda/], ["Śrī Vāsudeva Ghoṣa", /^vasu(deva)? ghos/], ["Śrī Śaṅkarācārya", /[sś]ankara? ?ach?arya/], ["Śrī Vidyāpati", /^vidyapati/], ["Śrī Caitanya Mahāprabhu", /^(sri )?(krsna )?ch?aitanya maha/], ["Śrīmad Vallabhācārya", /^vallabha ?ach?ar/],
];
const FROM = [["Stavamālā", /^stava ?mala/], ["Stavāvalī", /^stavavali/], ["Śaraṇāgati", /^sara(na|n)?gati/], ["Gītāvalī", /^gitavali/], ["Prārthanā", /^prarthana$/], ["Prema-bhakti-candrikā", /^prema bhakti ch?andrika/], ["Kalyāṇa-kalpataru", /^kalyana ?kalpa ?taru/], ["Gīta-govinda", /^gita ?govinda/], ["Gīta-mālā", /^gita ?mala/],
  ["Gopāla-campū", /^gopala ?ch?ampu/], ["Stavāmṛta-laharī", /^stavamrta ?lahari/], ["Śrī Kṛṣṇa-saṁhitā", /^(sri )?krsna ?samhita/], ["Harivaṁśa", /^harivamsa/], ["Mukunda-mālā-stotra", /^mukunda ?mala/], ["Śrīmad-Bhāgavatam", /^(srimad ?bhagavatam?|bhaga(vat|vad|vata) puran)/], ["Garga-saṁhitā", /^garga ?samhita/], ["Nṛsiṁha Purāṇa", /^nr?[sr]?simha puran/], ["Padma Purāṇa", /^padma puran/], ["Brahmāṇḍa Purāṇa", /^brahmanda puran/], ["Viṣṇu-dharmottara Purāṇa", /^visnu ?dharmottara/],
  ["Śrī Caitanya-bhāgavata", /^(sri )?caitanya bhagavat/], ["Śrī Caitanya-caritāmṛta", /^(sri )?caitanya caritamrt/], ["Nārada-pañcarātra", /^narada ?pan?caratra/], ["Śrī Brahma-saṁhitā", /^(sri )?brahma ?samhita/], ["Taittirīya Upaniṣad", /^taittiriya/], ["Padāvalī", /^padavali$/], ["Kṛṣṇa-caitanya-carita", /^krsna caitanya carita/], ["Nityānanda-caritāmṛta", /^nityananda caritamrt/], ["Gauḍīya Patrikā", /^gaudiya patrika/], ["Baul Saṅgīta", /^baul sangit/]];
const bareOf = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[-–]/g, " ").replace(/\s+/g, " ").trim();
const called = (list, s) => { const b = bareOf(s), m = list.find(([, re]) => re.test(b)); return !m ? s : list === FROM ? m[0] + (s.match(/\s*(?:[–-] )?((?:volume|chapter|canto|song|verse|text)\b.*)$/i)?.[1]?.replace(/^/, ", ") ?? "") : m[0]; };
/** The letters of a text, each with its place in it: [letters, places]. */
export function placed(s) {
  let out = ""; const at = [];
  for (let i = 0, last = ""; i < s.length; i++) {
    const c = s[i].normalize("NFD")[0].toLowerCase(); if (c < "a" || c > "z") continue;
    if (c === "h" && "kgcjtdpb".includes(last)) continue;
    const x = c === "v" ? "b" : c === "o" ? "a" : c === "y" ? "j" : c;
    if (x === out.at(-1)) { last = c; continue; }
    out += x; at.push(i); last = c;
  }
  return [out, at];
}
/** The lines of a page that has no signs, as the verses of the library write them: line by line, and whole words only. */
function dresser(verses, strange) {
  const text = [], where = []; let n = 0; const all = [];
  for (const v of verses) { const [l] = placed(v); if (l.length < 12) continue; where.push(n); text.push(v); all.push(l); n += l.length + 1; }
  const long = all.join("|"), word = (c) => !!c && /[\p{L}\p{M}]/u.test(c);
  const verseAt = (p) => { let a = 0, b = where.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (where[m] <= p) a = m; else b = m - 1; } return a; };
  return (line) => {
    const [l] = placed(line), ways = new Map(); if (l.length < 12) return null;
    for (let p = long.indexOf(l), tries = 0; p >= 0 && tries < 40; p = long.indexOf(l, p + 1), tries++) {
      const k = verseAt(p), v = text[k], [, at] = placed(v), i = p - where[k], from = at[i]; let to = at[i + l.length - 1] + 1;
      while (word(v[to]) && (i + l.length >= at.length || to < at[i + l.length])) to++; // (a doubled letter, the «h» of «kh», a sign by itself)
      if (word(v[from - 1]) || word(v[to])) continue;
      const got = v.slice(from, to).replace(/\s*\n\s*/g, " ");
      if (SIGNS.test(got) && !/[()[\]\d*|]/.test(got)) ways.set(got, (ways.get(got) ?? 0) + 1);
    }
    // (of several, the one that more of them write; and of those, the one whose words are all known)
    const best = [...ways].sort((a, b) => b[1] - a[1] || strange(a[0], line) - strange(b[0], line)).find((x) => !strange(x[0], line));
    return best ? best[0] + (line.match(/[,;.!?]+$/)?.[0] ?? "") : null;
  };
}
/** The words that are left: the library's verses as a dictionary. Only a word that they write nearly always in the same way (nine of
 *  ten times, and three at least); any other stays as in the page. */
export function speller(verses) {
  const bareWord = (w) => w.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(), forms = new Map(), WORD = /\p{L}[\p{L}\p{M}]*/gu;
  for (const v of verses) for (const w of v.toLowerCase().match(WORD) ?? []) { const k = bareWord(w), m = forms.get(k) ?? forms.set(k, new Map()).get(k); m.set(w, (m.get(w) ?? 0) + 1); }
  const known = new Map();
  for (const [k, m] of forms) { let all = 0, most = 0, form = k; for (const [w, n] of m) { all += n; if (n > most) { most = n; form = w; } } if (most >= 3 && most >= all * 0.9) known.set(k, form); }
  const seen = (w) => forms.get(bareWord(w))?.get(w.toLowerCase()) ?? 0;
  /** how many words of a line are written so only there, and with other letters than in the page (a slip of a scan: «smaranṇa») */
  const strange = (line, page) => { const own = new Set((page.match(WORD) ?? []).map(bareWord)); return (line.match(WORD) ?? []).filter((w) => w.length > 2 && seen(w) < 2 && !own.has(bareWord(w))).length; };
  /** `own`: the words of the song itself, that go first (for its title) */
  const spell = (line, own) => line.replace(WORD, (w) => { const x = /[āīūṛṣṇṭḍñśḥ]/.test(w) ? null : own?.get(bareWord(w)) ?? known.get(bareWord(w)); return !x ? w : w[0] === w[0].toLowerCase() ? x : x[0].toUpperCase() + x.slice(1); });
  const wordsOf = (lines) => { const own = new Map(); for (const w of lines.join(" ").toLowerCase().match(WORD) ?? []) if (SIGNS.test(w) && !own.has(bareWord(w))) own.set(bareWord(w), w); return own; };
  return { spell, strange, wordsOf };
}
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
  // a page that has no signs takes the letter of the books of the library: line by line, only if it is the same letter by letter
  const signedOnes = db.prepare("SELECT best FROM verse_index").all().map((r) => r.best.normalize("NFC")).filter((x) => SIGNS.test(x)), { spell, strange, wordsOf } = speller(signedOnes), dress = dresser(signedOnes, strange);
  let lines = 0, bare = 0;
  const songs = [], have = [], odd = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".html")).sort()) {
    const s = read(fs.readFileSync(path.join(dir, f), "utf8")), page = `${SITE}/${f.slice(0, -5)}`;
    if (!s.stanzas.length) { odd.push(`${s.title || f}: ${s.problems.join(", ")}`); continue; }
    // («Guru Tattva», «Krsna Tattva»: a few mantras in a row, with nobody's name nor what they mean)
    if (!s.author && s.stanzas.length === 1 && !s.stanzas[0].n && !s.stanzas[0].means && !s.loose.length) { odd.push(`${s.title}: fuera (mantras seguidos, sin autor ni traducción)`); continue; }
    const found = s.stanzas.slice(0, 4).map((x) => has(x.lines.join(" "))).filter(Boolean);
    if (found.length >= Math.min(2, s.stanzas.length)) { have.push(`${s.title} = ${found[0]}`); continue; }
    // (a page may have only the «ṅ», that comes from its «ń», or a sign here and there)
    const song = s.stanzas.flatMap((x) => x.lines);
    if ((song.join(" ").match(/[āīūṛṣṇṭḍñśḥ]/g)?.length ?? 0) < song.length * 0.5) for (const x of s.stanzas) { x.lines = x.lines.map((l) => l.replace(/js/g, "jn").replace(/Js/g, "Jn")); x.lines = x.lines.map((l) => { const z = dress(l); if (z) lines++; else bare++; return z ?? spell(l); }); }
    if (s.problems.length) odd.push(`${s.title}: ${s.problems.join(", ")}`);
    songs.push({ heading: `Songs › ${spell(s.title.replace(/\s*[–-]\s*$/, "").trim(), wordsOf(s.stanzas.flatMap((x) => x.lines)))}`, text: text(s, page), marks: SIGNS.test(s.stanzas.map((x) => x.lines.join(" ")).join(" ")), means: s.stanzas.some((x) => x.means) || s.loose.length > 0, author: s.author, from: s.from });
  }
  const extra = more ? JSON.parse(fs.readFileSync(more, "utf8")).sections : [];
  const names = new Set(extra.map((x) => letters(x.heading).slice(0, 26)));
  const all = [...extra, ...songs.filter((x) => !names.has(letters(x.heading).slice(0, 26)))].sort((a, b) => letters(a.heading) < letters(b.heading) ? -1 : 1);
  fs.writeFileSync(out, JSON.stringify({ sections: all.map(({ heading, text }) => ({ heading, text })) }, null, 1));
  console.log(`${all.length} canciones; con signos ${songs.filter((x) => x.marks).length}, con traducción ${songs.filter((x) => x.means).length}, con autor ${songs.filter((x) => x.author).length}; de las páginas sin signos, ${lines} líneas con la letra de un libro y ${bare} palabra por palabra`);
  const by = new Map(); for (const x of songs) by.set(called(AUTHORS, x.author), (by.get(called(AUTHORS, x.author)) ?? 0) + 1); console.log("autores:", [...by].sort((a, b) => b[1] - a[1]).map(([a, n]) => `${a || "(ninguno)"} ${n}`).join(" · "));
  console.log("de:", [...new Set(songs.map((x) => x.from && called(FROM, x.from)))].join(" · "));
  console.log(`ya en un cancionero (${have.length}):\n  ${have.join("\n  ")}`);
  console.log(`por mirar (${odd.length}):\n  ${odd.join("\n  ")}`);
}
