// node mas-cancioneros.mjs <libro> <pdf> <salida.json>   (26-12-2026, Whisper: «haz lo mismo con el Kalyāṇa-kalpataru, el
// Gītāvalī y los demás cancioneros»). More song books of the library, song by song, from their PDF, as cancioneros.mjs does with
// the first four: BOOKS says how each one is read. There are four ways of writing a song book, and nearly all are one of them:
//   numbered   «(1)» over each stanza, and «1) …» what it means, after it or at the end of the song
//   kusakratha «Song 7 (Gāndhāra-rāga)», all the stanzas («1. …») and then what they mean («1. …»)
//   textN      «Song 4», «Text 1»: the stanza, its words with « - », and what it means
//   byLetter   the stanza in one letter, with its «(1)» at the end, and what it means in another
// What a book says before its songs and after them is kept: one section for each part, without « › » in its name.
import fs from "node:fs";
import { named, Song, synonyms, tidy } from "./cancion.mjs";
import { iast, joiner, linesOf, placedLines, wordsOf } from "./lineas-pdf.mjs";

const [which, pdf, out] = process.argv.slice(2);
const sections = [];
const problems = [];
const BV = "Śrīla Bhaktivinoda Ṭhākura";

/** is it English? how many of its words are */
const ENGLISH = new Set("the of and is are in with you your his her my who all from when as will not that this have has upon their our by for at was it on she they we every where having be an or beloved friend lord love like him please mercy o oh their them me he i to am can do does did now one who's whose what how why there here if but so then its were had been being into which these those only very also even just always never without within let may say says said come came go went see know take give given make made no any some such more most than other out up down over after before about each am's thus glories glory feet lotus names name holy".split(" "));
const english = (s) => {
  const w = s.toLowerCase().replace(/[^\p{L}\s]/gu, " ").split(/\s+/).filter(Boolean);
  return w.length ? w.filter((x) => ENGLISH.has(x)).length / w.length : 0;
};

