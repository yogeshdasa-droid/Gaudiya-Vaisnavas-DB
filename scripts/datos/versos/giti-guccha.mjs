// node giti-guccha.mjs <pdf> <salida.json>   (26-12-2026, Whisper: «gaudiya giti guccha… también deberían estar en Versos»)
// Śrī Gauḍīya-gīti-guccha, 6th edition (488 pages), from its PDF: the letter says what each thing is (title of a song, author,
// verse, reference, translation, note). One section for each song, «Śrī Guru › The Glories of Śrī Guru › Śrī Guru-caraṇa-padma»,
// with its stanzas as «::: verse 1 … :::», and the notes of the foot of the page at the end. Checked against its own contents.
import fs from "node:fs";
import { joiner, linesOf, wordsOf } from "./lineas-pdf.mjs";
const [pdf, out] = process.argv.slice(2);
const pages = await linesOf(pdf);
const BODY = 40; // the page 1 of the book is the 41st of the PDF
const bare = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]/g, "");

// ---- the parts of the book (their titles are drawn with a letter that cannot be read), with the page where each one begins
const PARTS = [
  [1, "Maṅgalācaraṇa"], [10, "Additional Prayers"], [23, "Śrī Guru"], [36, "Vaiṣṇavas"], [47, "Śrīla Rūpa Gosvāmī"], [52, "Pañca-tattva"], [65, "Śrī Gaurāṅga"],
  [84, "Gaurāṅga and Nityānanda"], [94, "Gaurāṅga and His Associates"], [101, "Siddhi-lālasā – Hankering for Ultimate Perfection"], [102, "Śrī Rādhā"], [120, "Śrī Śrī Rādhā-Kṛṣṇa"],
  [124, "Śrī Kṛṣṇa"], [148, "Śrī Nāma-kīrtana"], [178, "The Glories of Śrī Nāma"], [184, "Songs from Śrī Śikṣāṣṭaka"], [192, "Songs from Śrī Upadeśāmṛta"], [200, "Songs from Śaraṇāgati"],
  [222, "Prayer to Śrī Jāhnavā-devī"], [224, "Prayer to Yogamāyā"], [226, "Ārati"], [244, "The Glories of Mahā-prasāda"], [250, "Śrī Ekādaśī"], [255, "Sanskrit Stotras"], [338, "Sanskrit Songs"],
  [359, "Hindi & Braj Bhāṣā Kīrtanas"], [378, "Oriya Kīrtanas"], [381, "Addendum"],
];
// …and the small titles, whose letters are spread out («P r ay e rs t o»)
const SMALL = [
  "Prayers for Mercy", "Entreaties", "An Entreaty", "Prayers Full of Longing", "Śrī Guru", "Śrī Gaurāṅga", "Śrī Rādhā", "Śrī Kṛṣṇa", "Śrī Nṛsiṁha", "Śrī Nāma", "Śrī Vṛndāvana", "Śrī Śrī Rādhā-Kṛṣṇa",
  "Prayers to Śrī Gurudeva", "Entreaty to Śrī Gurudeva", "Prayer to Śrī Guru’s Internal Form as a Sakhī", "Prayers to Śrīla Rūpa Gosvāmī", "Prayer to Śrīla Sanātana Gosvāmī",
  "Entreaties to Śrīman Mahāprabhu", "Prayers to Śrī Nityānanda", "Prayer to Śrī Gaura-Nityānanda", "Meditation on the Beautiful Form of Śrī Kṛṣṇa", "Prayers to Śrī Kṛṣṇa",
  "Meditation on the Beautiful Form of Śrī Rādhā", "Entreaties to Śrī Rādhā", "Meditation on the Beautiful Forms of the Divine Couple", "Prayer to Śrī Navadvīpa-dhāma",
  "Prayer to Śrī Vṛndāvana-dhāma", "Prayer to Śrī Paurṇamāsī-devī", "Prayers to Śrī Girirāja Govardhana", "Prayer to Śrī Gopīśvara-mahādeva", "Prayers to Śrī Yamunā-devī", "Prayer to the Vrajavāsīs",
  "Prayers to Śrī Nṛsiṁhadeva can be Found on Page", "The Succession of Bona Fide Gurus", "in the Śrī Brahmā-madhva-Gauḍīya-sampradāya", "The Glories of Śrī Guru", "Prayers of Adoration",
  "The Glories of Vaiṣṇavas", "The Glories of Śrīla Rūpa Gosvāmī", "Prayer of Humility to Śrī Rūpa and Śrī Sanātana", "Prayer of Heartfelt Longing for One’s Cherished Desire", "Śrī Rūpānugatya-māhātmya",
  "The Glories of Śrī Śrīvāsa Ṭhākura", "The Glories of Śrī Gadādhara Paṇḍita", "The Glories of Śrī Advaita Ācārya", "Firm Faith in Śrī Nityānanda Prabhu", "The Wonderful Qualities of Nityānanda Prabhu",
  "Śrī Gaura-tattva", "The Wonderful Qualities of Śrī Gaurāṅga", "The Glories of Śrī Gaurāṅga", "Firm Faith in Śrī Gaurāṅga", "Regret", "The Glories of Gaura-Nityānanda", "Firm Faith in Gaura-Nityānanda",
  "The Glories of Gaurāṅga and His Associates", "Lamenting in Separation", "A Prayer for Mercy to Gaura-Kṛṣṇa", "Selected Songs from Śrī Rādhāṣṭaka", "Firm Faith in Śrī Rādhā",
  "The Life Goal of Śrī Raghunātha dāsa Gosvāmī", "The Beautiful Form of Śrī Kṛṣṇa", "The Wonderful Qualities of Śrī Kṛṣṇa", "The Sweet Pastimes of Śrī Kṛṣṇa", "Firm Faith in the Worship of Śrī Kṛṣṇa",
  "Prayers that Express Humility", "Self-dedication", "Yearning for Residence in Vṛndāvana", "Śrī Gaura-nāma-kīrtana", "Śrī Kṛṣṇa-nāma-kīrtana", "Aruṇodaya-kīrtana", "(kīrtana at sunrise)",
  "Śrī Nagara-kīrtana", "(chanting through the towns and villages)", "Other Kīrtanas", "Bhajana-kīrtana", "Ṣaḍ-aṅga-śaraṇāgati", "(the six limbs of surrender)", "Introduction", "Dainya", "(humility)",
  "Ātma-nivedana", "(submission of the self)", "Goptṛtve Varaṇa", "(acceptance of the Lord as one’s only maintainer)", "Avaśya Rakṣibe Kṛṣṇa – Viśvāsa Pālana", "(faith in Kṛṣṇa’s protection)",
  "Bhakti-anukūla-mātra Kāryera Svīkāra", "(acceptance of acts favorable for bhakti)", "Bhakti-pratikūla-bhāva Varjanāṅgīkāra", "(rejection of that which is unfavorable for bhakti)", "Guru-pūjā",
  "Predawn Ārati", "Noon Ārati", "Evening Ārati", "Tulasī Ārati", "Śrīman Mahāprabhu’s Observance of Śrī Hari-vāsara", "of Śrī Hari-vāsara", "Śrīman Mahāprabhu’s Observance", "Śrī Śrī Guru-Gaurāṅga", "Dhāma and Parikāra", "Verses for Recitation",
  "from Śrī Gīta-govinda", "Jhūlana-yātrā", "Śrī Govardhana Mahārāja", "Additional Songs", "Hankering for Ultimate Perfection",
];
const small = new Map([...SMALL.map((s) => [bare(s), s]), [bare("Śrī Rādhā-Kṛṣṇa"), "Śrī Śrī Rādhā-Kṛṣṇa"], [bare("Śrī Govardhana Mahārāja"), "Śrī Govardhana"]]);
const unknown = new Set();
const title = (s) => small.get(bare(s)) ?? (unknown.add(s), s.replace(/[<>]/g, "").trim());
/** the names, as they are written: «Śrīla narottama dāsa ṭhākura», «Based on the first verse of Śrī upadeśāmṛta» */
const names = (s) =>
  s.replace(/[\p{L}\p{M}’'-]+/gu, (w) => (/^(dāsa|dvaipāyana)$/.test(w) ? (w === "dāsa" ? w : "Dvaipāyana") : /[āīūṛṅñṭḍṇśṣṁḥ]/u.test(w) || /^(vaiṣṇava|narottama|kavirāja|devakīnandana|govinda|locana|gaura)/.test(w) ? w[0].toUpperCase() + w.slice(1) : w)).replace(/(Śrīla |Śrī |^)(\p{Ll})/gu, (_, a, c) => a + c.toUpperCase()).replace("Śri Śrīmad Bhaktsi", "Śrī Śrīmad Bhaktisi").replace("Ṭhakura", "Ṭhākura").replace("Ṭhākua", "Ṭhākura").replace("Bhaktvinoda", "Bhaktivinoda").replace(/\bdasa\b/, "dāsa").replace("Thakura", "Ṭhākura");

// ---- the contents: every song with its page
const songs = [];
for (const p of pages.filter((p) => p.n >= 7 && p.n <= 20)) for (const l of p.lines) if (l.bold && l.size >= 8.9 && l.size < 10.6) { const m = /^(.+?) (\d{1,3})$/.exec(l.s); if (m && +m[2] < 427) songs.push({ name: m[1], page: +m[2] }); }

// ---- what each line is
const body = pages.filter((p) => p.n > BODY && p.n <= BODY + 426);
const kind = (l) => {
  if (l.size > 12.5) return "big";
  if (l.bold && l.size > 11.6) return /^\p{Ll}/u.test(l.s) && !/^ha-stuti/.test(l.s) ? "verse" : "title";
  if (l.bold && l.size < 7.6 && !/\p{L}/u.test(l.s)) return "mark";
  if (l.bold && l.size < 8.2) return "small";
  if (l.bold && l.size < 8.7) return "ref";
  if (/^hankering for ultimate|^\(Bengali Rendition|^Spoken by|^composed by|^Why Śrī/i.test(l.s)) return "small";
  if (l.bold) return "verse";
  if (l.italic && l.size < 8.2 && l.x > 150) return "ref"; // («Nṛsiṁha Purāṇa»)
  return "text";
};
const join = joiner(wordsOf(body.flatMap((p) => p.lines.map((l) => l.s))));
const UP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const up = (s) => s.replace(/\d/g, (d) => UP[d]);
/** a line with the numbers of its notes up, and the words in italics between asterisks */
const marked = (l) => l.runs.map((r) => (r.size < l.size * 0.75 && /^\s*\d+[ ,.]*$/.test(r.s) ? up(r.s.trimEnd().trimStart()) : r.italic && !l.italic && /\p{L}/u.test(r.s) ? r.s.replace(/^(\s*)([\s\S]*?)(\s*)$/, "$1\u0001$2\u0002$3") : r.s)).join("");
const italics = (s) => s.replace(/([⁰¹²³⁴-⁹])(?=[\p{L}([\u0001])/gu, "$1 ").replace(/(^|\n)K\u0001/g, "$1\u0001K").replace(/\u0002([\s-]*)\u0001/g, "$1").replace(/\u0001\s*/g, "*").replace(/\s*\u0002/g, "*").replace(/\*([.,;:)]+)\*/g, "$1");
const tidy = (s) => s.replace(/\s+/g, " ").replace(/ ([),.;:]|[⁰¹²³⁴-⁹])/g, "$1").trim();

/** «Śrīla Rūpa Gosvāmī’s Śrī Padyāvalī (46, …)» → «Padyāvalī 46» */
const reference = (s) => {
  const t = tidy(s).replace(/^.*?[’']s (?=Śr)/, "").replace(/^Śrī(mad|la)? /, "");
  const m = /^(.*?),? ?\(([\d.]+(?:[–-]\d+)?)(?:, [^)]*)?\)$/.exec(t);
  return (m ? `${m[1]} ${m[2]}` : t).replace("Caitanya-caritāmṛta, Ādi-līlā", "CC Ādi").replace("Caitanya-caritāmṛta, Madhya-līlā", "CC Madhya").replace("Caitanya-caritāmṛta, Antya-līlā", "CC Antya");
};

// ---- the text
const sections = [];
let part = "", sub = "", section = null, notes = [], stanza = null, last = null;
const inWhole = (n) => n < 23; // the prayers go together, each with its title
const flush = () => { stanza = null; last = null; if (section && notes.length) { section.text.push("---", ...notes.map((n) => n)); } notes = []; };
const begin = (heading) => { flush(); sections.push((section = { heading, text: [], page: 0 })); };
const block = (ref, lines) => `::: verse ${ref}`.trimEnd() + `\n${lines.join("\n")}\n:::`;
/** the stanzas that go before a reference or a translation, in one: «1-2» */
const together = () => {
  const p = stanza.parts, first = p[0].n.split(/[–-]/)[0], end = p.at(-1).n.split(/[–-]/).at(-1);
  stanza.to[stanza.at] = block(stanza.ref || (p.length > 1 && first && end ? `${first}-${end.replace(/^CB Madhya 8\./, "")}` : p.at(-1).n), p.flatMap((v, i) => (i ? ["", ...v.lines] : v.lines)));
};
const missing = [];
const seen = new Set();
/** lines of a page (or of its notes) into blocks, in `to` */
const put = (lines, to, page) => {
  let prev = null;
  for (const l of lines) {
    let k = kind(l);
    if (k === "verse" && last?.k === "title" && prev && kind(prev) === "title" && l.size > 11.6) k = "title";
    if (k === "verse" && songs.some((s) => s.page === page && bare(s.name) === bare(l.s)) && !prev) k = "title"; // («Bhāi-re! Eka-dina Nīlācale», in another size)
    const text = tidy(k === "text" ? marked(l) : l.s);
    if (k === "big" || k === "mark") continue;
    if (k === "title") {
      const twoLines = last?.k === "title" && prev && prev.y - l.y < 16;
      const name = ((twoLines ? last.s + (/^ha-/.test(text) ? "" : " ") : "") + text).replace(/(\p{L})\d$/u, "$1");
      if (inWhole(page)) {
        if (twoLines) to[to.length - 1] = `### ${name}`;
        else to.push(`### ${text}`);
        last = { k: "title", s: name };
      } else {
        const clean = name.replace("Nṛsimha-stuti", "Nṛsiṁha-stuti").replace("Śrī Brahmā-saṁhita", "Śrī Brahma-saṁhitā");
        const heading = [part, sub, clean].filter(Boolean).join(" › ");
        if (twoLines) section.heading = heading;
        else begin(heading);
        to = section.text;
        section.page = page;
        last = { k: "title", s: name };
      }
      stanza = null;
    } else if (k === "small") {
      if (/>/.test(l.s) || last?.k === "sub") {
        const t = title(l.s);
        if (/can be Found/.test(t)) { /* (only sends to another page) */ }
        else if (inWhole(page)) to.push(`### ${t}`);
        else if (last?.k === "sub" && sub) sub = `${sub}${/^of /.test(t) ? " " : t.startsWith("(") || /^in the/.test(t) ? " " : " – "}${t}`;
        else sub = t;
        last = { k: "sub" };
      } else if (/^hankering/i.test(l.s)) { sub = part.startsWith("Siddhi") ? "" : "Siddhi-lālasā – Hankering for Ultimate Perfection"; last = { k: "sub" }; }
      else {
        const t = names(tidy(l.s).replace(/^~ | ~$/g, ""));
        if (/^\(Bengali/.test(t)) { section.heading += ` ${t}`; continue; }
        if (last?.k === "author") to[to.length - 1] = to.at(-1).replace(/\*$/, `  \n${t}*`);
        else to.push(`*${t}*`);
        last = { k: "author" };
      }
      stanza = null;
    } else if (k === "verse") {
      const s = text.replace(/\s*[¹²³⁴-⁹\d]$/, "");
      const at = / \(verse (\d+)\)$/.exec(s); // (of Caitanya-bhāgavata, Madhya 8)
      const n = /^\((\d{1,2}(?:[–-]\d{1,2})?)\)$|\s*\((\d{1,2}(?:[–-]\d{1,2})?)\)$/.exec(s.replace(/ \(verse \d+\)$/, ""));
      const line = s.replace(/ \(verse \d+\)$/, "").replace(/\s*\(\d{1,2}(?:[–-]\d{1,2})?\)$/, "").replace(/(\p{L})\d$/u, "$1").trim();
      // (a stanza ends with its number, or where the lines are further apart)
      const apart = prev && last?.k === "verse" && prev.y - l.y > l.size * 1.65 && prev.y > l.y;
      if (!stanza || stanza.after) { stanza = { at: to.length, to, parts: [{ lines: [], n: "" }], ref: "" }; to.push(""); }
      else if (stanza.done || apart) { stanza.parts.push({ lines: [], n: "" }); stanza.done = false; }
      const now = stanza.parts.at(-1);
      if (line) now.lines.push(line);
      if (n) { now.n = n[1] ?? n[2]; stanza.done = true; }
      if (at) now.n = `CB Madhya 8.${at[1]}`;
      // (each one by itself, while there is no translation: it is of all of them)
      to[stanza.at] = stanza.parts.map((v) => block(v.n, v.lines)).join("\n\n");
      last = { k: "verse" };
    } else if (k === "ref") {
      if (stanza && last?.k === "verse") { stanza.ref = reference(l.s); together(); last = { k: "ref" }; }
      else if (last?.k === "author") to[to.length - 1] = to.at(-1).replace(/\*$/, `  \n${names(text)}*`);
      else to.push(`*${names(text)}*`);
      stanza && (stanza.after = true);
    } else {
      const more = last?.k === "text" && to.length && (!prev || prev.y < l.y || prev.y - l.y < l.size * 1.42) && !/^\d+ \u0001?\p{Lu}/u.test(text);
      if (more) to[to.length - 1] = join(to.at(-1), text);
      else if (stanza && (last?.k === "verse" || last?.k === "ref")) { together(); to.push(`**Translation.** ${text}`); }
      else to.push(text.replace(/^(\d+) (?=\u0001?\p{Lu})/u, (_, n) => `${up(n)} `));
      if (stanza) stanza.after = true;
      last = { k: "text" };
    }
    prev = l;
  }
};
for (const p of body) {
  const page = p.n - BODY;
  const at = PARTS.find(([n]) => n === page);
  if (at) { part = at[1]; sub = ""; if (inWhole(page)) begin(part); }
  const lines = p.lines.filter((l) => l.y < 440 && l.y > 28 && Math.abs(l.size - 9.6) > 0.05);
  // the notes of the foot of the page: from the first line in their small letter to the end
  const foot = lines.findIndex((l) => !l.bold && l.size < 8.6 && !(l.italic && l.x > 150) && !/^Selected S/.test(l.s) && /^\d+ /.test(l.s));
  const cont = foot < 0 && notes.length ? lines.findIndex((l) => !l.bold && l.size < 8.6 && l.y < 140) : foot;
  put((cont < 0 ? lines : lines.slice(0, cont)).filter((l) => !/^Selected S|^the glories of$/i.test(l.s) || page < 23), section.text, page);
  if (cont >= 0) {
    const keep = [stanza, last];
    [stanza, last] = [null, foot < 0 ? { k: "text" } : null];
    put(lines.slice(cont), notes, page);
    [stanza, last] = keep;
  }
}
flush();
// against the contents of the book
const said = new Map(sections.map((s) => [`${bare(s.heading.split(" › ").at(-1))}|${s.page}`, s]));
for (const s of songs.filter((s) => s.page >= 23)) { const k = `${bare(s.name)}|${s.page}`; if (said.has(k)) seen.add(k); else missing.push(`${s.name} (${s.page})`); }
const extra = [...said.keys()].filter((k) => !seen.has(k) && +k.split("|")[1] >= 23);

// ---- what goes before the songs, as running text
const front = { "Introduction": [21, 26], "How to Perform Kīrtana – Words from our Ācāryas": [27, 38], "Jaya-dhvani": [39, 40] };
const plain = ([a, b]) => {
  const o = [];
  for (const p of pages.filter((p) => p.n >= a && p.n <= b)) {
    const big = p.lines.find((l) => l.size > 30); // (the first letter of a chapter, three lines high)
    const lines = p.lines.filter((l) => l.y < 440 && l.y > 28 && l.size < 15 && Math.abs(l.size - 9.6) > 0.05);
    const left = Math.min(...lines.map((l) => l.x));
    let prev = null;
    for (const l of lines) {
      const beside = big && l.y > big.y - 3 && l.y < big.y + 32;
      const t = (beside && !(prev && prev.y < big.y + 32) ? big.s : "") + tidy(marked(l));
      if (beside && prev && prev.y < big.y + 32) { o[o.length - 1] = join(o.at(-1), t); prev = l; continue; }
      if (o.length && !l.bold && (prev ? l.x < left + 6 && prev.y - l.y < l.size * 1.6 && !prev.bold : l.x < left + 6)) o[o.length - 1] = join(o.at(-1), t);
      else o.push(l.bold && l.size > 9.5 ? `**${tidy(l.s)}**` : t);
      prev = l;
    }
  }
  return o;
};
// (three names of authors with a letter wrong in the book)
const authors = (s) => s.replace(/Bhakti viveka(?= Bhāratī)/, "Bhakti Viveka").replace(/Bhaktivedānta trivikrama/, "Bhaktivedānta Trivikrama").replace(/Bhaktivedānta Nārāyāṇa/g, "Bhaktivedānta Nārāyaṇa");
// «kuto ‘pi»: a letter that is not said, with the sign turned
const elided = (s) => s.replace(/^::: verse[\s\S]*?\n:::/gm, (v) => v.replace(/ ‘(?=\p{Ll})(?![^\n]*’)/gu, " ’"));
const all = [...Object.entries(front).map(([h, r]) => ({ heading: h, text: plain(r) })), ...sections].filter((s) => s.text.length).map((s) => ({ heading: s.heading, text: authors(elided(italics(s.text.join("\n\n")))) + "\n" }));
const count = all.reduce((a, s) => a + (s.text.match(/^::: verse/gm) ?? []).length, 0);
fs.writeFileSync(out, JSON.stringify({ sections: all }, null, 1));
console.log(`${pages.length} páginas; ${all.length} secciones; ${count} estrofas; ${all.reduce((a, s) => a + s.text.length, 0)} letras`);
console.log(`índice del libro: ${songs.length} títulos; no encuentro ${missing.length}: ${missing.join("; ")}; de más: ${extra.join("; ")}`);
console.log(`títulos pequeños sin leer: ${[...unknown].join(" // ") || "ninguno"}`);
process.exit(0);
