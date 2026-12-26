// node cancioneros.mjs <acaryas|hindi|saranagati|prarthana> <pdf> <salida.json> [<el libro como está en la app.json>]   (26-12-2026, Whisper: «sí, pon las canciones de
// esos cancioneros una a una»). Four song books of the library, from their PDF: the letter (or its marks: SYNONYMS, TRANSLATION,
// «Song 3», «Text 1», «[2]») says what each thing is. One section for each song, «part › song», with its author, and each stanza as
// «::: verse 1 … :::», «*Synonyms.*» and «**Translation.**», like the Gauḍīya-gīti-guccha (giti-guccha.mjs), so that «Versos» reads
// them (verse_sets.rs). What a book says of a song goes with it, at its end; what the Śaraṇāgati has besides its songs (its
// preface, the praises, the prayers) stays as it is in the app: [{ heading, text }] of now, the fourth argument.
import fs from "node:fs";
import { named, Song, block, synonyms, tidy } from "./cancion.mjs";
import { iast, joiner, linesOf, wordsOf } from "./lineas-pdf.mjs";

const [which, pdf, out, was] = process.argv.slice(2);
/** The quotes of ScaGoudy, that have a space at each side: «vande ' haṁ», «ha ' be», «" One who» */
const quotes = (s) => {
  let n = 0;
  return s
    .replace(/(?<=\p{L}) ' (?=(be|ye|yeche|le)\b)/gu, "'")
    .replace(/(tāro|kori) ' /g, "$1' ")
    .replace(/(^|[\s-])' (?=[\p{L}])/gu, "$1'")
    .replace(/(?<=\p{L})' s\b/gu, "'s")
    .replace(/ ?" ?/g, (q) => (n++ % 2 ? `"${q.endsWith(" ") ? " " : ""}` : `${q.startsWith(" ") ? " " : ""}"`));
};
const sections = [];
const problems = [];

// ------------------------------------------------------------------ Songs of the Vaiṣṇava Ācāryas

/** [page, the beginning of its title, part, name, author, where it is from] */
const BV = "Śrīla Bhaktivinoda Ṭhākura", ND = "Śrīla Narottama dāsa Ṭhākura", SP = "Śrīla A.C. Bhaktivedanta Svāmī Prabhupāda";
const PRA = "Praṇāma and Prayers", OF_BV = "Songs of Śrīla Bhaktivinoda Ṭhākura", OF_ND = "Songs of Śrīla Narottama dāsa Ṭhākura", OF_SP = "Prayers by Śrīla Prabhupāda", OTHER = "Songs of Other Vaiṣṇava Ācāryas";
const ACARYAS = [
  [2, "Śrī Guru Praṇāma", PRA, "Praṇāma-mantras", ""],
  [14, "Pañca-tattva Mahā-mantra", PRA, "Pañca-tattva Mahā-mantra", ""],
  [17, "Śrī Śrī Gurv", PRA, "Śrī Śrī Gurv-aṣṭaka", "Śrīla Viśvanātha Cakravartī Ṭhākura"],
  [23, "Śrī Śrī Ṣaḍ", PRA, "Śrī Śrī Ṣaḍ-gosvāmy-aṣṭaka", "Śrīla Śrīnivāsa Ācārya"],
  [29, "Śrī Śrī Śikṣ", PRA, "Śrī Śrī Śikṣāṣṭaka", "Śrī Caitanya Mahāprabhu"],
  [34, "Prayer unto", OF_SP, "Prayer unto the Lotus Feet of Kṛṣṇa", SP, "On board the ship Jaladuta, September 13, 1965"],
  [38, "Mārkine", OF_SP, "Mārkine Bhāgavata-dharma", SP, "At Boston Harbor, September 18, 1965"],
  [43, "Aruṇodaya", OF_BV, "Udilo Aruṇa (Aruṇodaya-kīrtana I)", BV, "Gītāvalī"],
  [48, "Aruṇodaya", OF_BV, "Jīv Jāgo (Aruṇodaya-kīrtana II)", BV, "Gītāvalī"],
  [50, "Śrī Nāma", OF_BV, "Gāy Gorā Madhur Sware (Śrī Nāma)", BV, "Gītāvalī"],
  [52, "Gopīnātha", OF_BV, "Gopīnātha", BV, "Kalyāṇa-kalpataru"],
  [62, "Gurudeva", OF_BV, "Gurudeva! Kṛpā-bindu Diyā", BV, "Śaraṇāgati"],
  [64, "Mānasa Deha", OF_BV, "Mānasa Deha Geha", BV, "Śaraṇāgati"],
  [67, "Sakhī-vṛnde", OF_BV, "Rādhā-Kṛṣṇa Prāṇa Mora (Sakhī-vṛnde Vijñapti)", ND, "Prārthanā"],
  [69, "Vidyāra", OF_BV, "Vidyāra Vilāse", BV, "Śaraṇāgati"],
  [72, "Tumi", OF_BV, "Tumi Sarveśvareśvara", BV, "Śaraṇāgati"],
  [74, "Prasāda", OF_BV, "Śarīra Avidyā-jāl (Prasāda-sevāya I)", BV, "Gītāvalī"],
  [75, "Prasāda", OF_BV, "Bhāi-re! Ek-dina Śāntipure (Prasāda-sevāya II)", BV, "Gītāvalī"],
  [76, "Rādhā-Kṛṣṇa", OF_BV, "Rādhā-Kṛṣṇa Bol", BV, "Gītāvalī"],
  [78, "Jaya Rādhā", OF_BV, "Jaya Rādhā-Mādhava", BV, "Gītāvalī"],
  [79, "Siddhi", OF_BV, "Kabe Gaura-vane (Siddhi-lālasā)", BV, "Śaraṇāgati"],
  [81, "Kabe", OF_BV, "Kabe Ha'be Bolo", BV, "Śaraṇāgati"],
  [86, "Śuddha", OF_BV, "Śuddha-bhakata", BV, "Śaraṇāgati"],
  [90, "Bhoga", OF_BV, "Bhoga-ārati", BV, "Gītāvalī"],
  [97, "Gaura", OF_BV, "Gaura-ārati", BV, "Gītāvalī"],
  [100, "Śrī Nāma-kīrtana", OF_BV, "Yaśomatī-nandana (Śrī Nāma-kīrtana)", BV, "Gītāvalī"],
  [103, "Ohe", OF_BV, "Ohe! Vaiṣṇava Ṭhākura", BV, "Śaraṇāgati"],
  [105, "Vibhāvarī", OF_BV, "Vibhāvarī Śeṣa", BV, "Kalyāṇa-kalpataru"],
  [110, "Āmār", OF_BV, "Āmār Jīvan", BV, "Śaraṇāgati"],
  [113, "Anādi", OF_BV, "Anādi Karama Phale", BV, "Gītāvalī"],
  [116, "Bhuliyā", OF_BV, "Bhuliyā Tomāre", BV, "Śaraṇāgati"],
  [118, "Nārada", OF_BV, "Nārada Muni Bājāy Vīṇā", BV, "Gītāvalī"],
  [121, "Iṣṭa", OF_ND, "Hari Hari! Biphale (Iṣṭa-deve Vijñapti)", ND, "Prārthanā"],
  [124, "Lālasāmayī", OF_ND, "‘Gaurāṅga’ Bolite Habe (Lālasāmayī Prārthanā)", ND, "Prārthanā"],
  [127, "Hari Haraye", OF_ND, "Hari Haraye Namaḥ (Nāma-saṅkīrtana)", ND],
  [133, "Sakhī-vṛnde", OF_ND, "Rādhā-Kṛṣṇa Prāṇa Mora (Sakhī-vṛnde Vijñapti)", ND, "Prārthanā"],
  [136, "Sapārṣada", OF_ND, "Je Ānilo Prema-dhana (Sapārṣada-bhagavad-viraha-janita-vilāpa)", ND, "Prārthanā"],
  [138, "Sāvaraṇa", OF_ND, "Gaurāṅgera Duṭi Pada (Sāvaraṇa-śrī-gaura-mahimā)", ND, "Prārthanā"],
  [145, "Śrī Guru", OF_ND, "Śrī Guru-caraṇa-padma (Śrī Guru-vandanā)", ND, "Prema-bhakti-candrikā"],
  [148, "Sāvaraṇa", OF_ND, "Śrī Kṛṣṇa Caitanya Prabhu Doyā Koro More", ND, "Prārthanā"],
  [152, "Vāsantī", OF_ND, "Vṛndāvana Ramya-sthāna (Vāsantī-rāsa)", ND],
  [154, "Manaḥ", OF_ND, "Nitāi-pada-kamala (Manaḥ-śikṣā)", ND, "Prārthanā"],
  [159, "Śrī Rūpa", OF_ND, "Śrī Rūpa Mañjarī Pada", ND, "Prārthanā"],
  [162, "Vaiṣṇave", OF_ND, "Ei-bāro Karuṇā Koro (Vaiṣṇave Vijñapti)", ND, "Prārthanā"],
  [165, "Gaurā Pahu", OF_ND, "Gaurā Pahu", ND, "Prārthanā"],
  [169, "Śrī Rādhikā", OTHER, "Rādhe Jaya Jaya Mādhava-dayite (Śrī Rādhikā-stava)", "Śrīla Rūpa Gosvāmī", "Stava-mālā"],
  [170, "Śrī Daśā", OTHER, "Pralaya-payodhi-jale (Śrī Daśāvatāra-stotra)", "Śrīla Jayadeva Gosvāmī", "Gīta-govinda"],
  [178, "Śrī Guru-param", OTHER, "Śrī Guru-paramparā", "Śrīla Bhaktisiddhānta Sarasvatī Ṭhākura Prabhupāda"],
  [185, "Śrī Śrī Gaura", OTHER, "Parama Karuṇa (Śrī Śrī Gaura-Nityānander Dayā)", "Śrīla Locana dāsa Ṭhākura", "Dhāmāli"],
  [188, "Bhajahū", OTHER, "Bhajahū Re Mana Śrī Nanda-nandana", "Śrīla Govinda dāsa Kavirāja"],
  [191, "Śrī Dāmodar", OTHER, "Śrī Dāmodarāṣṭaka", "Satyavrata Muni", "Padma Purāṇa"],
  [197, "Śrī Jagann", OTHER, "Śrī Jagannāthāṣṭaka", ""],
  [200, "Hari He", OTHER, "Hari He Doyāl Mor (Dainya O Prapatti)", ""],
  [202, "Jaya Rādhe", OTHER, "Jaya Rādhe, Jaya Kṛṣṇa, Jaya Vṛndāvan (Śrī Vraja-dhāma-mahimāmṛta)", ""],
  [207, "Jaya Rādhā", OTHER, "Jaya Rādhā-Kṛṣṇa Gīti", ""],
  [210, "Nitāi", OTHER, "Nitāi Guṇa-maṇi", "Śrīla Locana dāsa Ṭhākura"],
  [211, "Śrī Tulasī-ār", OTHER, "Namo Namaḥ Tulasī Mahārāṇī (Śrī Tulasī-ārati)", "Śrīla Candraśekhara Kavi"],
  [214, "Śrī Tulasī-kī", OTHER, "Namo Namaḥ Tulasī Kṛṣṇa-preyasī (Śrī Tulasī-kīrtana)", ""],
  [216, "Śrī Tulasī Pra", OTHER, "Śrī Tulasī Praṇāma", ""],
  [218, "Śrī Nṛsiṁha", OTHER, "Śrī Nṛsiṁha Praṇāma", ""],
];
/** those that are not divided in stanzas, but in prayers with their own title */
const PRAYERS = new Set(["Praṇāma-mantras", "Śrī Tulasī Praṇāma", "Śrī Nṛsiṁha Praṇāma"]);

async function acaryas() {
  const pages = await linesOf(pdf, { decode: iast });
  const lines = pages.flatMap((p) => p.lines.filter((l) => !(l.y < 60 && l.size < 12.5) && !/^Audio$/.test(l.s)).map((l) => {
    // (and without the small mark of a note)
    const runs = l.runs.filter((r) => r.size > l.size * 0.6);
    return { ...l, page: p.n, ...(runs.length < l.runs.length && { runs, s: tidy(runs.map((r) => r.s).join("")) }) };
  }));
  // (its last page: two notes, of two songs)
  const notes = lines.splice(lines.findIndex((l) => l.page === 220));
  const ENGLISH = /\b(the|is a|who|and|has been|instead|says)\b/;
  const join = joiner(wordsOf(lines.map((l) => l.s)));
  const marked = (l) => l.runs.map((r) => (r.italic && !l.italic && /\p{L}/u.test(r.s) ? r.s.replace(/^(\s*)([\s\S]*?)(\s*)$/, "$1\u0001$2\u0002$3") : r.s)).join("");
  const italics = (s) => s.replace(/\u0002([\s-]*)\u0001/g, "$1").replace(/\u0001\s*/g, "*").replace(/\s*\u0002/g, "*").replace(/\*([.,;:)]+)\*/g, "$1");
  let song = null, state = "", stanzas = [], prev = null, number = 0, inPurport = false, title = null;
  const seen = new Set();
  const push = (x) => (inPurport ? song.after : song.items).push(x);
  /** the stanzas there are, with what is said of all of them */
  const close = () => {
    // (where a song is from, printed over its first stanza: «(Śrī Hari-bhakti-vilāsa 2.16.198)», is not a stanza)
    if (stanzas.length > 1 && !inPurport && stanzas[0].lines.length === 1 && /^\([^()]* [\d.]+\)$/.test(stanzas[0].lines[0])) push({ text: stanzas.shift().lines[0] });
    if (!stanzas.length) return;
    const lines = stanzas.flatMap((s, i) => (i ? ["", ...s.lines] : s.lines));
    const n = PRAYERS.has(song.name) || inPurport ? "" : stanzas.length > 1 ? `${number + 1}-${number + stanzas.length}` : String(number + 1);
    if (!inPurport) number += stanzas.length;
    const last = stanzas.at(-1);
    if (inPurport) {
      song.after.push(block("", lines));
      if (last.tr) song.after.push(`**Translation.** ${italics(last.tr)}`);
    } else song.items.push({ n, lines, syn: last.syn && synonyms(last.syn.replace(/[\u0001\u0002]/g, "")), tr: last.tr && tidy(italics(last.tr)) });
    stanzas = [];
  };
  let text = null; // the paragraph that goes on
  const endText = () => { if (text) push(inPurport ? italics(text) : { text: italics(text) }); text = null; };
  for (const l of lines) {
    const s = tidy(l.s);
    if (l.size > 15 && l.size < 25) {
      if (l.page === 1) continue;
      endText();
      close();
      const at = ACARYAS.find((a) => a[0] === l.page && s.startsWith(a[1]) && !seen.has(a));
      state = "title";
      if (at) {
        seen.add(at);
        song = new Song(at[2], at[3], [at[4], at[5]].filter(Boolean).join(" – "));
        sections.push(song);
        number = 0;
        inPurport = false;
        title = "song";
        if (PRAYERS.has(song.name)) song.items.push({ text: `### ${s}` });
      } else if (/^Purport to/.test(s)) {
        inPurport = true;
        song.after.push(`### Purport by ${SP}`);
        title = "purport";
      } else if (song && PRAYERS.has(song.name) && l.bold && l.size > 17) {
        // (a title of its own among the prayers; «(from…)» and «by…» are of the one before)
        song.items.push({ text: `### ${s}` });
        title = "prayer";
      } else if (/^Songs of (Śrīla|Other)/.test(s)) title = "part";
      else if (song && PRAYERS.has(song.name) && /^(by|\(from) /.test(s)) {
        const last = song.items.at(-1);
        if (last.sub) last.text = `${last.text.slice(0, -1)} ${s}*`;
        else song.items.push({ text: `*${s}*`, sub: true });
      }
      else if (song && title === "song" && !/^(\(from|by |\(found|spoken by|on board|September|at Boston|and Śaunaka)/i.test(s) && !song.name.includes(s.replace(/ I+$/, ""))) {
        const last = song.items.at(-1);
        if (last?.sub) last.text = `${last.text.slice(0, -1)} ${s}*`;
        else song.items.push({ text: `*${s.replace(/^" /, '"')}*`, sub: true });
      }
      else if (!title) problems.push(`título sin sitio: ${l.page} ${s}`);
      prev = l;
      continue;
    }
    if (!song) continue;
    if (l.size < 7 || /^\((First |Second )?[Rr]efrain\)$|^\(refrain\)$/i.test(s)) { prev = l; continue; }
    const mark = /^(SYNONYMS|TRANSLATION)$/.exec(s)?.[1];
    if (mark) {
      title = null;
      endText();
      state = mark === "SYNONYMS" ? "syn" : "tr";
      if (!stanzas.length) problems.push(`${mark} sin estrofa: ${l.page} (${song.name})`);
      prev = l;
      continue;
    }
    // a stanza: in italics (or bold italics), in the middle of the page
    const verse = l.italic && l.size < 15 && !(ENGLISH.test(s) && !/' ?s|to'/.test(s) && state !== "verse") && !(state === "text" && l.x < 108) && !(text && ENGLISH.test(text) && l.x < 108) && (l.x > 108 || (l.x > 92 && title && PRAYERS.has(song.name))) && !(state === "syn") && !(state === "tr" && l.bold && prev && prev.bold && !prev.italic && prev.y - l.y < 24 && prev.y > l.y);
    if (verse) {
      endText();
      const last = stanzas.at(-1);
      const apart = prev && (state !== "verse" || prev.page !== l.page ? false : prev.y - l.y > 26);
      title = null;
      if (state !== "verse" && (last?.tr || last?.syn)) close();
      if (state !== "verse" || apart || !stanzas.length) stanzas.push({ lines: [] });
      stanzas.at(-1).lines.push(s);
      state = "verse";
    } else if (state === "syn" || state === "tr") {
      const last = stanzas.at(-1);
      // (after a translation, what is not bold is what the book says)
      if (state === "tr" && !l.bold && !l.italic && !(prev && prev.bold && prev.page !== l.page && l.x < 92 && false)) {
        close();
        state = "text";
        text = marked(l);
      } else if (last) last[state] = last[state] ? join(last[state], state === "syn" ? s : marked(l)) : state === "syn" ? s : marked(l);
      else if (state === "tr") { state = "text"; text = marked(l); }
    } else {
      title = null;
      if (state === "verse") close();
      state = "text";
      const m = tidy(marked(l));
      // a paragraph ends with a short line, or where the lines are further apart
      const more = text && prev && (prev.page !== l.page || prev.y - l.y < 22) && prev.to > 480 && Math.abs(prev.x - l.x) < 24;
      if (more) text = join(text, m);
      else { endText(); text = m; }
    }
    prev = l;
  }
  endText();
  close();
  const [one, two] = [notes.filter((l) => l.bold && l.size < 15), notes.filter((l) => l.italic)].map((n) => n.map((l) => tidy(l.s)).reduce((a, b) => join(a, b)));
  sections.find((s) => /^Je Ānilo/.test(s.name)).after.push(`### Note\n\n${one}`);
  sections.find((s) => s.name === "Śrī Guru-paramparā").after.push(`### Note\n\n${two}`);
  // (its quotes, that have a space at each side)
  for (const s of sections) {
    for (const i of s.items) {
      if (i.tr) i.tr = i.tr.replace("Ācārya* gone", "Ācārya gone"); // (the mark of its note)
      if (i.lines) i.lines = i.lines.map(quotes);
      for (const k of ["text", "syn", "tr"]) if (i[k] && !i[k].startsWith("###")) i[k] = quotes(i[k]);
    }
    s.after = s.after.map((t) => (/^(:::|###)/.test(t) ? t.split("\n").map((l) => (l.startsWith("###") ? l : quotes(l))).join("\n") : quotes(t)));
  }
  for (const a of ACARYAS) if (!seen.has(a)) problems.push(`no está: ${a[3]} (${a[0]})`);
}

// ------------------------------------------------------------------ A Collection of Hindi Bhajans

const DIA = { å: "ā", Å: "Ā", î: "ī", Î: "Ī", ü: "ū", Ü: "Ū", "®": "ṛ", È: "Ī", "∫": "ṅ", "√": "ṇ", "∂": "ḍ", "†": "ṭ", ç: "ś", Ç: "Ś", ß: "ṣ", μ: "ṁ", µ: "ṁ", "˙": "ḥ", "◊": "Ṭ", "ˇ": "Ṭ" };
async function hindi() {
  const pages = await linesOf(pdf, { decode: (s) => s.replace(/[åÅîÎÈüÜ®∫√∂†çÇßμµ˙◊ˇ]/g, (c) => DIA[c]) });
  const words = joiner(wordsOf(pages.flatMap((p) => p.lines.map((l) => l.s))));
  const NAMES = { "...Govardhana mahārāja": "Chaṭā Terī Tīna Loka Se (Govardhana Mahārāja)", "...Govinda dāmodara mādhaveti": "Govinda Dāmodara Mādhaveti", "Baso mere...": "Baso Mere Nayanana Me", "Śrīmatī Rādhikājī Arati": "Śrīmatī Rādhikājī Ārati (Jaya Jaya Rādhājī)" };
  // (what the last lines of a song say of who made it)
  const BY = [[/^mīrā|mīrā ke|mīrā kahe/i, "Mīrābāī"], [/dāsa manohara/i, "Manohara dāsa"], [/sūradāsa|^sūra /i, "Sūradāsa"], [/candrasakhī/i, "Candrasakhī"]];
  const all = new Set("the of and is are in with you your his her my who all from when as will not that this have has upon their our by for at was it on she they we every where having be an or beloved friend lord love forest forests like him please mercy beautiful without before says what how out playing sweet here there come then if one friends decorated happiness protector star shelter shelterless spring season water which gives great may couple live long sometimes alone wave ocean milk open eyes lifted hill such tender age".split(" "));
  // is a line of the song or of what it means? (they are written alike, and of almost the same size: the words say it)
  const english = (s) => {
    const w = s.toLowerCase().replace(/[^\p{L}\s]/gu, " ").split(/\s+/).filter(Boolean);
    const e = w.filter((x) => all.has(x)).length;
    return e / w.length;
  };
  const SENTENCE = /^(The|And|His|Her|Your|My|You|He|She|I|O|In|On|When|Without|Everyone’s|Wandering|Bathing|Those|This|With|All|We|If|Then|Now|Please|Sometimes|As|By|One|How|What|Who|Where|There|They|Having|Wearing|Seeing|From|For|To|A|An|At|It|Its|Their|Our|That|These|Both|Even|Every|Just|Let|May|Never|No|So|Thus|Whoever|Why|Come|Nothing|Tell|Yet|Bowing|Grant|Therefore,?|Kṛṣṇa,|Śyāma (is|sweetly)|Ghāsīrāma says|Rādhikā came) /;
  let song = null, stanza = null, prev = null;
  for (const p of pages.filter((p) => p.n >= 3)) for (const l of p.lines) {
    if (/^\d+$/.test(l.s) && l.y < 70) continue;
    if (l.bold) {
      const t = l.s.replace(/^\.\.\.|\.\.\.$/g, "").trim();
      song = new Song("Hindī Bhajanas", NAMES[l.s] ?? named(t));
      sections.push(song);
      stanza = prev = null;
      continue;
    }
    // in blocks, that are further apart: a stanza, and what it means
    const gap = prev && prev.page === p.n ? prev.y - l.y : 99;
    const e = english(l.s) > 0.24 || /^[“"A-ZĀĪŪṚŚṢṬḌṆ.]/.test(l.s);
    if (!e && (!stanza || stanza.tr || gap > 30)) { stanza = { lines: [], tr: "", n: "" }; song.items.push(stanza); }
    if (!stanza) { problems.push(`sin estrofa: ${p.n} ${l.s}`); continue; }
    // (a sentence on each line, without its full stop)
    if (e) stanza.tr = !stanza.tr ? tidy(l.s) : /[\p{L}]$/u.test(stanza.tr) && SENTENCE.test(l.s) && !(/^(I|my|My) /.test(l.s) && /(^|\. )\S+ing [^.]*$/.test(stanza.tr)) ? `${stanza.tr}. ${tidy(l.s)}` : words(stanza.tr, tidy(l.s));
    else stanza.lines.push(tidy(l.s));
    prev = { ...l, page: p.n };
  }
  for (const s of sections) {
    const last = s.items.slice(-2).flatMap((i) => i.lines).join("\n");
    s.author = BY.find(([re]) => last.split("\n").some((l) => re.test(l)))?.[1] ?? "";
    s.items.forEach((i, k) => (i.n = String(k + 1)));
  }
}

// ------------------------------------------------------------------ Śaraṇāgati, with the Śrī Laghu-chandrikā-bhāṣya

async function saranagati() {
  const pages = await linesOf(pdf);
  const lines = pages.filter((p) => (p.n >= 47 && p.n <= 269) || (p.n >= 286 && p.n <= 291)).flatMap((p) => p.lines.filter((l) => !/^Bengkeys/.test(l.font) && l.y < 460 && !/^\d+$/.test(l.s)).map((l) => ({ ...l, page: p.n })));
  const join = joiner(wordsOf(lines.map((l) => l.s)));
  let part = "", twice = null, song = null, notes = null, prev = null, syn = "", tr = null, big = null;
  const PART = [];
  const finish = () => {
    if (!song) return;
    // the words of each stanza: «… [1]»
    // (two stanzas that are explained together: one)
    for (const [, a, b] of [...syn.matchAll(/\[(\d+)[–-](\d+)\]/g), ...song.trs.map(([n]) => /^(\d+)[–-](\d+)$/.exec(n)).filter(Boolean)]) {
      const from = song.items.findIndex((i) => i.n === a), to = song.items.findIndex((i) => i.n === b);
      if (from < 0 || to < 0) continue;
      const some = song.items.slice(from, to + 1);
      song.items.splice(from, some.length, { n: `${a}-${b}`, lines: some.flatMap((i, k) => (k ? ["", ...i.lines] : i.lines)) });
    }
    for (const m of syn.matchAll(/([\s\S]*?)\s*\[(\d+(?:[–-]\d+)?)\]/g)) {
      const at = song.items.find((i) => i.n === m[2].replace("–", "-"));
      if (at) at.syn = synonyms(m[1]);
      else problems.push(`palabras sin estrofa: ${song.part} ${song.no} [${m[2]}]`);
    }
    const rest = syn.replace(/[\s\S]*\]/, "").trim();
    if (rest) problems.push(`palabras sin número: ${song.part} ${song.no}: ${rest.slice(0, 60)}`);
    for (const [n, t] of song.trs) {
      const at = song.items.find((i) => i.n === n.replace("–", "-"));
      if (at) at.tr = tidy(t);
      else if (!n && song.items.length === 1) song.items[0].tr = tidy(t);
      else problems.push(`traducción sin estrofa: ${song.part} ${song.no} (${n}) ${t.slice(0, 50)}`);
    }
    if (song.notes.length) song.after = ["### Śrī Laghu-chandrikā-bhāṣya", ...song.notes.map((n) => (n.verse ? block("", n.verse) : tidy(n.text)))];
    song = null;
    syn = "";
  };
  const start = (no) => {
    finish();
    const mine = /^Mā Muñcha/.test(part);
    song = new Song(mine ? "Prayers" : part, mine ? part : "", mine ? "Śrīla Bhakti Rakṣaka Śrīdhara Deva Gosvāmī Mahārāja" : `${BV} – Śaraṇāgati${no ? `${/^(Bhajana|Siddhi)/.test(part) ? `, ${part.split(" – ")[0]}` : ""} ${no}` : ""}`);
    Object.assign(song, { no, trs: [], notes: before });
    before = [];
    sections.push(song);
    tr = null;
  };
  let open = null; // the stanza that goes on
  let before = []; // what the commentary says before the first song
  for (const l of lines) {
    const s = tidy(l.s);
    const verse = l.bold && (l.size === 11 || (l.page >= 286 && l.size === 10.5));
    const said = !l.bold && (l.size === 11 || (l.page >= 286 && l.size === 10.5));
    if (l.page === 286 && /^(Śrīla Bhakti Rakṣak|Volume 12)/.test(s)) continue;
    if (l.page === 286 && /^Originally published/.test(s)) { before.push({ text: `${s} Volume 12, Issue 6, Thursday, 12 January 1967` }); continue; }
    if (l.size > 13) {
      finish();
      if (l.size > 15) part = s;
      else { part = `${part} – ${s}`; PART.push(part); }
      prev = l;
      continue;
    }
    if (l.size === 11 && l.x > 150 && /^\(\d+\)$/.test(s)) { start(s.slice(1, -1)); prev = l; open = null; continue; }
    if (!part) continue;
    if (verse) {
      // (a part that has only one song does not number it)
      if (!song) start("");
      const m = /^(.*?)\s*\[(\d+(?:[–-]\d+)?)\]$/.exec(s);
      if (!open) song.items.push((open = { lines: [], n: "" }));
      open.lines.push(m ? m[1] : s);
      if (m) { open.n = m[2]; open = null; }
    } else if (l.size === 9 && song) {
      syn = syn ? join(syn, s) : s;
    } else if (said && song) {
      const m = /^\((\d+(?:[–-]\d+)?)\) (.*)$/.exec(s);
      if (m) song.trs.push((tr = [m[1], m[2]]));
      else if (tr) tr[1] = join(tr[1], s);
      else song.trs.push((tr = ["", s]));
    } else {
      // the commentary: its verses in bold in the middle; the rest, by paragraphs
      const n = song?.notes ?? before, last = n.at(-1), quote = l.bold && l.x > 42 && !/[:“”]/.test(s);
      const near = prev && prev.size === l.size && (prev.page !== l.page ? "page" : prev.y - l.y < 13.6);
      if (quote) {
        if (last?.verse && near) last.verse.push(s);
        else n.push({ verse: [s] });
      } else if (last?.text && (near === true || (near === "page" && !/[.:”’?!)]$/.test(last.text)))) last.text = join(last.text, s);
      else if (last?.text && !near && last.page !== l.page && !/[.:”’?!)]$/.test(last.text)) (last.text = join(last.text, s)), (last.page = l.page);
      else n.push({ text: s, page: l.page });
    }
    prev = l;
  }
  finish();
  // the name: how it begins, without «(prabhu he!)»; and if that is only «hari he!», with the line that follows
  for (const s of sections.filter((s) => !s.name)) {
    const [one, two = ""] = s.items[0].lines.map((l) => l.replace(/^\([^)]*\) */, ""));
    const start = one.split(",")[0];
    s.name = named(/^(hari he|gurudeva|ohe)!$/.test(one) ? `${one} ${two.split(",")[0]}` : start.split(" ").length > 1 && start.length > 11 ? start : one).replace(/- (?=\p{L})/gu, "-");
  }
}

// ------------------------------------------------------------------ Prārthanā, of Śrīla Narottama dāsa Ṭhākura

const PRARTHANA = `‘Gaurāṅga’ Bolite Habe|Rādhā-Kṛṣṇa! Nivedana Ei Jana Kare|Hari Hari! Ki Mora Karama-gati Manda|Hari Hari! Viphale Janama Goṅāinu|Prāṇeśvara! Nivedana Ei Jana Kare
Hari Hari! Kṛpā Kari’ Rākha Nija Pade|Hari Hari! Baḍa Śela Marame Rahila|Hari Hari! Ki Mora Karama Abhāga|Hari Hari! Hena Dina Ha-ibe Āmāra|Hari Hari! Kabe Mora Ha-ibe Sudine
Govardhana Giri-vara|Hari Hari! Āra Ki Emana Daśā|Hari Hari! Āra Ki Emana Daśā Haba|Kusumita Vṛndāvane|Hari Hari! Kabe Mora Ha-ibe Sudina
Śrī Rūpa Mañjarī Pada|Śuniyāchi Sādhu-mukhe|Ei Nava-dāsī Bali’|Śrī Rūpa Paścāte Āmi|Hā Hā Prabhu Lokanātha!
Lokanātha Prabhu! Tumi Dayā Kara More|Hā Hā Prabhu! Kara Dayā|Hari Hari! Kabe Hena Daśā Habe Mora|Jaya Jaya Śrī Kṛṣṇa Caitanya Nityānanda|Hari Hari! Kabe Mora Ha-ibe Sudina (Bhajiba Śrī Rādhā-Kṛṣṇa)
Hari Hari! Āra Ki Emana Daśā Haba (E Bhava-saṁsāra Tyaji’)|Hari Hari! Āra Kabe Pālaṭibe Daśā|Karaṅga Kaupīna Lañā|Hari Hari! Kabe Haba Vṛndāvana-vāsī|Āra Ki Emana Daśā Haba
Kabe Kṛṣṇa-dhana Pāba|Ei-bāra Pāile Dekhā|Vṛndāvana Ramya-sthāna|Kadamba Tarura Ḍāla|Mṛgamada-candana
Dhana Mora Nityānanda|Nitāi-pada-kamala|Āre Bhāi! Bhaja Mora Gaurāṅga-caraṇa|Gaurāṅgera Duṭi Pada|Śrī Kṛṣṇa Caitanya Prabhu Dayā Kara More
Je Ānila Prema-dhana|Gorā Pahuṅ Nā Bhajiyā Mainu|Hari Hari! Ki Mora Karama Anurata|Ṭhākura Vaiṣṇava-pada|Ṭhākura Vaiṣṇava-gaṇa
Ei-bāra Karuṇā Kara|Ki-rūpe Pāiba Sevā|Rādhā-Kṛṣṇa Sevoṅ Muñi|Rādhā-Kṛṣṇa Prāṇa Mora|Prāṇeśvari! Ei-bāra Karuṇā Kara More
Aruṇa-kamala-dale|Prabhu He! Ei-bāra Karaha Karuṇā|Āji Rase Bādara Niśi`.split(/[|\n]/);
const PRARTHANA_PARTS = {
  "Lalasamayi (Longings)": "Lālasāmayī (Longings)",
  "Samprarthanatmika (Appeal)": "Samprārthanātmikā (Appeal)",
  "Dainya-bodhika (The Author Describes His Fallen Condition)": "Dainya-bodhikā (The Author Describes His Fallen Condition)",
  "Dainya-bodhika prarthana (Prayer Wherein the Author Describes His Fallen Condition)": "Dainya-bodhikā Prārthanā (Prayer Wherein the Author Describes His Fallen Condition)",
  "Swabhista-lalasa (Longings)": "Svābhīṣṭa-lālasā (Longings)",
  "Punah Svabhista-lalasa (The Author Continues the Description of His Longings": "Punaḥ Svābhīṣṭa-lālasā (The Author Continues the Description of His Longings)",
  "Lalasa (Longings)": "Lālasā (Longings)",
  "Sadhaka-dehocita Lalasa (The Devotee's Aspiration)": "Sādhaka-dehocita Lālasā (The Devotee's Aspiration)",
  "Sadhaka-dehocita-Sri-brndabana-basa-lalasa (The Devotee's Aspiration to Reside in Sri Vrndavana)": "Sādhaka-dehocita Śrī Vṛndāvana-vāsa-lālasā (The Devotee's Aspiration to Reside in Śrī Vṛndāvana)",
  "Sa-bilapa Sri -brndabana-basa-lalasa (Lamentation and Yearning to Reside in Sri Vrndavana)": "Sa-vilāpa Śrī Vṛndāvana-vāsa-lālasā (Lamentation and Yearning to Reside in Śrī Vṛndāvana)",
  "Mathura-virahocita Darsana-lalasa (The Author Yearns to Again see Mathura)": "Māthura-virahocita Darśana-lālasā (The Author Yearns to Again See Mathurā)",
  "Swa-nistha (My Faith)": "Sva-niṣṭhā (My Faith)",
  "Nityanda-nistha (Faith in Lord Nityananda)": "Nityānanda-niṣṭhā (Faith in Lord Nityānanda)",
  "Gauranga-nistha (Faith in Lord Caitanya)": "Gaurāṅga-niṣṭhā (Faith in Lord Caitanya)",
  "Sabarana-Gaura-mahima (The Glories of Lord Gauranga)": "Sāvaraṇa-Gaura-mahimā (The Glories of Lord Gaurāṅga)",
  "Punah Prarthana (Another Prayer)": "Punaḥ Prārthanā (Another Prayer)",
  "Sa-parsada-bhagavad-viraha-janita-vilapa (Separated from the Lord and His Associates, the Author Laments)": "Sapārṣada-bhagavad-viraha-janita-vilāpa (Separated from the Lord and His Associates, the Author Laments)",
  "Aksepa (regret)": "Ākṣepa (Regret)",
  "Baisnaba-mahima (Glorification of the Devotees)": "Vaiṣṇava-mahimā (Glorification of the Devotees)",
  "Baisnaba-bijnapti (Prayer to the Vaisnavas)": "Vaiṣṇava-vijñapti (Prayer to the Vaiṣṇavas)",
  "Sri - rupa-rati manjaryah Vijnaptih (Prayer to Sri Rupa manjari and Sri Rati-manjari)": "Śrī Rūpa-Rati-mañjaryoḥ Vijñaptiḥ (Prayer to Śrī Rūpa-mañjarī and Śrī Rati-mañjarī)",
  "Sakhi-vrnde Vijnaptih (Prayer to the Gopis)": "Sakhī-vṛnde Vijñaptiḥ (Prayer to the Gopīs)",
  "Siddha-dehena Sri -vrndavanaisvaryam saksad-vijnaptih (The Author Prays to Attain a Spiritual body in Sri Vrndavana- dhama)": "Siddha-dehena Śrī Vṛndāvaneśvaryāṁ Sākṣād-vijñaptiḥ (The Author Prays to Attain a Spiritual Body in Śrī Vṛndāvana-dhāma)",
  "Sri Krsne Vijnaptih (Prayer to Sri Krsna)": "Śrī Kṛṣṇe Vijñaptiḥ (Prayer to Śrī Kṛṣṇa)",
};

async function prarthana() {
  const pages = await linesOf(pdf);
  const lines = pages.flatMap((p) => p.lines.map((l) => ({ ...l, page: p.n })).sort((a, b) => b.y - a.y)).slice(2);
  const join = joiner(wordsOf(lines.map((l) => l.s)));
  let part = "", song = null, item = null, k = "", prev = null;
  for (const l of lines) {
    const s = tidy(l.s);
    if (l.bold && l.size > 12) { part = prev?.bold && prev.size > 12 ? `${part} ${s}` : s; prev = l; song = null; continue; }
    if (l.bold || /^Song \d+$/.test(s)) {
      const m = /^Song (\d+)$/.exec(s);
      if (!m) problems.push(`título raro: ${l.page} ${s}`);
      else { song = new Song(part, "", `${ND} – Prārthanā ${m[1]}`); song.no = m[1]; sections.push(song); item = null; }
      prev = l;
      continue;
    }
    if (!song) { problems.push(`sin canción: ${l.page} ${s}`); continue; }
    const t = /^Texts? (\d+(?: ?[-–&] ?\d+)?)$/.exec(s);
    if (t) { song.items.push((item = { n: t[1].replace(/ /g, ""), lines: [], syn: "", tr: "" })); k = "lines"; prev = l; continue; }
    if (!item) { song.items.push((item = { n: "1", lines: [], syn: "", tr: "" })); k = "lines"; }
    // in blocks: the stanza, its words, and what it says
    const gap = prev.page === l.page ? prev.y - l.y > 20 : null;
    const words = /\S(—|--)/.test(s) && (k !== "lines" || /[;:]/.test(s) || s.split(/—|--/).length > 2);
    if (k === "lines" && item.lines.length && ((gap && !l.italic) || (gap === null && words) || words)) k = "syn";
    else if (k === "syn" && item.syn && (gap || (gap === null && !words && /[.?!]$/.test(item.syn)))) k = "tr";
    if (k === "lines") item.lines.push(s);
    else item[k] = item[k] ? join(item[k], s) : s;
    prev = l;
  }
  for (const s of sections) {
    for (const i of s.items) {
      // (what it says, put with the words)
      const at = i.tr ? null : /^([\s\S]*—[^—;]*[;.]) ([A-Z][^—]{40,})$/.exec(i.syn);
      if (at) [, i.syn, i.tr] = at;
      if (/^hari—O Lord Hari, Lord Hari, I have/.test(i.syn)) [i.syn, i.tr] = ["", i.syn.slice(5)];
      i.syn = synonyms(i.syn.replace(/--/g, "—"));
      i.tr = tidy(i.tr);
    }
    // the book is printed without the marks of the Sanskrit; the names, with them
    [s.part, s.name] = [PRARTHANA_PARTS[s.part] ?? s.part, PRARTHANA[s.no - 1]];
    if (!s.name) problems.push(`sin nombre: ${s.no}`);
  }
}

// ------------------------------------------------------------------

await { acaryas, hindi, saranagati, prarthana }[which]();
const all = sections.map((s) => ({ heading: `${s.part} › ${s.name}`, text: s.text }));
if (was) {
  const now = JSON.parse(fs.readFileSync(was, "utf8")).map((s) => ({ heading: s.heading, text: s.text }));
  const from = now.findIndex((s, i) => s.heading === "Maṅgalācharaṇa" && now[i + 1].text.length > 9000), to = now.findIndex((s) => s.heading === "Prayers of Surrendered Souls"), poem = now.findIndex((s) => s.heading.startsWith("Mā Muñcha"));
  if (from < 0 || to < from || poem < to) throw new Error("no es el Śaraṇāgati de antes");
  all.splice(0, all.length, ...now.slice(0, from), ...all.slice(0, -1), ...now.slice(to, poem), all.at(-1), ...now.slice(poem + 1));
}
const stanzas = sections.flatMap((s) => s.items.filter((i) => i.lines));
// (two of the same name in a part: «… (2)»)
for (const [i, s] of all.entries()) if (all.findIndex((o) => o.heading === s.heading) < i) s.heading += ` (${all.slice(0, i).filter((o) => o.heading.startsWith(s.heading)).length + 1})`;
// (what is left of a name that goes over two lines, or the name of the song again, is not its subtitle)
for (const s of all) {
  s.text = s.text
    .replace(/\n\*(Muni|Prabhupāda|Pralaya Payodhi Jale)\*\n\n/, "\n")
    .replace("\n*Śrīla Rūpa Gosvāmī (refrain)*\n", "\n*(refrain)*\n")
    .replace(/\n\*(?:Hari Hari Biphale|Rādhā Kṛṣṇa Prāṇa Mora) Prayer /, "\n*Prayer ")
    .replace("spoken by the sage\n\nSatyavrata", "spoken by the sage Satyavrata");
}
fs.writeFileSync(out, JSON.stringify({ sections: all }, null, 1));
console.log(`${which}: ${sections.length} canciones; ${stanzas.length} estrofas; sin traducción ${stanzas.filter((i) => !i.tr).length}; sin palabra por palabra ${stanzas.filter((i) => !i.syn).length}`);
console.log(problems.length ? `mirar (${problems.length}):\n${problems.slice(0, 60).join("\n")}` : "nada raro");
process.exit(0);