/** The name of a song that has none: how it begins («gaurāṅga bolite habe, pulaka śarīra» → «Gaurāṅga Bolite Habe») */
function nameOf(lines) {
  const clean = (l) => l.replace(/^refrain: /i, "").replace(/\((refrain:?|\d+ times|\d+|x\d+)\)/gi, "").replace(/^\((\S+)\) /, "$1 ").replace(/[“”"`]/g, "").trim();
  const l = lines.map(clean).filter(Boolean);
  let s = l[0] ?? "";
  if (s.replace(/[^\p{L}]/gu, "").length < 11 && l[1]) s = `${s.replace(/[,;.]+$/, "")}${/[!?]$/.test(s) ? "" : ","} ${l[1]}`;
  const at = [...s.matchAll(/[,;?!.]/g)].map((m) => m.index).find((i) => s.slice(0, i).replace(/[^\p{L}]/gu, "").length >= 11);
  if (at) s = s.slice(0, at + (/[?!]/.test(s[at]) ? 1 : 0));
  while (s.length > 46 && s.includes(" ")) s = s.slice(0, s.lastIndexOf(" "));
  return named(s.replace(/-$/, ""));
}

/** The paragraphs of some lines: a new one where they are further apart, or after a short line */
function paragraphs(lines, join) {
  const o = [];
  let prev = null;
  const gaps = lines.map((l, i) => (i && lines[i - 1].page === l.page ? lines[i - 1].y - l.y : 0)).filter((g) => g > 5).sort((a, b) => a - b);
  const usual = gaps[Math.floor(gaps.length / 4)] ?? 14, right = Math.max(...lines.map((l) => l.to));
  for (const l of lines) {
    const s = tidy(l.s);
    const far = prev && prev.page === l.page && prev.y - l.y > usual * 1.35;
    const short = prev && prev.to < right - 90 && /^[\p{Lu}“"([\d*—-]/u.test(s);
    if (!prev || far || short || l.size !== prev.size) o.push(s);
    else o[o.length - 1] = join(o.at(-1), s);
    prev = l;
  }
  return o;
}
const prose = (heading, lines, join) => {
  const p = paragraphs(lines, join);
  if (p.length) sections.push({ heading, text: p.join("\n\n") + "\n", items: [] });
};

/** the lines of all the pages, with their page */
const flat = (pages, keep = () => true) => pages.flatMap((p) => p.lines.map((l) => ({ ...l, s: tidy(l.s), page: p.n, w: p.w }))).filter((l) => l.s && keep(l));

// ------------------------------------------------------------------ «(1)» … «1) …»

/** kind(l): "part", "song", "title", "note", "skip", or nothing; a line «(3)» begins a stanza, and «3) …», what it means */
function numbered(lines, { join, kind, name = () => "", author = () => "", part = "", begins = (l) => /^\(1\)$/.test(l.s) }) {
  let song = null, item = null, state = "", prev = null;
  const start = (l) => { song = new Song(part, name(l), author(l)); sections.push(song); item = null; state = "title"; };
  // (a song of several parts, each with its «(1)»: the one that is still without what it means)
  const of = (n) => song.items.find((i) => i.lines && i.n === n && !i.tr) ?? song.items.find((i) => i.lines && i.n === n);
  for (const l of lines) {
    const k = kind(l, prev, state), s = l.s;
    prev = l;
    if (k === "skip") continue;
    if (k === "part") { part = state === "part" ? part : s.replace(/[*:]+$/, ""); state = "part"; song = null; continue; }
    if (k === "song") { start(l); continue; }
    // (a part that is only one song)
    if (!song && state === "part" && begins(l)) start(l);
    if (!song) { if (state !== "part") problems.push(`sin canción: ${l.page} ${s}`); continue; }
    const n = /^\((\d+(?:[-–]\d+)?)\)$/.exec(s)?.[1], t = /^(\d+(?:[-–]\d+)?)[).] ?(.*)$/.exec(s);
    if (k === "note") { song.items.push({ text: `*${s.replace(/^\[|\]$/g, "")}*` }); state = "note"; continue; }
    if (n) { song.items.push((item = { n, lines: [], syn: "", tr: "" })); state = "lines"; continue; }
    if (/^TRANSLATIONS?$/i.test(s)) { state = "tr"; item = null; continue; }
    // («1-5) …», «(1-3) …»: what several stanzas mean, under the last of them; and that of the refrain)
    const all = state === "tr" && /^\(?\d+[-–](\d+)\) ./.exec(s), again = state === "tr" && /^(?:Refrain:|\(Refrain\)) (.*)$/.exec(s);
    if (all && !of(/^\(?(\d+[-–]\d+)/.exec(s)[1]) && of(all[1])) { item = of(all[1]); item.tr = s.replace(/^\(?(\d+[-–]\d+)\)/, "($1)"); continue; }
    if (again && song.items.some((i) => i.lines && !i.n)) { item = song.items.find((i) => i.lines && !i.n); item.tr = again[1]; continue; }
    if (t && t[2] && (of(t[1]) || state === "tr") && state !== "title") {
      item = of(t[1]);
      if (!item) { problems.push(`traducción sin estrofa: ${l.page} ${s}`); continue; }
      item.tr = t[2];
      state = "tr";
      continue;
    }
    if (state === "title" && k === "title") { (song.titles ??= []).push(s); continue; }
    // («(refrain) …» has no number: what it means is the one in English)
    if (state === "lines" && item && !item.n && item.lines.length && english(s) > 0.25 && /^(\([Rr]efrain:?\):? )?["“'‘]?\p{Lu}/u.test(s)) { item.tr = s.replace(/^\(refrain:?\):? /i, ""); state = "tr"; continue; }
    if (state === "lines" && item && !item.n && item.lines.length && /^\(refrain:?\)/i.test(s)) { item.tr = s.replace(/^\(refrain:?\):? /i, ""); state = "tr"; continue; }
    if (state === "tr") { if (item) item.tr = item.tr ? join(item.tr, s) : s; else problems.push(`suelto: ${l.page} ${s}`); continue; }
    if (state !== "lines" || !item) { song.items.push((item = { n: "", lines: [], syn: "", tr: "" })); state = "lines"; }
    item.lines.push(s);
  }
}

// ------------------------------------------------------------------ «Song 7 (Gāndhāra-rāga)»: «1. …» twice

/** Who made a song says it in its last stanza («bañcita bhela balarāma dāsa»): his name, with the letters of Sanskrit */
const POETS = [
  ["caitanya dāsa", "Caitanya dāsa"], ["kabi-śekhara|śekhara", "Kavi Śekhara"], ["(basu )?rāmānanda( basu)?(?= tāhe| baṇe)", "Rāmānanda Vasu"], ["rāmānanda dāsa|rāmānanda", "Rāmānanda dāsa"], ["balarām\\p{L}*", "Balarāma dāsa"],
  ["rādhā-?ballabha", "Rādhā-vallabha dāsa"], ["ballabha[- ]dās\\p{L}*", "Vallabha dāsa"], ["(e )?rādhā-?mohan\\p{L}*", "Rādhā-mohana dāsa"], ["prema[- ]dās\\p{L}*", "Prema dāsa"], ["gaurasundara dās\\p{L}*", "Gaurasundara dāsa"], ["narottama", "Narottama dāsa Ṭhākura"],
  ["dwija hari-?dāsa", "Dvija Haridāsa"], ["hari-dāsa", "Haridāsa"], ["gokula[- ]dās\\p{L}*", "Gokula dāsa"], ["gopal?a-dāsa|gopāla dāsa|gopālera", "Gopāla dāsa"], ["go?binda dāsa|dāsa gobinda", "Govinda dāsa"], ["bāsu(deba( deba)?)? ghoṣ\\p{L}*", "Vāsudeva Ghoṣa"],
  ["ghanaśyāma", "Ghanaśyāma dāsa"], ["śyāma-dāsa", "Śyāma dāsa"], ["bṛndābana", "Vṛndāvana dāsa Ṭhākura"], ["jñā[nṇ]a[- ]dāsa|jñaṇa dāsa", "Jñāna dāsa"], ["locana", "Locana dāsa Ṭhākura"], ["yadun?ātha|yadu(ra)?", "Yadunātha dāsa"], ["ātmārāma", "Ātmārāma dāsa"], ["kānu ?rāma", "Kānurāma dāsa"], ["kānu", "Kānu dāsa"],
  ["baṁśī", "Vaṁśī dāsa"], ["śibarāma", "Śivarāma dāsa"], ["śibānanda", "Śivānanda Sena"], ["nayanānanda", "Nayanānanda dāsa"], ["paramānanda", "Paramānanda dāsa"], ["debakīnandan\\p{L}*", "Devakīnandana dāsa"], ["ananta dāsera", "Ananta dāsa"], ["anantera", "Ananta Rāya"], ["gupta-dās\\p{L}*", "Gupta dāsa"], ["harirāma", "Harirāma dāsa"],
  ["gaurī-dāsa", "Gaurī dāsa"], ["saṅkarṣaṇa", "Saṅkarṣaṇa"], ["baiṣṇabera āśa", "Vaiṣṇava dāsa"], ["rāmacandra ati|rāmacandrapāda", "Rāmacandra Kavirāja"], ["śacīnandana", "Śacīnandana"], ["kṛṣṇa-dās\\p{L}*", "Kṛṣṇadāsa"], ["narhaari|narahari", "Narahari dāsa"],
].map(([r, n]) => [new RegExp(`(?<!\\p{L})(?:${r})(?!\\p{L})`, "iu"), n]);
const signed = (s) => POETS.map(([r, n]) => [r.exec(s)?.index ?? -1, n]).filter(([i]) => i >= 0).map(([, n]) => n)[0] ?? "";

const SONG_N = /^Song (\d+)(?:\s*\((.*)\))?$/;
function kusakratha(lines, { join, part, author, skip = () => false }) {
  let song = null, item = null, state = "";
  const start = (no, name = "") => { song = new Song(part, name, author); Object.assign(song, { no, trs: [] }); sections.push(song); item = null; state = "lines"; };
  for (const l of lines) {
    if (skip(l)) continue;
    const s = l.s, m = SONG_N.exec(s), poem = l.bold && /^Poem (\d+) (.+)$/.exec(s), p = !m && l.bold && /^(?:\d+\. )?(.+)$/.exec(s);
    if (m) { start(m[1]); song.raga = m[2]; continue; }
    if (poem) { start(poem[1], poem[2]); state = "name"; continue; }
    if (p && state === "name") { song.name = join(song.name, s); continue; }
    if (p) { part = p[1].replace(/^Part \w+: /, ""); song = null; state = ""; continue; }
    const t = /^(\d+)(?: and \d+)?\.\s*(.*)$/.exec(s);
    // (a poem without its name: its stanzas are in italics, and what they mean is not)
    if (l.italic && t?.[1] === "1" && (state === "tr" || !song)) start("");
    else if (l.italic && t && state === "tr") state = "lines";
    if (!song) { problems.push(`sin canción: ${l.page} ${s}`); continue; }
    if (state === "name") state = "lines";
    // (what they mean begins with the «1.» that is in English)
    if (t && state === "lines" && song.items.some((i) => i.lines) && +t[1] <= +item.n) state = "tr";
    if (state === "lines") {
      if (t) { song.items.push((item = { n: t[1], lines: [t[2]], syn: "", tr: "" })); continue; }
      if (!item) song.items.push((item = { n: "1", lines: [], syn: "", tr: "" }));
      if (english(s) > 0.3 && /^[A-Z]/.test(s)) { state = "tr"; song.trs.push(["1", s]); continue; }
      item.lines.push(s);
      continue;
    }
    if (t) song.trs.push([t[1], / and /.test(s.slice(0, 8)) ? s : t[2]]);
    else if (song.trs.length) song.trs.at(-1)[1] = join(song.trs.at(-1)[1], s);
    else song.trs.push(["1", s]);
  }
  for (const x of sections) {
    if (!x.trs) continue;
    const st = x.items.filter((i) => i.lines), same = st.length === x.trs.length;
    // (a number that was jumped: as many stanzas as things they mean, one after another)
    if (same && st.some((i, k) => i.n !== x.trs[k][0])) st.forEach((i, k) => { i.n = String(k + 1); x.trs[k][0] = i.n; });
    for (const [k, [n, s]] of x.trs.entries()) {
      if (x.trs.findIndex((y) => y[0] === n && y[1].slice(0, 30) === s.slice(0, 30)) < k) continue;
      const i = st.find((y) => y.n === n && !y.tr);
      if (i) i.tr = s;
      else { problems.push(`traducción sin estrofa: ${x.no} ${n} ${s}`); st.at(-1).tr = join(st.at(-1).tr, `${n}. ${s}`); }
    }
    for (const i of st) i.lines[0] = i.lines[0].replace(/^\(Refrain\)\s*/i, "refrain: ");
    x.name = x.name ? x.name.replace(/\s*\(.*$/, "") : nameOf(st[0].lines.map((l) => l.replace(/^refrain: /, "")));
    if (!x.author) x.author = signed(st.at(-1).lines.join(" "));
    if (x.raga) x.items.unshift({ text: x.author ? `*${x.raga}*` : x.raga });
  }
}

// ------------------------------------------------------------------ «Song 4», «Text 1»

const PLACE = /^(Text|Texts|Verse) (\d+(?: ?(?:[-–&]|and) ?\d+)?)\s*$|^(Refrain|Text)\b\s*(?:\((.*)\))?\s*$/;
function textN(lines, { join, partOf, title, author, heads, low }) {
  let song = null, item = null, k = "", prev = null, part = "", titles = [], count = 0;
  for (const l of lines) {
    const s = l.s, p = partOf(l, prev);
    if (p) { if (p !== true) part = p; song = null; prev = l; continue; }
    if (/^Song\b\s*\d*\s*$/.test(s)) { song = new Song(part, "", author); sections.push(song); item = null; k = "title"; titles = song.titles = []; count = 0; prev = l; continue; }
    const m = PLACE.exec(s);
    // (a part that is only one song)
    if (!song && m) { song = new Song(part, part, author); song.titles = titles = []; sections.push(song); item = null; count = 0; }
    if (!song) { if (!heads?.(l)) problems.push(`sin canción: ${l.page} ${s}`); prev = l; continue; }
    if (m) {
      const refrain = m[3] === "Refrain";
      if (!refrain) count = m[2] ? +/\d+$/.exec(m[2])[0] : count + 1;
      song.items.push((item = { n: refrain ? "" : (m[2] ?? String(count)).replace(/ ?and ?/, "-").replace(/ /g, ""), lines: [], syn: "", tr: "", refrain }));
      k = "lines";
      prev = l;
      continue;
    }
    if (k === "title" && title(l, titles)) { titles.push(s); prev = l; continue; }
    if (!item) { song.items.push((item = { n: "", lines: [], syn: "", tr: "" })); k = "lines"; }
    // in blocks: the stanza, its words, and what it means
    const gap = prev.page === l.page ? prev.y - l.y > l.size * 1.7 : null;
    const words = / - \S/.test(s) && (/[;:]/.test(s) || k === "syn" || s.split(" - ").length > 2 || english(s) > 0.2);
    if (k === "lines" && item.lines.length && words) k = "syn";
    else if (k === "lines" && item.lines.length && (low ? /^(\.\.\. ?|["“'])?\p{Lu}/u.test(s) : english(s) > 0.3 && /^["“A-ZĀĪŪṚŚṢ]/.test(s))) k = "tr";
    else if (k === "syn" && /\.\.$/.test(item.syn) && !words) k = "tr";
    else if (k === "syn" && item.syn && gap !== false && !words && /\.$/.test(item.syn)) k = "tr";
    else if (k === "syn" && item.syn && !words && !/-$/.test(item.syn) && /^["“'(A-ZĀĪŪṚŚṢ\d]/.test(s) && (gap || /[.?!]["”']?$/.test(item.syn) || (english(s) > 0.3 && s.length > 60))) k = "tr";
    if (k === "lines") item.lines.push(s);
    else item[k] = item[k] ? join(item[k], s) : s;
    prev = l;
  }
  for (const x of sections) {
    if (!x.titles) continue;
    for (const i of x.items) {
      if (i.refrain) i.lines[0] = `refrain: ${i.lines[0] ?? ""}`;
      i.syn = synonyms(i.syn.replace(/\s+-\s+/g, "—"));
    }
    if (!x.items.some((i) => i.n)) x.items.forEach((i, n) => (i.n = String(n + 1)));
  }
}

// ------------------------------------------------------------------ a letter for the stanza, and another for what it means

/** kind(l): "part", "song", "title" (of the song, or who made it), "verse", "tr", "note", "skip" */
function byLetter(lines, { join, kind, part = "", split = () => false }) {
  let song = null, item = null, state = "", prev = null;
  for (const l of lines) {
    const k = kind(l, prev, state), s = l.s;
    if (k === "skip") continue;
    if (k === "part") { part = state === "part" ? `${part} ${s}` : s; state = "part"; song = null; }
    else if (k === "song") {
      if (state === "song" && song && !song.items.length) song.name = `${song.name} ${s}`;
      else { song = new Song(part, s); song.titles = []; sections.push(song); }
      item = null;
      state = "song";
    } else if (!song) problems.push(`sin canción: ${l.page} ${s}`);
    else if (k === "title") song.titles.push(s);
    else if (k === "note") { song.items.push({ text: `*${s}*` }); item = null; state = "note"; }
    else if (k === "verse") {
      if (state !== "verse" || !item || /\(\d+(?:[-–]\d+)?\)$/.test(item.lines.at(-1)) || split(prev, l)) song.items.push((item = { n: "", lines: [], syn: "", tr: "" }));
      item.lines.push(s);
      state = "verse";
    } else {
      // (what the others answer is between the stanza and what it means)
      const last = song.items.findLast((i) => i.lines);
      if (!item && last && !last.tr) item = last;
      if (!item) song.items.push((item = { n: null, text: "" }));
      if (item.n === null) item.text = item.text ? join(item.text, s) : s;
      else item.tr = item.tr ? join(item.tr, s) : s;
      state = "tr";
    }
    prev = l;
  }
  for (const x of sections) {
    if (!x.titles) continue;
    const st = x.items.filter((i) => i.lines);
    // («… (3)»: the number of the stanza; if there is none, by their order)
    for (const i of st) i.lines = i.lines.map((l) => l.replace(/\s*\((\d+(?:[-–]\d+)?)\)\s*$/, (m, n) => ((i.n = n.replace("–", "-")), "")));
    if (!st.some((i) => i.n)) st.forEach((i, n) => (i.n = String(n + 1)));
  }
}

// ------------------------------------------------------------------ the books

const FILE = new URL("letras-gitavali.json", import.meta.url);
/** the PDF of the two Gītāvalīs have the letters of Balaram with a code of their own (taller/descifra.mjs said which) */
const coded = (id, more) => {
  const T = JSON.parse(fs.readFileSync(FILE, "utf8"))[id];
  return (s, font) => [...s].map((c) => more[font]?.[c] ?? T[font]?.[c] ?? (/[\uE000-\uF8FF]/.test(c) ? " " : c)).join("");
};
const helper = (pages) => joiner(wordsOf(pages.flatMap((p) => p.lines.map((l) => l.s))));

const BOOKS = {};

/** Gītāvalī, translated by Daśaratha-suta dāsa: the songs, and an essay about one of them (its verses are quoted) */
BOOKS[6952] = async () => {
  const J = "JNHRIU+Balaram", V = "VZMYRZ+Balaram", R = "RDIOFC+Balaram";
  const pages = await linesOf(pdf, { decode: coded(6952, { [J]: { "\uf03b": "3", "\uf03c": "4", "\uf032": ",", "\uf01c": ",", "\uf03d": "?" }, [V]: { "\uf05b": "/", "\uf05e": "&" }, [R]: { "\uf016": "9" } }) });
  const join = helper(pages), lines = flat(pages);
  // (the notes of the end, and the small number of each one)
  const first = lines.findIndex((l) => l.size === 14), essay = lines.findIndex((l) => /^Purport to the Song Ājñā/.test(l.s)), back = lines.findIndex((l, i) => i > essay && /^Song 2$/.test(l.s));
  prose("Introduction", lines.slice(0, first), join);
  const end = lines.findIndex((l) => /^Thus ends Gītāvalī/.test(l.s));
  const songs = [...lines.slice(first, essay), ...lines.slice(back, end)];
  numbered(songs, {
    join,
    author: () => `${BV} – Gītāvalī`,
    begins: (l) => /^\(1\)$|^premse koho/.test(l.s),
    kind: (l, prev, state) =>
      l.size === 14 ? (/^[—-].*songs?.*[—-]$/i.test(l.s) || state === "part" ? "skip" : "part") : /^Song \d+$/.test(l.s) ? "song" : /^\[.*\]$|^Part \d$/.test(l.s) ? "note" : state === "title" && /^\(?["“'‘—(]?\p{Lu}/u.test(l.s) ? "title" : "",
  });
  for (const s of sections) {
    if (!s.items.length) continue;
    const t = (s.titles ?? []).filter((x) => !/^[(—]/.test(x));
    s.name = nameOf(s.items.find((i) => i.lines)?.lines ?? []);
    // (the «… kī jaya!» of the end, and what is done after them)
    if (/^Premse/.test(s.name)) {
      const [i] = s.items, at = i.lines.findIndex((l) => l.startsWith("("));
      s.name = "Prema-dhvani";
      s.items.push({ text: `*${i.lines.splice(at).join(" ")}*` });
      i.n = "1";
    }
    if (t.length) s.items.unshift({ text: `*${t.join(" – ")}*` });
  }
  prose("Purport to the Song Ājñā-Ṭahal (Vaiṣṇava-siddhānta-mālā)", lines.slice(essay + 1, back), join);
  prose("The end of the Gītāvalī", lines.slice(end), join);
};

/** Gītāvalī, translated by Kuśakratha dāsa, with its word by word */
BOOKS[6990] = async () => {
  const T = "NJCOLB+Balaram", N = "NDFKSE+Balaram";
  const pages = await linesOf(pdf, { decode: coded(6990, { [T]: { "\uf01c": "2", "\uf030": "5", "\uf031": "6", "\uf033": "7", "\uf034": "8", "\uf040": "(", "\uf041": ")" }, [N]: { "\uf055": "–", "\uf04f": "9", "\uf050": "0", "\uf037": "“", "\uf053": ".", "\uf057": "“", "\uf05e": "" } }) });
  const join = helper(pages);
  // («Text 12 śrabaṇera dhārā»: the number and the stanza on one line; and what the raga is, before it)
  const lines = flat(pages).flatMap((l) => {
    const m = /^(?:(\([^)]*\)) )?(Text \d+)(?: (\p{Ll}.*))?$/u.exec(l.s);
    return m && (m[1] || m[3]) ? [m[2], m[3]].filter(Boolean).map((s) => ({ ...l, s })) : [l];
  });
  const ONES = /^(One|Two|Three|Four|Five|Six|Seven|Eight)$/;
  for (const l of lines) l.s = l.s.replace(/r6/g, "ḍ").replace(/\\R/g, "Ṛ").replace(/\\Thā?k/g, "Ṭhāk").replace(/\\A/g, "Ā").replace(/b"P1ho/g, "bho");
  textN(lines.slice(1).filter((l) => !ONES.test(l.s)), {
    join,
    author: `${BV} – Gītāvalī`,
    low: true,
    title: (l, t) => !/^(Text|Refrain)/.test(l.s) && (/^\(.*\)$/.test(l.s) || l.x > 150),
    partOf: (l, prev) => (l.size !== 14 || l.s === "Refrain" ? "" : /^(Part |Pariśiṣṭa|Appendix)/.test(l.s) ? true : prev?.size === 14 && !/^(Part |Appendix)/.test(prev.s) ? true : l.s),
  });
  for (const s of sections) {
    const [t] = [...(s.titles ?? []).filter((x) => !/^\(/.test(x)), ...(s.name ? [s.name] : [])];
    s.name = t ?? nameOf(s.items[0]?.lines.map((l) => l.replace(/^refrain: /, "")) ?? []);
    s.items.unshift(...(s.titles ?? []).filter((x) => x !== t).map((x) => ({ text: `*${x.replace(/^\((.*)\)$/, "$1")}*` })));
  }
};

/** «Song 7 (Gāndhāra-rāga)»: the songs about Lord Gaurāṅga of many poets, and the Padāvalī of Govinda dāsa */
/** words that the book itself has joined, or with a slip */
const APART = [["mayaāgama", "maya āgama"], ["ḍharaaṅga", "ḍhara aṅga"], ["nityānandaānandera", "nityānanda ānandera"], ["karuṇāyaabanī", "karuṇāya abanī"], ["dāsaāśa", "dāsa āśa"], ["karinuāpani", "karinu āpani"], ["sakalaaṅga", "sakala aṅga"], ["prakaṭilaāmāra", "prakaṭila āmāra"], ["acyutopendraadhokṣaja", "acyutopendra adhokṣaja"], ["narhaari", "narahari"], ["bhañjanadurita", "bhañjana durita"], ["pathasabe", "patha sabe"], ["swpaane", "swapane"]];
const apart = (l) => ({ ...l, s: APART.reduce((s, [a, b]) => s.replace(a, b), l.s) });
BOOKS[6107] = async () => {
  const pages = await linesOf(pdf, { decode: iast });
  const lines = flat(pages).map(apart), first = lines.findIndex((l, i) => i && l.bold);
  kusakratha(lines.slice(first + 1), { join: helper(pages), part: "", author: "", skip: (l) => l.bold && /^(The Acaryas' Songs|Glorifying Lord Gauranga)$/.test(l.s) });
};
BOOKS[6116] = async () => {
  const pages = await linesOf(pdf, { decode: iast });
  // (a stanza that lost its number)
  const lines = flat(pages).slice(2).map(apart), at = lines.findIndex((l) => /^taṁhī banī aparūpa/.test(l.s));
  lines[at].s = "3. " + lines[at].s;
  for (let i = at + 1; /^\p{Ll}|^\d\. \p{Ll}/u.test(lines[i].s); i++) lines[i].s = lines[i].s.replace(/^(\d)\. /, (m, n) => `${+n + 1}. `);
  kusakratha(lines, { join: helper(pages), part: "Padāvalī", author: "Śrīla Govinda dāsa Kavirāja – Padāvalī" });
};

/** Kalyāṇa-kalpataru, translated by Daśaratha-suta dāsa: typed without the signs of Sanskrit (so its words stay as they are; the
 *  names of its songs and of its parts, with them), each stanza with its «(1)» and what it means after it */
const KALYANA = [
  ["Maṅgalācaraṇa", "Vande Vṛndāṭavī-candraṁ", "Jaya Jaya Śrī-Caitanya Patita-pāvana"],
  ["1. Upadeśa", "Dīkṣā-guru-kṛpā Kori Mantra-upadeśa", "Mana Re, Keno Miche Bhajicho Asār", "Mana, Tumi Bhālabāsa Kāmera Taraṅga", "Mana Re, Tumi Baḍa Sandigdha-antara", "Mana, Tumi Baḍa-i Pāmara", "Mana, Keno E Saṁśaya", "Mana, Tumi Paḍile Ki Chāra", "Mana, Yogī Ha’te Tomāra Vāsanā", "Ohe Bhāi, Mana Keno Brahma Ha’te Cāya", "Mana Re, Keno Āra Varṇa-abhimāna",
    "Mana Re, Keno Koro Vidyāra Gaurava", "Rūpera Gaurava Keno Bhāi", "Mana Re, Dhana-mada Nitānta Asāra", "Mana, Tumi Sannyāsī Sājite Keno Cāo", "Mana, Tumi Tīrthe Sadā Rata", "Dekho Mana, Vrate Jena Nā Hao Ācchanna", "Mana, Tumi Baḍa-i Cañcala", "Mana, Tore Boli E Bāratā", "Ki Āra Bolibo Tore Mana", "Keno Mana, Kāmere Nācāo Prema-prāya"],
  ["2. Upalabdhi – Anutāpa-lakṣaṇa", "Āmi Ati Pāmara Durjana", "Sādhu-saṅga Nā Hoilo Hāya", "Ore Mana, Karmera Kuhare Gelo Kāla", "Ore Mana, Ki Vipada Hoilo Āmāra", "Ore Mana, Kleśa-tāpa Dekhi Je Aśeṣa"],
  ["2. Upalabdhi – Nirveda-lakṣaṇa", "Ore Mana, Bhālo Nāhi Lāge E Saṁsāra", "Ore Mana, Bāḍibāra Āśā Keno Koro", "Ore Mana, Bhukti-mukti-spṛhā Koro Dūra", "Durlabha Mānava-janma Labhiyā Saṁsāre", "Śarīrera Sukhe, Mana, Deho Jalāñjali"],
  ["2. Upalabdhi – Sambandha-abhidheya-prayojana-vijñāna", "Ore Mana, Boli Śuno Tattva-vivaraṇa", "Apūrva Vaiṣṇava-tattva", "Cij-jaḍera Dvaita Jini Korena Sthāpana", "Jīvana-samāpti-kāle Koribo Bhajana"],
  ["3. Ucchvāsa – Prārthanā Dainyamayī", "Kabe Śrī-Caitanya More Koribena Dayā", "Āmi To’ Durjana Ati Sadā Durācāra", "Bhavārṇave Poḍe Mora Ākula Parāṇa", "Viṣaya-vāsanā-rūpa Cittera Vikāra", "Āmāra Samāna Hīna Nāhi E Saṁsāre"],
  ["3. Ucchvāsa – Prārthanā Lālasāmayī", "Kabe Mora Śubha-dina Hoibe Udaya", "Śrī-guru-vaiṣṇava-kṛpā Kata Dine Habe", "Āmāra Emana Bhāgya Kata Dine Habe", "Caitanya-candrera Līlā-samudra Apāra", "Kabe Mora Mūḍha Mana Chāḍi Anya Dhyāna", "Hari Hari Kabe Mora Habe Heno Dina", "Kabe Mui Vaiṣṇava Cinibo Hari Hari", "Kṛpā Koro Vaiṣṇava Ṭhākura", "Kabe Habe Heno Daśā Mora", "Hā Hā Mora Gaura-kiśora", "Hā Hā Kabe Gaura-Nitāi", "Kabe Āhā Gaurāṅga Boliyā"],
  ["3. Ucchvāsa – Vijñapti", "Gopīnātha, Mama Nivedana Śuno", "Gopīnātha, Ghucāo Saṁsāra-jvālā", "Gopīnātha, Āmāra Upāya Nāi", "Śrī-Rādhā-Kṛṣṇa-pada-kamale Mana"],
  ["3. Ucchvāsa – Nāma-kīrtana", "Kali-kukkura-kadana Jadi Cāo", "Vibhāvarī Śeṣa, Āloka-praveśa"],
  ["3. Ucchvāsa – Rūpa-kīrtana", "Janama Saphala Tāra, Kṛṣṇa-daraśana Jāra"],
  ["3. Ucchvāsa – Guṇa-kīrtana", "Bahirmukha Ho’ye, Māyāre Bhajiye", "Śuno, He Rasika Jana, Kṛṣṇa-guṇa Agaṇana"],
  ["3. Ucchvāsa – Līlā-kīrtana", "Jīve Kṛpā Kori’, Golokera Hari", "Yamunā-puline, Kadamba-kānane"],
  ["3. Ucchvāsa – Rasa-kīrtana", "Kṛṣṇa-vaṁśī-gīta Śuni’, Dekhi’ Citra-paṭakhāni"],
].flatMap(([part, ...songs]) => songs.map((name) => ({ part, name })));
BOOKS[6438] = async () => {
  const pages = await linesOf(pdf), join = helper(pages);
  const lines = flat(pages, (l) => !/^[-\s]*$/.test(l.s)), at = (r, from = 0) => lines.findIndex((l, i) => i >= from && r.test(l.s));
  // (typed with lines that were cut: a paragraph ends only where there is a blank one)
  const text = (from, to) => {
    const o = [];
    lines.slice(from, to).forEach((l, i, a) => {
      const p = a[i - 1], blank = p && (p.page !== l.page ? /[.!?"):]$/.test(p.s) && /^[A-Z"]/.test(l.s) && p.s.length > 45 && l.s.length > 60 : p.y - l.y > 14);
      if (!p || blank) o.push(l.s);
      else o[o.length - 1] = join(o.at(-1), l.s);
    });
    return o;
  };
  const intro = at(/^INTRODUCTION$/), contact = at(/^Anyone desiring information/), outline = at(/^BASIC OUTLINE/), index = at(/^INDEX OF SONGS/), first = at(/^INTRODUCTORY PRAYER by/), end = at(/^END OF KIRTAN$/);
  sections.push({ heading: "Introduction", text: [...text(intro + 1, contact), "## The Desire-tree of Auspiciousness", ...text(outline + 1, index)].join("\n\n") + "\n", items: [] });
  let song = null, item = null, k = 0, state = "", prev = null;
  const start = (title) => { const { part, name } = KALYANA[k++] ?? { part: "¿?", name: title }; song = new Song(part, name, `${BV} – Kalyāṇa-kalpataru`); if (title) song.items.push({ text: `*${title}*` }); sections.push(song); item = null; state = "title"; };
  const nice = (s) => s.replace(/^.*?SONG \w+( - )?/, "").replace(/^\w\) \w+-KIRTANA( - )?/, "").replace(/^Introduction: /, "").replace(/\p{Lu}{2,}/gu, (w) => (/^(vs|OF|TO|IN|AT|FOR|AND|THE|IS|ON|AS|BY|WITH|ARE|INTO)$/.test(w) ? w.toLowerCase() : w[0] + w.slice(1).toLowerCase())).replace(/^\p{Ll}/u, (c) => c.toUpperCase());
  for (let i = first; i < end; i++) {
    const l = lines[i], s = l.s, gap = !prev || prev.page !== l.page || prev.y - l.y > 14;
    prev = l;
    if (/^(INTRODUCTORY PRAYER by|AUSPICIOUS INVOCATION|Introduction: Siksa|B\) RUPA|E\) RASA)/.test(s) || /^(NAMA KIRTANA, )?SONG (\w+)( |$)/.test(s)) {
      start(/^AUSP/.test(s) ? "Auspicious Invocation and Description of the Desire-tree of Auspiciousness" : /^INTROD/.test(s) ? "Introductory Prayer" : nice(s));
      continue;
    }
    if (/^((FIRST|SECOND|THIRD) BRANCH|THUS END THE|PART I|SECTION I|[A-E]\) \w+-KIRTANA)/.test(s)) { song = null; continue; }
    // (what is said under the name of a part)
    if (!song) continue;
    const m = /^\((\d+)\) (.*)$/.exec(s) ?? (state === "tr" && /Names of Lord Caitanya/.test(song.items[0]?.text) ? /^(\d+)\) (.*)$/.exec(s) : null);
    if (state === "title" && !m && !song.items.length) { song.items.push({ text: `*${nice(s)}*` }); continue; }
    if (state === "title" && !m) { if (/^\p{Lu}+$|^bhatiyari\)$/u.test(s) || /^\w+\)$/.test(s)) song.items[0].text = song.items[0].text.replace(/\*$/, ` ${s}*`); else problems.push(`¿título? ${l.page} ${s}`); continue; }
    if (/^Translation and purport$/.test(s)) { song.items.splice(1, 0, { text: "*Translation and purport by His Divine Grace A. C. Bhaktivedanta Svami Prabhupada*" }); state = "tr"; item = null; continue; }
    if (/^by His Divine Grace A\. C\./.test(s)) continue;
    if (m && !/^["'(]*\p{Lu}/u.test(m[2])) { song.items.push((item = { n: m[1], lines: [m[2]], syn: "", tr: "" })); state = "lines"; continue; }
    if (m) { item = song.items.find((x) => x.lines && x.n === m[1]); if (!item) { problems.push(`traducción sin estrofa: ${l.page} ${s}`); continue; } item.tr = m[2]; state = "tr"; continue; }
    if (state === "lines" && gap && !/ - \S/.test(s) && !/^["'(]*\p{Lu}/u.test(s)) { item.lines.push(s); continue; }
    if (state === "lines" && / - /.test(s) && english(s) > 0.1) { item.syn = s; state = "syn"; continue; }
    if (state === "syn" && !(gap && /^\p{Lu}/u.test(s))) { item.syn = join(item.syn, s); continue; }
    if (!item) { problems.push(`suelto: ${l.page} ${s}`); continue; }
    state = "tr";
    item.tr = item.tr ? join(item.tr, s) : s;
  }
  for (const s of sections) for (const i of s.items) if (i.syn) i.syn = synonyms(i.syn.replace(/\s+-\s+/g, "—"));
  if (k !== KALYANA.length) problems.push(`canciones: ${k} de ${KALYANA.length}`);
};

/** Gīta-mālā (Daśaratha-suta dāsa, Nectar Books), 80 songs in five chapters, typed without signs. The names are of here, by how each
 *  song begins (those of the first chapter, without the «hari he!» that all of them have). Each thing has its letter: the headings
 *  in 18 points, the number and what it means in bold, the stanza in italics. */
const GITA_MALA = [
  ["1. Yāmuna-bhāvāvalī", "Ohe Prabhu Dayāmaya", "Tomāra Īkṣaṇe Haya", "Para-tattva Vicakṣaṇa", "Jagatera Vastu Jata", "Tumi Sarva-guṇa-yuta", "Tomāra Gambhīra Mana", "Māyā-baddha Jata-kṣaṇa", "Dharma-niṣṭhā Nāhi Mora", "Heno Duṣṭa Karma Nāi", "Nija-karma-doṣa-phale", "Anya Āśā Nāhi Jāra", "Tava Pada-paṅkajinī", "Bhramite Saṁsāra-vane", "Tomāra Caraṇa-padma",
    "Tavāṅghri Kamala-dvaya", "Āmi Sei Duṣṭa-mati", "Āmi Aparādhī Jana", "Aviveka-rūpa Ghana", "Agre Eka Nivedana", "Tomā Chāḍi’ Āmi Kabhu", "Strī-puruṣa-deha-gata", "Veda-vidhi-anusāre", "Tomāra Je Śuddha-bhakta", "Śuno He Madhu-mathana", "Āmi Nara-paśu-prāya", "Tumi Jagatera Pitā", "Āmi To’ Cañcala-mati"],
  ["2. Kārpaṇya-pañjikā", "Āmi Ati Dīna-mati"],
  ["3. Śoka-śātana", "Pradoṣa-samaye Śrīvāsa-aṅgane", "Praveśiyā Antaḥpure", "Dhana, Jana, Deha, Geha Kṛṣṇe Samarpaṇa", "Sabu Meli’ Bālaka-bhāga Vicāri’", "Śrīvāsa-vacana Śravaṇa Koriyā", "Prabhura Vacana Takhana Śuniyā", "Gorācāndera Ājñā Peye", "Pūrṇa-cid-ānanda Tumi", "Bāndhilo Māyā Je-dina Ho’te", "Śrīvāse Kohena Prabhu", "Śrīvāsera Prati Caitanya-prasāda", "Mṛta Śiśu Lo’ye Tabe", "Nadīyā-nagare Gorā-carita Amṛta"],
  ["4. Rūpānuga-bhajana-darpaṇa", "Śrī-guru Śrī-Gaura-candra", "Bahu-janma-bhāgya-vaśe", "Yoga Yāga Saba Chāra", "Chāḍi’ Anya Abhilāṣa", "Śraddhā-devī Nāma Jāra", "Rūpānuga Tattva-sāra", "Rasera Ādhāra Jini", "Jei Rati Janme Jāra", "Madhurera Sthāyi-bhāva", "Rati, Prema, Sneha, Māna", "Raty-āsvāda Hetu Jata", "Śrī-Nanda-nandana Dhana", "Su-ramya Madhura-smita", "Su-ramyādi Guṇa-gaṇa",
    "Śrī-Kṛṣṇa Sevibo Boli’", "Nāyikāra Śiromaṇi", "Rādhā-Kṛṣṇa-guṇa-gāna", "Pañca-sakhī Madhye Cāra", "Parama-caitanya Hari", "Kṛṣṇa Kṛṣṇa-bhakta-gata", "Vibhāvita Rati Jabe", "Sthāyi-bhāvāviṣṭa-citta", "Nirveda Viṣāda Mada", "Sādhāraṇī Samañjasā", "Śrī Ujjvala Rasa-sāra", "Darśana Āśleṣānvita", "Sandarśana Saṁsparśana", "Rasa-tattva Nitya Jaiche", "Kṛṣṇera Jateka Khelā"],
  ["5. Siddhi-lālasā", "Kabe Gaura-vane", "Dekhite Dekhite", "Heno Kāle Kabe", "Pālya-dāsī Kori’", "Cintāmaṇi-maya Rādhā-kuṇḍa-taṭa", "Nirjana Kuṭīre", "Śrī-rūpa-mañjarī Kabe", "Varaṇe Taḍit", "Vṛṣabhānu-sutā-caraṇa-sevane", "Śrī-Kṛṣṇa-virahe"],
].flatMap(([part, ...songs]) => songs.map((name) => ({ part, name })));
BOOKS[6743] = async () => {
  const pages = await linesOf(pdf), join = helper(pages);
  const lines = flat(pages, (l) => !(l.y < 90 && /^\d+$/.test(l.s))), first = lines.findIndex((l) => l.s === "Introduction");
  const intro = [];
  let k = 0, song = null, item = null, state = "intro", par = null, prev = null;
  const text = (l, to) => { if (par && l.x < 85) par.s = join(par.s, l.s); else to.push((par = { s: l.s })); };
  const start = () => { const { part, name } = GITA_MALA[k++] ?? { part: "¿?", name: "¿?" }; song = new Song(part, name, `${BV} – Gīta-mālā`); song.notes = []; sections.push(song); item = null; };
  for (const l of lines.slice(first)) {
    const s = l.s, title = l.bold && l.size > 15;
    if (title) {
      par = null;
      if (/^Song \d+$/.test(s)) { start(); state = "title"; song.title = ""; }
      else if (state === "title") song.title = song.title ? `${song.title} ${s}` : s;
      else if (/^\d+\) /.test(s)) { if (!song || song.name !== "Āmi Ati Dīna-mati") start(); song.items.push({ text: `*${s}*` }); state = "stanza"; item = null; }
      else if (/^Introduction to Chapter/.test(s)) { intro.push({ s: `## ${s.replace(/One$/, "1").replace(/Two$/, "2").replace(/Three$/, "3")}: ${["Yāmuna-bhāvāvalī", "Kārpaṇya-pañjikā", "Śoka-śātana", "Rūpānuga-bhajana-darpaṇa", "Siddhi-lālasā"][intro.filter((x) => /^## Introduction to/.test(x.s)).length]}` }); state = "intro"; }
      else if (/^Basic Outline/.test(s)) intro.push({ s: `## ${s}` });
      else if (l.size < 20 && s !== "Introduction" && !/-/.test(s)) problems.push(`¿título? ${l.page} ${s}`);
      else if (l.size > 20) state = "chapter";
      continue;
    }
    if (state === "intro") { text(l, intro); continue; }
    const n = /^\((\d+(?:-\d+)?)\)$/.exec(s);
    if (n && l.bold) { song.items.push((item = { n: n[1], lines: [], tr: "" })); state = "stanza"; par = null; continue; }
    if (/^- ?ref\b/.test(s)) { song.after.push(`<small>${s.replace(/^- ?/, "").replace(/ ?-$/, "")}</small>`); state = "after"; continue; }
    if (s === "TRANSLATION") { state = "tr"; continue; }
    // (the invocation of the fourth chapter is one stanza, with no number)
    if (state === "title" && song.title === "Invocation" && l.italic) { song.items.push((item = { n: "", lines: [], tr: "" })); state = "stanza"; prev = null; }
    if (state === "title") { text(l, song.notes); continue; }
    if (l.italic && !l.bold && state === "stanza") {
      if (!item || item.tr || item.said) { song.items.push((item = { n: /^\*(\d+)\)/.exec(song.items.at(-1).text)[1], lines: [], tr: "", said: true })); }
      item.said = false;
      // (several stanzas in one: a blank line between them)
      if (item.lines.length && prev?.page === l.page && prev.y - l.y > 25) item.lines.push("");
      item.lines.push(s);
      prev = l;
      continue;
    }
    // (what is said of the last lines of the song, that is not in bold, too)
    if ((l.bold || state === "tr") && item) { state = "tr"; item.tr = item.tr ? join(item.tr, s) : s; continue; }
    problems.push(`suelto: ${l.page} ${s}`);
  }
  for (const s of sections) s.items.unshift(...(s.title ? [{ text: `*${s.title.replace(/\.$/, "").replace(/^\p{Ll}/u, (c) => c.toUpperCase())}*` }] : [{ text: "*A Diary of Selfish Humility*" }]), ...s.notes.map((n) => ({ text: n.s })));
  sections.unshift({ heading: "Introduction", text: intro.map((x) => x.s).join("\n\n") + "\n", items: [] });
  if (k !== GITA_MALA.length) problems.push(`canciones: ${k} de ${GITA_MALA.length}`);
};

/** the lines of each page from the top to the bottom (some PDF give them out of order) */
const down = (pages) => { for (const p of pages) p.lines.sort((a, b) => (Math.abs(a.y - b.y) > 2 ? b.y - a.y : a.x - b.x)); return pages; };
/** a stanza or what it means that goes on in the next line */
const add = (item, k, s, join) => (item[k] = item[k] ? join(item[k], s) : s);

/** Kirtan Guide of the Śrī Chaitanya Sāraswat Maṭh, tenth edition: the name in a big letter, who made it, the stanza in bold and
 *  «J1I …» what it means; the contents of its first pages say the part of each song */
BOOKS[6561] = async () => {
  const pages = down(await linesOf(pdf)), join = helper(pages), first = 9, last = 345;
  const parts = [];
  let named_ = "";
  for (const p of pages) if (p.n > 2 && p.n < 8) for (const l of p.lines) {
    if (l.size === 18 && l.italic) named_ = tidy(l.s).replace(/Krishna/, "Kṛṣṇa");
    else if (/ \d+$/.test(l.s)) { const n = +/(\d+)$/.exec(l.s)[1]; if (!parts.length || n > parts.at(-1).to) { if (parts.at(-1)?.name !== named_) parts.push({ name: named_, from: n, to: n }); parts.at(-1).to = n; } }
  }
  const partOf = (n) => parts.findLast((p) => p.from <= n)?.name || "Vandanā";
  const letters = (s) => s.replace(/āhṣkur|ṣhākur|ṇhṣkur/g, "Ṭhākur").replace(/Rakāak/g, "Rakṣak").replace(/Goswṣmī/g, "Goswāmī").replace(/Mahṣrṣj/g, "Mahārāj").replace(/Swṣmī/g, "Swāmī").replace(/Pṣvan/g, "Pāvan").replace(/Janṣrdan/g, "Janārdan").replace(/Dṣs/g, "Dās").replace(/Vāndṣvan/g, "Vṛndāvan").replace(/Rāpa/g, "Rūpa").replace(/Chandraāekhara/g, "Chandraśekhara");
  let song = null, item = null, state = "", number = "";
  const lines = flat(pages.filter((p) => p.n >= first && p.n <= last), (l) => !/^[\\[\s∂>]*$/.test(l.s)).map((l) => ({ ...l, s: l.s.replace(/\s*[\\[]$/, "").replace(/^\[\s*/, "") }));
  lines.forEach((l, i) => {
    let s = l.s;
    if (l.y > 650 && s.startsWith(String(l.page))) { s = s.slice(String(l.page).length).trim(); if (!s) return; }
    if (/^J\d+I$/.test(s)) { number = s.slice(1, -1); return; }
    const big = l.size === 24 && l.italic;
    if (big || ((l.size === 20 || l.size === 21) && l.italic && /^Song \d|^Śrita/.test(s))) {
      if (/^Song/.test(s) && !song.no) { Object.assign(song, { name: `${song.name} – ${s}`, no: s }); return; }
      if (/^Song/.test(s)) s = `${song.name.replace(/ – Song.*/, "")} – ${s}`;
      else if (state === "name") { song.name = join(song.name, s); return; }
      song = new Song(partOf(l.page), s);
      if (/ – Song/.test(s)) song.no = s;
      sections.push(song);
      item = null; number = ""; state = "name";
      return;
    }
    if (!song) { song = new Song("Vandanā", "Vandanā"); sections.push(song); }
    if (l.italic && l.size > 15) { song.items.push({ text: `*${s}*` }); item = null; state = "note"; return; }
    if (/Murali/.test(l.font) || (l.size === 12 && /^(by Śrī|Composed by|Edited by|Śrīla Bhakti Ra)/.test(s))) {
      const by = letters(s).replace(/^Composed by /, "by ");
      if (!song.items.some((x) => x.lines) && !song.author && /^by /.test(by) && song.name !== "Vandanā") song.author = by.slice(3);
      else if (state === "verse") { item.refs = item.refs ? `${item.refs} ${by}` : by; return; }
      else if (item?.text !== undefined && state === "note2") item.text = item.text.replace(/\*$/, ` ${by}*`);
      else song.items.push((item = { text: `*${by}*` }));
      state = "note2";
      return;
    }
    if (/Palaka|^Times-Bold$/.test(l.font)) {
      if (/^Part \d$/.test(s)) { song.items.push({ text: `*${s}*` }); item = null; state = "note"; return; }
      const v = /^J(\d+)I (.*)$/.exec(s);
      if (v) { [, number, s] = v; if (state === "verse") state = ""; }
      if (state !== "verse") { song.items.push((item = { n: number, lines: [], syn: "", tr: "" })); number = ""; }
      item.lines.push(s);
      state = "verse";
      return;
    }
    const m = /^J?(\d+(?:[-–]\d+)?)I\s*(.*)$/.exec(s);
    if (m) s = m[2];
    if (!item?.lines) { if (state === "text") item.text = join(item.text, s); else song.items.push((item = { text: s })); state = "text"; return; }
    if (m && item.tr) { song.items.push((item = { n: m[1], lines: [], syn: "", tr: "" })); problems.push(`traducción sin estrofa: ${l.page} ${s}`); }
    if (m) item.n = m[1];
    add(item, "tr", s, join);
    state = "tr";
  });
  for (const x of sections) {
    const st = x.items.filter((i) => i.lines);
    // (each «· … kī jaya!», a line)
    if (x.name === "Jaya Dhvani") st[0].lines = st[0].lines.join("\n").split(/^· /m).filter(Boolean).map((l) => l.trim().split("\n").reduce(join));
    // (several stanzas together and then what they mean, one by one: as many lines for each)
    st.forEach((i, k) => {
      const all = [i];
      while (st[k + all.length]?.lines.length === 0) all.push(st[k + all.length]);
      if (!i.lines.length || all.length < 2) return;
      if (!i.n) { x.items.splice(x.items.indexOf(i), 1, { text: `*${i.tr}*` }); all.shift(); }
      const many = all.map((y) => { const [a, b = a] = y.n.split(/[-–]/).map(Number); return b - a + 1; }), each = i.lines.length / many.reduce((a, b) => a + b, 0), lines = [...i.lines];
      if (Number.isInteger(each)) all.forEach((y, j) => (y.lines = lines.splice(0, each * many[j])));
      else problems.push(`estrofas juntas: ${x.name} ${i.n}`);
    });
    if (!st.some((i) => i.n)) st.forEach((i, n) => (i.n = String(n + 1)));
  }
};

/** Śrī Gauḍīya Gīti-guccha, in Spanish: the name and who made it in the middle, the stanza too, with its «(1)», and what it means from
 *  side to side. Its letters: some of a code of their own, and the songs that were added, in that of Balaram */
const PALATINO = { "Š": "ṇ", "\x90": "ṣ", "\x8d": "ṛ", "ˆ": "ṁ", "˜": "ṭ", "‰": "ṅ", "ƒ": "ḥ", "\x81": "ḍ", "μ": "Ṭ", "\x80": "ā", "…": "ī", "®": "Ś", "\x8f": "ś", "™": "ū", "¬": "Ṛ", "±": "Ṣ", "š": "Ā", "ä": "ā", "ŀ": "l" };
BOOKS[6114] = async () => {
  const pages = down(await linesOf(pdf, { decode: (s, font) => (/Garamond/.test(font) ? iast(s) : [...s].map((c) => PALATINO[c] ?? c).join("")) })), join = helper(pages);
  const lines = flat(pages, (l) => l.y > 45), at = (r, from = 0) => lines.findIndex((l, i) => i >= from && r.test(l.s));
  const PARTS = [[/^Maṅgalācaraṇa$/, "Maṅgalācaraṇa y praṇāmas"], [/^Śrī Guru-Paramparā$/, "Bhajanas"], [/^Prasāda-Sevāya$/, "Prasāda y ārati"], [/^Canciones sánscritas$/, "Canciones sánscritas"], [/^Guru-Caraṇa-Kamala/, "Canciones hindis"]];
  const first = at(/^Maṅgalācaraṇa$/), index = at(/^Índice de versos$/);
  let end = lines.findIndex((l, i) => i > first && l.page > 180 && l.x < 90 && /^1\. /.test(l.s));
  while (end > 0 && lines[end - 1].x > 120) end--;
  let song = null, item = null, state = "", part = "", said_ = null;
  for (const l of lines.slice(first, end)) {
    const s = l.s.replace(/^EEssttrriibbiilllloo::$/, "Estribillo:"), middle = Math.abs((l.x + l.to) / 2 - l.w / 2) < 14 && l.x > 95, title = middle && l.size >= 11 && l.size < 11.5;
    if (title && (state !== "title" || song.titled)) {
      const p = PARTS.find(([r]) => r.test(s));
      if (p) part = p[1];
      if (/^(Canciones sánscritas|Ārati Kīrtanas)$/.test(s)) { song = null; continue; }
      song = new Song(part, s.replace(/^Ṣrī/, "Śrī"));
      sections.push(song);
      item = null; state = "title";
      continue;
    }
    if (!song) { problems.push(`sin canción: ${l.page} ${s}`); continue; }
    if (title) { song.name = join(song.name, s); continue; }
    // («1) chaya vega – los seis impulsos…»: what some words are, to the foot of the page)
    if (/^\d\) chaya /.test(s)) { said_ = { text: s }; said_.page = l.page; song.items.push(said_); continue; }
    if (said_?.page === l.page) { said_.text = join(said_.text, s); continue; }
    if (/^Ālī! Mhāne Lālī/.test(s)) continue;
    if (state === "title" && middle && !song.author && /^(de )?Śrī(la)? .*(Ṭh[aā]kura|Gosvāmī|[dD]āsa|Mahārāja|[ĀA]cārya)$/.test(s)) { song.author = s.replace(/^de /, "").replace("Ṭhak", "Ṭhāk"); continue; }
    // (where a verse is from, under it)
    if (state === "refs") { item.refs = join(item.refs, s); if (/\)/.test(s)) { const [a, b] = item.refs.split(/\)\s*/); item.refs = `${a})`; if (b) item.tr = b; state = "verse"; } continue; }
    if (state === "verse" && /^\(\p{Lu}/u.test(s) && (/\d|Gosvāmī|stotr|Ṭhākura/.test(s) || !/\)/.test(s)) && english(s) < 0.3) { item.refs = s; if (!/\)/.test(s)) state = "refs"; continue; }
    if (state === "title" && middle && l.size === 10 && !song.items.length && !/\(\d+\)$/.test(s) && !/^\(/.test(s) && !/italic/i.test(l.font)) { song.author = song.author ? `${song.author} ${s}` : s.replace(/^de /, ""); continue; }
    if (middle && l.size === 10 && !/italic/i.test(l.font) && (/^\(.*\)$|^\[.*\]$|^Canto /.test(s)) && !/^\(\d+\)$/.test(s)) { song.items.push({ text: `*${s.replace(/^\((.*)\)$/, "$1")}*` }); item = null; state = "note"; continue; }
    if (s !== "Estribillo:" && (middle || l.x > 95) && (middle || l.x < 400) && (middle || (/italic/i.test(l.font) || l.size === 10.6))) {
      if (state !== "verse" || !item?.lines || /\(\d+(?:[-–]\d+)?\)$/.test(item.lines.at(-1))) song.items.push((item = { n: "", lines: [], syn: "", tr: "" }));
      item.lines.push(s);
      state = "verse";
      continue;
    }
    if (item?.lines) { add(item, "tr", s, join); state = "tr"; }
    else { if (state === "text") item.text = join(item.text, s); else song.items.push((item = { text: s })); state = "text"; }
  }
  for (const x of sections) {
    const st = x.items.filter((i) => i.lines);
    for (const i of st) i.lines = i.lines.map((l) => l.replace(/\s*\((\d+(?:[-–]\d+)?)\)\s*$/, (m, n) => ((i.n = n.replace("–", "-")), ""))).filter(Boolean);
    if (!st.some((i) => i.n)) st.forEach((i, n) => (i.n = String(n + 1)));
    // (who made it, in the letter of the stanza)
    if (!x.author && /^Śr[iī](la)? (Śrīmad|Bhakti|Jayadeva|Rūpa|Vidyāpati)(?!\p{Ll})/u.test((st[0]?.lines[0] ?? "").replace("Bhaktivinoda", "Bhakti-"))) x.author = st[0].lines.shift().replace(/^Śrila/, "Śrīla").replace("Ṭhakura", "Ṭhākura").replace(/Gosvami$/, "Gosvāmī");
    for (const i of st) i.lines = i.lines.map((l) => l.replace("rādhevṛṣabhānu", "rādhe vṛṣabhānu"));
  }
  // (each «… kī jaya!», a line of one stanza)
  const jaya = sections.find((x) => x.name === "Jaya-Dhvani").items, at_ = jaya.findIndex((i) => i.text);
  jaya.splice(at_, 1, { n: "1", lines: jaya[at_].text.split(/(?<=(?:jaya|bol)!) /), syn: "", tr: "" });
  for (const x of sections) for (const i of x.items) { const m = i.lines && /^(\([^)]*\d[^)]*\)) (.*)$/.exec(i.tr); if (m && !i.refs) { i.refs = m[1]; i.tr = m[2]; } }
  // (each one of the instructions begins with its number)
  const said = [];
  for (const l of lines.slice(end, index)) { if (/^\d+\. /.test(l.s) || l.x > 120 || !said.length || /^\D{0,3}$/.test(said.at(-1))) said.push(l.s); else said[said.length - 1] = join(said.at(-1), l.s); }
  sections.push({ heading: "Instrucciones", text: said.join("\n\n") + "\n", items: [] });
};

/** the letters that some fonts have for those of Sanskrit */
const swap = (map) => (s) => [...s].map((c) => map[c] ?? c).join("");

/** Kīrtanīyaḥ Sadā Hariḥ: each song with who made it under its name, the stanza in heavy italics with its «(1)», and what it means */
const DRONA = { "‰": "ā", "È": "ī", "Î": "ṇ", "Á": "ś", "Ò": "ṣ", "Â": "ṛ", "«": "Ś", "‡": "ṁ", "ˆ": "ṭ", "Ô": "ñ", "¸": "ū", "Ú": "ḍ", "Ï": "ṅ", "˘": "ḥ", "÷": "Ṭ", "í": "’", "ƒ": "Ā", "Û": "u̐", "˝": "ā̐", "ı": "õ", "ì": "“", "î": "”", "…": "Ī", "Ÿ": "Ḥ", "ë": "‘" };
BOOKS[6422] = async () => {
  const pages = down(await linesOf(pdf, { from: 2, decode: swap(DRONA) })), join = helper(pages), lines = flat(pages.filter((p) => p.n !== 3 && p.n !== 4 && p.n < 55), (l) => !/ScaBook/.test(l.font) || l.size === 11 || l.size === 12).map((l) => ({ ...l, s: l.s.replace(/\\/g, "") }));
  // (a song with two names)
  const two = lines.findIndex((l) => l.s === "or" && l.size === 9);
  if (!/^Hari Hari! Kṛpā/.test(lines[two - 1]?.s) || !/^Govinda Gop/.test(lines[two + 1]?.s)) problems.push("la canción de dos nombres");
  lines.splice(two - 1, 3, { ...lines[two - 1], s: "Hari Hari! (Govinda Gopīnātha!) Kṛpā Kori’" });
  const first = new Song("Kīrtanas", "Śrī Śikṣāṣṭakam (1)");
  first.items.push({ n: "1", lines: lines.filter((l) => l.page === 2).map((l) => l.s) });
  sections.push(first);
  byLetter(lines.filter((l) => l.page > 4 && l.page < 54), {
    join,
    part: "Kīrtanas",
    kind: (l) => (l.size === 12 && l.bold ? "song" : l.size === 7 ? "title" : /bold/i.test(l.font) ? "verse" : l.size === 10 && l.italic ? "note" : "tr"),
  });
  const last = new Song("Kīrtanas", "Śrī Śikṣāṣṭakam (8)");
  last.items.push({ n: "8", lines: lines.filter((l) => l.page === 54).map((l) => l.s) });
  for (const s of sections.slice(1)) {
    s.author = s.titles.join(" ").replace(/^Śrila/, "Śrīla").replace(/hakura/, "hākura").replace(/ (Das|Dās|Dāsa|D‰sa)\b/, " dāsa").replace("dasa", "dāsa");
    // (what the others answer, between the stanzas: one paragraph)
    s.items = s.items.flatMap((i, k, a) => (i.text?.startsWith("*") && a[k - 1]?.text?.startsWith("*") ? ((a[k] = a[k - 1]), (a[k - 1].text += ` ${i.text}`), []) : [i]));
  }
  for (const s of [first, last]) s.author = "Śrī Caitanya Mahāprabhu";
  sections.push(last);
};

/** «Song Name: … / Author: …», «(1)», «TRANSLATION», «1) …»: three collections of the same hand. The letters with signs are apart */
const vsb = (part, by) => async () => {
  const fix = (s) => s.replace(/ń/g, "ṅ").replace(/ḿ/g, "ṁ").replace(/ǵ/g, "ṛ").replace(/\bofthe\b/g, "of the").replace(/\b(saintly|Lord|of|the)(devotees|Gauranga)\b/g, "$1 $2").replace(/\bVaisnavasare\b/, "Vaisnavas are");
  const pages = await placedLines(pdf, { gap: 0.1 }), join = helper(pages);
  const seen = new Map(), alone = /^(inauspicious|These|nighttime|Krsnadasa|Advaitacandra)$/;
  for (const p of pages) for (const l of p.lines) for (const w of l.s.match(/\p{L}+/gu) ?? []) seen.set(w, (seen.get(w) ?? 0) + 1);
  // («theVaisnavas»: two words that lost the space between them)
  const apart = (w) => {
    if (seen.get(w) > 1 || w.length < 5 || alone.test(w) || /[^A-Za-z]/.test(w)) return w;
    for (let i = 2; i < w.length - 1; i++) if (seen.get(w.slice(0, i)) > 1 && seen.get(w.slice(i)) > 1) return `${w.slice(0, i)} ${w.slice(i)}`;
    return w;
  };
  const lines = flat(pages).slice(1).map((l) => ({ ...l, s: fix(english(l.s) > 0.2 ? l.s.replace(/\p{L}+/gu, apart) : l.s) }));
  numbered(lines, {
    join,
    part,
    author: () => by,
    name: (l) => l.s.replace(/^Song Name: ?/, ""),
    kind: (l, prev, state) => (/^Song Name:/.test(l.s) ? "song" : l.bold && !/^TRANSLATION/.test(l.s) ? "title" : ""),
  });
  for (const s of sections) {
    const t = (s.titles ?? []).reduce((o, x) => (/^(Official Name|Author|Book Name):/.test(x) ? [...o, x] : [...o.slice(0, -1), `${o.at(-1) ?? ""} ${x}`]), []), of = (k) => t.find((x) => x.startsWith(k))?.slice(k.length + 1).trim();
    const n = nameOf(s.items.find((i) => i.lines)?.lines ?? []);
    s.typed = s.name;
    if (n) s.name = n;
    const o = of("Official Name"), b = of("Book Name");
    if (o || b) s.items.unshift({ text: `*${[o, b].filter(Boolean).join(" – ")}*` });
  }
};
BOOKS[6117] = vsb("Songs by Narottama dāsa Ṭhākura", "Śrīla Narottama dāsa Ṭhākura");
BOOKS[6199] = vsb("Songs by Bhaktisiddhānta Sarasvatī Ṭhākura", "Śrīla Bhaktisiddhānta Sarasvatī Ṭhākura");
BOOKS[6090] = vsb("Songs by Rūpa Gosvāmī", "Śrīla Rūpa Gosvāmī");

/** The songs of the Gītāvalī about the Nāmāṣṭaka: «Song 1», its rāga, «(1)» and «1) …» after each stanza */
BOOKS[6434] = async () => {
  const pages = await linesOf(pdf, { decode: iast }), join = helper(pages), lines = flat(pages);
  numbered(lines.slice(lines.findIndex((l) => /^Song 1$/.test(l.s))), { join, part: "Śrī Nāmāṣṭaka", author: () => `${BV} – Gītāvalī`, kind: (l) => (/^Song \d$/.test(l.s) ? "song" : /^\[.*\]$/.test(l.s) ? "note" : "") });
  for (const s of sections) s.name = nameOf(s.items.find((i) => i.lines).lines);
};

/** Śrī Kīrtanāmṛtam Bindu: the names of its songs are written in many ways, so they are here, as they come: how the line begins, and
 *  the name and who made it when it does not say them well */
const BINDU = `# Maṅgalācaraṇa
Mangalacarana|Maṅgalācaraṇa
Bhajo Gaurāṅga
# Maṅgala-āroti Kīrtans
Maṅgala-āroti Kīrtan (1)|Maṅgala-āroti Kīrtan (1) – Gaura-līlā
Maṅgala-āroti Kīrtan (2)|Maṅgala-āroti Kīrtan (2) – Kṛṣṇa-līlā
# Morning Kīrtans in Rādhā-kuṇḍa
Āśraya Koriya Vando|Āśraya Koriya Vando (Śrī Guru-mahimā)|Śrī Sanātana dāsa
Śrī Vaiṣṇava-Vandanā|Śrī Vaiṣṇava-vandanā|Śrī Devakīnandana dāsa Ṭhākura
Jay Jay Guru Gośai|Jay Jay Guru Gośāi
Ei-bāro Karunā koro|Ei-bāra Karuṇā Korô|Śrīla Narottama dāsa Ṭhākura
Ki-rūpe Pāibo Sevā|Ki-rūpe Pāibô Sevā|Śrīla Narottama dāsa Ṭhākura
Nitāi-pada-kamala|Nitāi-pada-kamala|Śrīla Narottama dāsa Ṭhākura
Gaurāṅgera Du’ṭī Pada||Śrīla Narottama dāsa Ṭhākura
Rādhā-Kṛṣṇa Prāṇa Mora||Śrīla Narottama dāsa Ṭhākura
Vaiṣnava Vandana|Vaiṣṇava-vandanā (Bhajare Āmāra Mana)
# Nagara-saṅkīrtana Kīrtans – Śrī Madangopāl Goswāmī
1. Shyam japo|Shyam Japo Shyam Japo
2. Bolo bhai|Bolo Bhai Nitai Nitai
3. Krishna bole|Krishna Bole Bahu Tule
Lahore Lahore|Lahore Lahore Braja Prem
# Śrī Guru Kīrtans
Śrī Guru-caraṇa-padma|Śrī Guru-caraṇa-padma|Śrīla Narottama dāsa Ṭhākura
Jaya Jaya Śrī Guru|Jaya Jaya Śrī Guru Prema-kalpataru|Vaiṣṇava dāsa
# Dhāma and Śrī Tulasī Parikramā Kīrtans
Jaya Rādhe, Jaya Kṛṣṇa|Jaya Rādhe, Jaya Kṛṣṇa, Jaya Vṛndāvana|Śrī Kṛṣṇadāsa
Śrī Nāma Saṅkīrtana|Hari Haraye Namaḥ Kṛṣṇa (Śrī Nāma-saṅkīrtana)|Śrīla Narottama dāsa Ṭhākura
Śrī Tulasī-Evening Kīrtan (1)|Śrī Tulasī Evening Kīrtan (1)|Śrī Kṛṣṇadāsa
Śrī Tulasī-Evening Kīrtan (2)|Śrī Tulasī Evening Kīrtan (2)|Candraśekhara Kavi
# Kīrtans before and after Hari-kathā
Jay Jay Nityānandādvaita|Jay Jay Nityānandādvaita-Gaurāṅga
Jay Jay Rādhe-Kṛṣṇa Govinda (1)
Jaya Jaya Rādhe Kṛṣṇa Govinda (2)
Bhoga-ārati Kīrtan|Bhoga-ārati Kīrtan (Bhajo Patita-uddhāraṇa)|Śrīla Narottama dāsa Ṭhākura
Mahā-prasāda seva Kīrtan|Mahā-prasāda-sevā Kīrtan|Śrīla Bhaktivinoda Ṭhākura
# Evening Ārati Kīrtans
Bhali Gauracander|Bhali Gauracānder Āroti Boni|Vīra-vallabha dāsa
Jaya Jaya Rādhāji go|Jaya Jaya Rādhājī Go Śaraṇa Tohāri|Manohara dāsa
Śrī Madan Gopāl’s|Śrī Madana-gopāla’s Evening Ārati|Śrīla Raghunātha dāsa Gosvāmī
Jaya Jaya Gauracānder|Jaya Jaya Gauracānder Āratiko Śobhā|Śrīla Bhaktivinoda Ṭhākura
Jaya Jaya Rādhā-Kṛṣṇa Yugala|Jaya Jaya Rādhā-Kṛṣṇa Yugala-milana|Śrīla Bhaktivinoda Ṭhākura
# Adhivāsa Kīrtans
Jaya re Jaya re|Jaya Re Jaya Re Gaura Śrī Śacīnandana
Adhivas Kirtan at|Adhivāsa Kīrtan at Advaita’s House
Inviting the Devotees|Inviting the Devotees to the Festival
Jaya Jaya Navadvipa|Jaya Jaya Navadvīpa Mājh|Vaṁśī dāsa
Dadhi Mangal|Dadhi-maṅgala Kīrtan|Yadunandana dāsa
Nagara Bhramiyā|Nagara Bhramiyā Āmāra
# Gaurāṅga Kīrtans
Gaurāṅga Bolite Habe|Gaurāṅga Bolite Habe|Śrīla Narottama dāsa Ṭhākura
Āre Bhāi! Bhajô|Āre Bhāi! Bhajô Mora Gaurāṅga-caraṇa|Śrīla Narottama dāsa Ṭhākura
Yadi Gauranga Nahito|Yadi Gaurāṅga Nahito|Vāsudeva Ghoṣa
Emôna Gaurāṅga Binā|Emôna Gaurāṅga Binā Nāhi Ār|Śrīla Premānanda dāsa Ṭhākura
Emôna Śacīra Nandana|Emôna Śacīra Nandana Bine|Śrīla Premānanda dāsa Ṭhākura
Mana re! Kahô Nā|Mana Re! Kahô Nā Gaura Kathā|Śrīla Narahari Sarakāra
Ohe! Premera Ṭhākura|Ohe! Premera Ṭhākura Gorā
Gaurāṅga Tumi More|Gaurāṅga Tumi More|Śrī Vāsudeva Ghoṣa
Śrī Gaurīdāsa-mandire|Śrī Gaurīdāsa-mandire|Śrī Gaurīdāsa Paṇḍita
Ke Ĵābi Ke Ĵābi|Ke Ĵābi Ke Ĵābi Re Bhāi|Śrīla Locana dāsa Ṭhākura
Jaya Jaya Jagannātha|Jaya Jaya Jagannātha Śacīra-nandana|Śrī Vāsudeva Ghoṣa
# Nityānanda Kīrtans
Nitāi Guṇa-maṇi|Nitāi Guṇa-maṇi|Śrīla Locana dāsa Ṭhākura
Akrodha Paramānanda|Akrodha Paramānanda|Śrīla Locana dāsa Ṭhākura
Nitāi Mora Jīvana-dhana|Nitāi Mora Jīvana-dhana|Śrīla Locana dāsa Ṭhākura
Ānanda-kanda|Ānanda-kanda Nitāi-canda|Rādhā-vallabha dāsa
Jaya Jaya Nityānanda|Jaya Jaya Nityānanda Rohiṇī-kumāra|Śrīla Vṛndāvana dāsa Ṭhākura
# Nitāi-Gaurāṅga and Their Associates
Parama Karuna|Parama Karuṇa|Śrīla Locana dāsa Ṭhākura
Śrī Kṛṣṇa Caitanya Prabhu|Śrī Kṛṣṇa Caitanya Prabhu Doyā Korô More|Śrīla Narottama dāsa Ṭhākura
Nitāi-Gaura-nāma
Jaya Nanda-nandana|Jaya Nanda-nandana|Śrīla Govinda dāsa Kavirāja
Nadīyāra Ghāṭe Bhāi|Nadīyāra Ghāṭe Bhāi|Kṛṣṇadāsa
E’lo Gaura-rasa-nadī
Yaṅ Kali Rūpa|Yaṅ Kali Rūpa Śarīra Na Dharata|Śrī Mādhava dāsa
Ĵe Ānilo Prema-dhana|Ĵe Ānilô Prema-dhana|Śrīla Narottama dāsa Ṭhākura
Saptadvīpa Dīpta|Saptadvīpa Dīpta Kôri’
Jaya Jaya Gadādhara|Jaya Jaya Gadādhara Paṇḍita Gosā̃i|Śrī Śivānanda Sena
Jaya Jaya Advaita|Jaya Jaya Advaita Ācārya Doyāmoy
# Rādhā-Kṛṣṇa Bhajans
Niśānta-līlā
Jaya Radha Madhava|Jaya Rādhā-Mādhava|Śrīla Bhaktivinoda Ṭhākura
Rādhikā-Caraṇa-Reṇu|Rādhikā-caraṇa-reṇu|Śrīla Narottama dāsa Ṭhākura
Mādhava, Bahuta Minati|Mādhava, Bahuta Minati Kôri Toya|Śrī Vidyāpati
Sôi, Kebā Śunāilo|Sôi, Kebā Śunāilô Śyāma-nāma
Hari Hari! Kabe Mora|Hari Hari! Kabe Mora Hôibe Sudina?|Śrīla Narottama dāsa Ṭhākura
Kothāy Go Prema-mayi|Kothāy Go Prema-mayi Rādhe
# Preaching to the Mind
Bhajahu Re Mana|Bhajahu Re Mana|Śrīla Govinda dāsa Kavirāja
Hari Hari! Biphale|Hari Hari! Biphale Janama Goṅāinu|Śrīla Narottama dāsa Ṭhākura
Avatāra-sāra|Avatāra-sāra|Śrīla Locana dāsa Ṭhākura
Bhajô Bhajô Hari|Bhajô Bhajô Hari
Vrajendra-nandana|Vrajendra-nandana Bhaje Jei Jana
E Ghora Saṁsāre|E Ghora Saṁsāre|Kṛṣṇadāsa
Gaurā Pahũ|Gorā Pahũ Nā Bhajiyā Mainu|Śrīla Narottama dāsa Ṭhākura
Bandhu-saṅge
# Śrī Nāma Kīrtans
A Garland of the Holy Names (1)|A Garland of the Holy Names (1) – Jaya Rādhā Mādhava|Śrīla Narottama dāsa Ṭhākura
A Garland of the Holy Names (2)|A Garland of the Holy Names (2) – Jaya-dhvani
Short Kirtans|Short Kīrtans
# Sanskrit Songs and Aṣṭakas
Śrī Gurvāṣṭakam|Śrī Gurvāṣṭakam|Śrīla Viśvanātha Cakravartī Ṭhākura
Śrī Śrī Rādhikā Pāda-Padme|Śrī Śrī Rādhikā-pāda-padme Vijñapti|Śrīla Rūpa Gosvāmī
Śrī Madhurāṣṭakam|Śrī Madhurāṣṭakam|Śrīmad Vallabhācārya
Śrī Rādhā-Kṛpā-Kaṭākṣa|Śrī Rādhā-kṛpā-kaṭākṣa-stava-rāja
Jay Jay Guru Gośai|Jay Jay Guru Gośāi (Bengali pronunciation)`.split("\n");
BOOKS[6367] = async () => {
  const pages = await linesOf(pdf, { from: 7 }), join = helper(pages);
  const lines = flat(pages), from = lines.findIndex((l) => /^Śrī Kīrtanāmṛtam Bindu - Intr/.test(l.s)), first = lines.findIndex((l, i) => i > from && /^Mangalacarana$/.test(l.s)), end = lines.findIndex((l, i) => i > first && /^Index$/.test(l.s));
  prose("Introduction", lines.slice(from + 1, first), join);
  let song = null, item = null, k = 0, state = "", part = "", prev = null, short = "";
  const next = () => { while (BINDU[k]?.startsWith("# ")) part = BINDU[k++].slice(2); return BINDU[k]?.split("|"); };
  for (const l of lines.slice(first, end)) {
    const s = l.s.replace(/^1ovinda/, "govinda").replace(/^3Jay/, "Jay").replace(/\bprabhuand\b/i, "Prabhu and"), t = next(), before = prev;
    prev = l;
    if (t && s.startsWith(t[0]) && !(l.bold && t[0] !== "Bhajo Gaurāṅga")) {
      song = new Song(part, t[1] || t[0], t[2] ?? "");
      sections.push(song);
      k++; item = null; state = "title";
      // («Name – (While Hindi…»: what is said of it, on the same line)
      const more = / – (\(While .*)$/.exec(s)?.[1];
      if (more) { song.items.push((item = { n: null, text: more })); state = "tr"; }
      continue;
    }
    if (l.bold || (l.size === 19.4 && l.x > 100 && /^\p{Ll}/u.test(s))) {
      // (each of the short ones, a song)
      const m = song.short || /^Short/.test(song.name) ? /^(\d)\. (.*)$/.exec(s) : null;
      if (/^Short/.test(song.name)) { short = song.part; song = null; sections.pop(); }
      if (m) { song = new Song(short, nameOf([m[2]])); song.short = true; sections.push(song); item = null; }
      if (state !== "verse" || !item || /\(\d+\)$/.test(item.lines.at(-1)) || m) song.items.push((item = { n: "", lines: [], syn: "", tr: "" }));
      item.lines.push(m ? m[2] : s);
      state = "verse";
      continue;
    }
    // (what is said under the name of a song or of a part)
    if (state === "title" && l.size === 19.4 && before.size === 19.4 && !/^\(honouring|^Advaita gri/.test(s)) continue;
    if (/^(Alankars|\(Additional|\(Radha-Govinda and|\(The following|\(A variation|\(honouring|Advaita grihe|\(Spoken)/.test(s) || (state === "title" && /^(Sakhi-vrinde|\()/.test(s))) { if (state === "note") song.items.at(-1).text = song.items.at(-1).text.replace(/\*$/, ` ${s}*`); else song.items.push({ text: `*${s}*` }); item = null; state = "note"; continue; }
    if (/^(Nagar Sankirtan Kirtans|Goswami$|Morning Kirtans in|\(A sequence|Prankrishna Baba\)|Āśraya koriya vando,|Gosai, Ei|pada kamala, G|prana mor, B|(Śrī Guru|Gauranga|Nityananda|Adhivas|Śrī Nāma) K[iī]rtans$|(Dhām &|Kīrtans before|Evening Ārati K|Nitai-Gauranga & |Radha-Krishna Bh|Preaching to|Sanskrit Songs))/.test(s)) continue;
    if (!item) { song.items.push((item = { n: null, text: "" })); }
    if (item.n === null) item.text = item.text ? join(item.text, s) : s;
    else add(item, "tr", s, join);
    state = "tr";
  }
  if (k < BINDU.length) problems.push(`canciones: falta ${BINDU[k]}`);
  for (const x of sections) {
    const st = x.items?.filter((i) => i.lines) ?? [];
    for (const i of st) i.lines = i.lines.map((l) => l.replace(/\s*\((\d+)\)\s*$/, (m, n) => ((i.n = n), ""))).filter(Boolean);
    if (!st.some((i) => i.n)) st.forEach((i, n) => (i.n = String(n + 1)));
  }
};

/** Daily Kīrtana Handbook: its names are in small capitals, letter by letter: they are here as they come (a line of them, a name) */
const NM = "Śrī Śrīmad Bhaktivedānta Nārāyaṇa Gosvāmī Mahārāja", ND = "Śrīla Narottama dāsa Ṭhākura", RG = "Śrīla Rūpa Gosvāmī", VC = "Śrīla Viśvanātha Cakravartī Ṭhākura", KG = "Śrī Śrīmad Bhakti Prajñāna Keśava Gosvāmī Mahārāja";
const HANDBOOK = `# Jaya-dhvani
Praṇāma-mantra for Tulasī-devī
Praṇāma-mantra for the Vaiṣṇavas
# Predawn – Guru-vandanā
Śrī Gurvāṣṭakam|${VC}
Śrī Prabhupāda-padma-stavakaḥ|Śrīla Bhakti Rakṣaka Śrīdhara Gosvāmī Mahārāja
# Predawn – Maṅgala-ārati
Śrī Maṅgala-ārati|${KG}
Vibhāvarī-śeṣa|${BV}
# Predawn – Tulasī and Mandira Parikramā
Jaya Rādhe, Jaya Kṛṣṇa|Kṛṣṇadāsa
# Morning – Maṅgalācaraṇa
Glorification of Śrī Guru
Prayers to ${NM}
Prayers to Śrī Śrīmad Bhaktivedānta Vāmana Gosvāmī Mahārāja
Prayers to Śrī Śrīmad Bhaktivedānta Svāmī Mahārāja
Prayers to ${KG}
Prayers to Śrī Śrīmad Bhaktisiddhānta Sarasvatī Ṭhākura Prabhupāda
Prayer to Śrīla Gaura-kiśora dāsa Bābājī Mahārāja
Prayer to ${BV}
Prayer to Śrīla Jagannātha dāsa Bābājī Mahārāja
Prayer to the Vaiṣṇavas
Prayer to Śrī Gaurāṅga
Prayer to Śrī Kṛṣṇa
Prayer to Śrī Rādhā
Prayer to the Presiding Deity of Sambandha, Śrī Śrī Rādhā-Madana-mohana
Prayer to the Presiding Deity of Abhidheya, Śrī Śrī Rādhā-Govinda
Prayer to the Presiding Deity of Prayojana, Śrī Śrī Rādhā-Gopīnātha
Prayer to Śrī Tulasī-devī
Prayer to Śrī Pañca-tattva
Śrī Pañca-tattva-mantra
Mahā-mantra
# Morning – Selected Bhajanas
Śrī Gurvāṣṭakam (Bengali Rendition)|Śrīla Bhakti Viveka Bhāratī Gosvāmī Mahārāja
Śrī Guru-paramparā|Śrīla Bhaktisiddhānta Sarasvatī Gosvāmī Prabhupāda
Śrī Vaiṣṇava-vandanā|Śrīla Devakīnandana dāsa
Śrī Pañca-tattva-mantra
Ṣaḍ-aṅga-śaraṇāgati|${BV}
Nitāi Guṇa-maṇi|Śrīla Locana dāsa Ṭhākura
Udilô Aruṇa|${BV}
Jīva Jāgô, Jīva Jāgô|${BV}
Kali-kukkura|${BV}
Jaya Jaya Harināma|${BV}
Rādhā-bhajane Ĵadi|${BV}
# Morning – Śrī Guru-pūjā
Śrī Guru-caraṇa-padma|${ND}
# Morning – Śrī Tulasī-pūjā
Śrī Vṛndā-devyāṣṭakam|${VC}
Mantra for Bathing Tulasī-devī
Praṇāma-mantra for Tulasī-devī
# Noon – Bhoga Offering
Bhajô Bhakata-vatsala|${BV}
# Noon – Rāja-bhoga Ārati
Yaśomatī-nandana|${BV}
Jaya Rādhā-Mādhava Jaya Kuñja-bihārī|${BV}
# Evening – Selected Bhajanas
Gurudeva! Kṛpā-bindu Diyā|${BV}
Ohe! Vaiṣṇava Ṭhākura|${BV}
Śrī Pañca-tattva-mantra
Śrī Kṛṣṇa Caitanya Prabhu Dayā Karô More|${ND}
‘Gaurāṅga’ Bôlite Ha’be|${ND}
Hari Hari! Kabe Mora Hôibe Sudina?|${ND}
Rādhā-Kṛṣṇa Prāṇa Mora|${ND}
Braja-jana-mana-sukhakārī|${NM}
# Evening – Sandhyā-ārati
Śrī Gaura-ārati|${BV}
Śrī Yugala-ārati|${BV}
# Evening – Tulasī and Mandira Parikramā
Tulasī Kṛṣṇa-preyasī|${KG}
(Hari) Haraye Namaḥ Kṛṣṇa|${ND}
# Kārtika Kīrtanas
(Kṛṣṇa) Deva! Bhavantaṁ Vande|${RG} – Stavamālā (Gītāvalī, 24)
Rādhe! Jaya Jaya Mādhava-dayite!|${RG} – Stavamālā (Gītāvalī, 14)
Śrī Nanda-nandanāṣṭakam|An ancient prayer by an unknown Vaiṣṇava author
Śrī Rādhā-kṛpā-kaṭākṣa-stava-rāja|Spoken by Śiva in the Ūrdhvāmnāya-tantra
Śrī Dāmodarāṣṭakam|Spoken by Satyavrata Muni – Padma Purāṇa
# Ekādaśī
Śuddha-bhakata|${BV}
Śrī Hari-vāsare Hari-kīrtana-vidhāna|Śrīla Vṛndāvana dāsa Ṭhākura – Śrī Caitanya-bhāgavata, Madhya-khaṇḍa, 8
# Songs of Separation
Ĵe Ānilô Prema-dhana|${ND}
Śrī Rūpa Mañjarī-pada|${ND}
# The Glories of Mahā-prasāda
Bhāi-re! Śarīra Avidyā-jāla|${BV}
# Returning from Nagara-saṅkīrtana
Nagara Bhramiyā Āmāra
# Nṛsiṁha Prayers
Namas Te Narasiṁhāya
More Prayers to Nṛsiṁha
# Verses for Recitation
Śrī Upadeśāmṛta|${RG}
Śrī Manaḥ-śikṣā|Śrīla Raghunātha dāsa Gosvāmī
Śrī Śikṣāṣṭakam|Spoken by Śrī Caitanya Mahāprabhu`.split("\n");
/** how wide the letters of Calibri Bold are (this PDF says that some have no width) */
const CALIBRI = Object.fromEntries("a494b537c418d537e503f316g474h537i246j255k480l246m813n537o538p537q537r355s399t347u537v473w745x459y474z397A606B561C529D630E488F459G637H631I267J331K547L423M874N659O676P532Q686R563S473T495U653V591W906X551Y520Z478".match(/[A-Za-z]\d+/g).map((m) => [m[0], m.slice(1) / 1000]));
BOOKS[6882] = async () => {
  // (two letters in one, «tt», are as wide as both; and the small numbers of the notes are not of the text)
  const wide = (c, font) => (/Calibri-Bold/.test(font) ? ([...c.normalize("NFD")].reduce((n, x) => n + (CALIBRI[x] ?? 0), 0) || null) : null);
  const pages = await placedLines(pdf, { from: 15, to: 163, gap: 0.05, width: wide, turn: true, keep: (g) => !(g.size < 6.2 && /\d/.test(g.c)) });
  // (what is written on the side of the page, going up, and what goes over the edge)
  for (const p of pages) for (const l of p.lines) {
    const g = l.glyphs.filter((x) => x.x > 0 && x.x < 286);
    if (g.length === l.glyphs.length || !g.length) { if (!g.length) l.s = ""; continue; }
    l.s = l.s.slice(0, l.s.length - (l.glyphs.length - g.length)).trim();
    l.x = g[0].x;
  }
  const join = helper(pages), lines = flat(pages, (l) => l.y > 20 && l.y < 368 && !/GVP/.test(l.font)).map((l) => ({ ...l, s: l.s.replace(/bhaktis-ādhana/, "bhakti-sādhana").replace(/ḓ/g, "ḍ").replace(/^\u0303’ra nāme aj/, "ĵā̃’ra nāme aj").replace(/\bbesung\b/, "be sung").replace(/\boutthe\b/, "out the").replace(/\ballauspic/, "all auspic").replace(/\b(hearts|those)of\b/, "$1 of").replace(/\bandhe\b/, "and he") })).filter((l) => l.s !== "ĵā");
  // (its first page has some capitals of another letter: «n itya-līlā», «r ādhā»)
  for (const l of lines) if (l.size === 10) l.s = l.s.replace(/(^|[\s-])((?!o)\p{Ll}) (?=\p{Ll})/gu, (m, a, c) => a + c.toUpperCase());
  prose("Preface", lines.filter((l) => l.page < 17 || (l.page === 17 && l.y > 125)), join);
  // (the hours of the day, one by one; and some letters without the space after them)
  sections[0].text = sections[0].text.replace(/ (?=\d+:\d\d [ap]m – )/g, "\n\n").replace(" Although this", "\n\nAlthough this").replace("āas in", "ā as in").replace("cas in chip", "c as in chip").replace(",ṅ as", ", ṅ as").replace(/i ?\u0304 as/, "ī as");
  let song = new Song("Jaya-dhvani", "Jaya-dhvani"), item = null, state = "text", k = 1, part = "Jaya-dhvani", prev = null, main = null;
  sections.push(song);
  const said = (s) => { if (state === "text") item.text = join(item.text, s); else song.items.push((item = { text: s })); state = "text"; };
  for (const l of lines) {
    if (l.page < 21) continue;
    const s = l.s, bold = /Calibri-Bold/.test(l.font), more = /^(dayā ?karô|śrī ś?rīvāsa|vaiṣṇavera kṛpā|śrī caraṇe)/.test(s);
    if (bold && l.size === 9 && !more) {
      if (state === "name" && prev.y - l.y < 14 && prev.page === l.page) { prev = l; continue; }
      while (HANDBOOK[k]?.startsWith("# ")) part = HANDBOOK[k++].slice(2);
      const [name, author] = (HANDBOOK[k++] ?? `¿? ${s}`).split("|");
      song = new Song(part, name, author);
      sections.push(song);
      item = null; state = "name"; prev = l;
      continue;
    }
    prev = l;
    if (state === "name" && (l.size < 8.5 || (bold && l.size < 9))) continue;
    // (each «… kī jaya!», a line)
    if (song.name === "Jaya-dhvani") { if (l.size === 10 && item?.jaya && !/(jaya|bol|bol hari)!$/.test(item.text)) item.text = join(item.text, s); else if (l.size === 10) { song.items.push((item = { text: s, jaya: true })); state = "jaya"; } else { if (/^\[/.test(s)) { song.items.push((item = { text: `*${s}*` })); state = "note"; } else said(s); } continue; }
    if (bold && (l.size > 9 || more)) {
      const n = /\s*\((\d+)\)\s*\d?$/.exec(s);
      if (state !== "verse") song.items.push((item = { n: "", lines: [], syn: "", tr: "" }));
      item.lines.push(n ? s.slice(0, n.index) : s);
      if (n) item.n = n[1];
      state = n ? "after" : "verse";
      continue;
    }
    if (/Calibri-(Bold)?Italic/.test(l.font) && item?.lines) { item.refs = item.refs ? `${item.refs} ${s}` : s; continue; }
    // (a note at the foot of the page; what comes after it, in its own size, is of the stanza before it)
    if (l.size <= 8 && /^\d /.test(s)) { main = song.items.findLast((i) => i.lines); song.items.push((item = { text: `*${s.slice(2)}*` })); state = "foot"; continue; }
    if (state === "foot" && l.size === 8) { item.text = join(item.text.slice(0, -1), s) + "*"; continue; }
    if (/^\[.*\]$/.test(s)) { song.items.push({ text: `*${s}*` }); state = "note"; continue; }
    if (main && l.size > 9 && song.items.includes(main)) item = main;
    if (l.size > 9) main = null;
    if (item?.lines) { add(item, "tr", s, join); state = "tr"; }
    else said(s);
  }
  const jaya = sections.find((x) => x.name === "Jaya-dhvani");
  jaya.items = [{ n: "1", tr: "", lines: jaya.items.filter((i) => i.jaya).map((i) => i.text) }, ...jaya.items.filter((i) => !i.jaya)];
  for (const x of sections) {
    if (x.heading) continue;
    // (a prayer after another: what is before the foot of the page goes on in the next one)
    const st = x.items.filter((i) => i.lines);
    for (const i of st) i.tr = i.tr.replace(/prahara\d/, "prahara");
    if (!st.some((i) => i.n)) st.forEach((i, n) => (i.n = String(n + 1)));
    x.items = x.items.filter((i) => i.text === undefined || i.text.trim());
  }
  if (k !== HANDBOOK.length) problems.push(`canciones: ${k} de ${HANDBOOK.length}`);
};

/** Two books typed without the signs of Sanskrit (their songs are new, in Sanskrit, with their words): «Song 4», «Text 1» */
const typed = (s) => tidy(s.replace(/\s*\.pa$/, "").replace(/^\.pa$/, "").replace(/ \.$/, ".").replace(/‘-/g, "-").replace(/‘/g, "").replace(/…/g, "").replace(/([a-z])’(?=[a-z])/gi, "$1 - ").replace(/gopis§/g, "gopis'").replace(/§/g, "'").replace(/¿/g, "?").replace(/¡/g, "!").replace(/darë/g, "dark").replace(/drinë/g, "drink").replace(/musë/g, "musk").replace(/(\w)ë\b/g, "$1k").replace(/poetiã/g, "poetic").replace(/(\w)iã\b/g, "$1ic").replace(/\bnou\b/g, "now").replace(/\bflou\b/g, "flow").replace(/\bbou\b/g, "bow").replace(/\bbowm\b/, "bow").replace(/yug amalam/, "yugam amalam").replace(/([a-z])- (?=[a-z]+ - )/g, "$1-"));
BOOKS[6109] = async () => {
  const pages = await linesOf(pdf), join = helper(pages);
  const lines = flat(pages).slice(2).map((l) => ({ ...l, s: typed(l.s) })).filter((l) => l.s);
  textN(lines, {
    join,
    author: "",
    partOf: (l) => (/^A Song Glorifying Lord Krsna's Abode$/.test(l.s) ? "Part Six – " + l.s : /^(Manglacarana|Invoking Auspiciousness|Epilogue)$/.test(l.s) ? true : /^Upasamharah$/.test(l.s) ? "Epilogue" : /-sarga /.test(l.s) ? true : /^Part (\w+) /.test(l.s) ? l.s.replace(/^Part (\w+) /, "Part $1 – ") : ""),
    title: (l, t) => t.length < 1 || (t.length < 3 && !/^(Refrain|Text)/.test(l.s)),
  });
  for (const s of sections) {
    if (!s.part) s.part = "Invoking Auspiciousness";
    const [t, ...more] = s.titles;
    // (the only song of a part has the name of its «-sarga»)
    s.name = t ?? (/Six/.test(s.part) ? "Sri Krsna-dhama-gita" : /Seven/.test(s.part) ? "Sri Krsna-Balarama-gita" : "");
    if (more.length) s.items.unshift({ text: `*${more.join(" ")}*` });
  }
};
BOOKS[6111] = async () => {
  const pages = await linesOf(pdf), join = helper(pages);
  const lines = flat(pages).slice(1).map((l) => ({ ...l, s: typed(l.s) })).filter((l) => l.s);
  textN([{ ...lines[0], s: "Song" }, ...lines], { join, author: "", partOf: () => "", title: () => false });
  for (const s of sections) Object.assign(s, { part: "Śrī Kṛṣṇa-kīrtana", name: "Śrī Kṛṣṇa-kīrtana" });
};

/** Śrī Gaurāṅga Stavāmṛta: prayers in Sanskrit to Lord Gaurāṅga. The stanza in the middle, with its «(1)» or «Text 1» over it, and what
 *  it means from side to side: after it, or all together («TRANSLATION», «1) …»). Its Devanagari is not read */
const STAVAS = ["Śrī Kṛṣṇa-Caitanya-dvādaśa-nāma-stotram", "Śrī Gaurāṅga-aṣṭottara-śata-nāma-stotram", "Śrī Gaurāṅga-pratyaṅga-varṇanākhya-stava-rājaḥ", "Śrī Navadvīpa-candra-stava-rājaḥ", "Śrī Gaurāṅga-stava-kalpa-vṛkṣa", "Prathama Śrī Caitanyāṣṭaka", "Dvitīya Śrī Caitanyāṣṭaka", "Tṛtīya Śrī Caitanyāṣṭaka", "Śrī Mahāprabhor Aṣṭakam", "Śrī Gaurāṅgāṣṭakam", "Śrī Śacī-tanayāṣṭakam", "Śrī Śacī-sutāṣṭakam", "Śrī Śacī-nandanāṣṭakam", "Śrī Śacī-sūnv-aṣṭakam", "Śrī Śacī-nandana-vijayāṣṭakam", "Śrī Kṛṣṇa-Caitanya-candrasya Sahasra-nāma-stotram", "Śrīman Mahāprabhor Aṣṭa-kālīya-līlā-smaraṇa-maṅgala-stotram", "Śrī Gaurāṅga-līlā-smaraṇa-maṅgala-stotram", "Śrī Godruma-candra-bhajanopadeśa"];
BOOKS[6621] = async () => {
  const pages = await linesOf(pdf, { from: 2, decode: (s, font) => (/TTE1E766C0/.test(font) ? s.replace(/ḿ/g, "ṁ").replace(/ń/g, "ṅ").replace(/(\p{L})0(?=\p{L})/gu, "$1ḍ") : iast(s)) }), join = helper(pages);
  const lines = flat(pages, (l) => !/TTE11D86D0|TTE2592B00|TTE119C948|TTE251D418/.test(l.font) && l.size !== 10 && l.y > 45).filter((l) => l.page > 2 || l.y < 385);
  let song = null, item = null, state = "", k = 0, late = false;
  for (const l of lines) {
    const s = l.s.replace(/ ?\|\|?$/, "").replace(/gu\.sy 241ja'/, "guñjā").replace(/garâ\b/, "garb").replace(/^Hew /, "He ").replace("y\\upavan", "upavan"), left = l.x < 77;
    if (l.size === 20) {
      if (state !== "name") { song = new Song("Śrī Gaurāṅga Stavāmṛta", STAVAS[k++] ?? s); sections.push(song); item = null; late = false; }
      state = "name";
      continue;
    }
    if (!song) { problems.push(`suelto: ${l.page} ${s}`); continue; }
    if (/^(by|from) .*(Sr|Śr|Thak|Goswami|Acharya|Bhatta)/i.test(s) && !song.items.some((i) => i.lines)) { song.by = s; state = "by"; continue; }
    const n = /^(?:TEXT |Text )?\(?(\d+(?:-\d+)?)\)?$/.exec(s)?.[1];
    if (n && !left) { song.items.push((item = { n, lines: [], syn: "", tr: "" })); state = "verse"; continue; }
    if (/^TRANSLATION$/.test(s)) { late = true; state = "tr"; item = null; continue; }
    if (/^No Translation available/.test(s)) continue;
    if (late) {
      const m = /^(\d+)\) (.*)$/.exec(s), to = m && song.items.find((i) => i.lines && i.n === m[1] && !i.tr);
      if (m && to) { item = to; item.tr = m[2]; }
      else if (item) add(item, "tr", s, join);
      else song.items.push((item = { text: s }));
      continue;
    }
    if (left && item?.lines) { add(item, "tr", s, join); state = "tr"; continue; }
    if (left || state === "name" || state === "by") { if (left && item?.text) item.text = join(item.text, s); else song.items.push((item = { text: left ? s : `*${s}*` })); state = "text"; continue; }
    if (!item?.lines || (state === "tr" && item.lines.length)) { song.items.push((item = { n: "", lines: [], syn: "", tr: "" })); }
    item.lines.push(s);
    state = "verse";
  }
  const BY = [[/Sarvabhauma/, "Śrīla Sārvabhauma Bhaṭṭācārya"], [/Advaita/, "Śrīla Advaita Ācārya"], [/Raghunandana/, "Śrīla Raghunandana Ṭhākura"], [/Raghunatha/, "Śrīla Raghunātha dāsa Gosvāmī – Stavāvalī"], [/Rupa/, "Śrīla Rūpa Gosvāmī – Stavamālā"], [/Visvanatha/, "Śrīla Viśvanātha Cakravartī Ṭhākura – Stavāmṛta-laharī"], [/Narahari/, "Śrīla Narahari Sarakāra"], [/Gitavali/, "Śrīla Bhaktivinoda Ṭhākura – Gītāvalī"], [/Bhaktivinoda/, "Śrīla Bhaktivinoda Ṭhākura"], [/Karnapura/, "Śrīla Kavi Karṇapūra"]];
  for (const s of sections) if (s.by) s.author = BY.find(([r]) => r.test(s.by))?.[1] ?? s.by;
  if (k !== STAVAS.length) problems.push(`oraciones: ${k} de ${STAVAS.length}`);
};

// ------------------------------------------------------------------

if (!BOOKS[which]) throw new Error(`¿qué libro? ${Object.keys(BOOKS).join(", ")}`);
await BOOKS[which]();
const all = sections.map((s) => (s.heading ? s : { heading: `${s.part} › ${s.name}`, text: s.text }));
// (two of the same name in a part: «… (2)»)
const heads = all.map((s) => s.heading);
for (const [i, s] of all.entries()) if (heads.indexOf(s.heading) < i) s.heading += ` (${heads.slice(0, i).filter((h) => h === heads[i]).length + 1})`;
fs.writeFileSync(out, JSON.stringify({ sections: all.map(({ heading, text }) => ({ heading, text })) }, null, 1));
const songs = sections.filter((s) => !s.heading), stanzas = songs.flatMap((s) => s.items.filter((i) => i.lines));
for (const s of songs) {
  if (!s.name) problems.push(`sin nombre: ${s.part} ${s.no ?? ""}`);
  if (!s.items.some((i) => i.lines)) problems.push(`sin estrofas: ${s.name}`);
  for (const i of s.items) if (i.lines && (!i.lines.length || i.lines.length > 12)) problems.push(`estrofa de ${i.lines.length} líneas: ${s.name} ${i.n} ${i.lines[0] ?? ""}`);
}
console.log(`${which}: ${songs.length} canciones; ${stanzas.length} estrofas; sin traducción ${stanzas.filter((i) => !i.tr).length}; sin palabra por palabra ${stanzas.filter((i) => !i.syn).length}; otras secciones ${sections.length - songs.length}`);
console.log(problems.length ? `mirar (${problems.length}):\n${problems.slice(0, 60).join("\n")}` : "nada raro");
process.exit(0);
