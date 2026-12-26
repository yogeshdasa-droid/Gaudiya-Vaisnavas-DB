// node slokamrta.mjs <pdf> <salida.json> <pdf de la edición anterior>   (26-12-2026, Whisper: «el slokamrta… tienen muchos versos,
// también deberían estar en Versos»). The PDF lacks the pages 133–162 (chapter 3): they come from the edition before it (the one of
// purebhakti.com, two pages on each sheet), each verse in the section where the index of this one says that it is.
// Śrī Ślokāmṛtam (Gaura Vāṇī, 948 pages) from its PDF, whose letter says what each thing is: chapter, section, topic, verse,
// reference, word for word, translation and notes. Its pages are in disorder in the PDF (the chapters 3 to 19 back to front): they
// go by the number printed on them. One section per section of the book, «Chapter 1 – Guru-tattva › 1) The Qualities…», with its
// topics («###»), and each verse as «::: verse SB 11.3.21 … :::», the way the app keeps them.
import fs from "node:fs";
import { iast, joiner, linesOf, wordsOf } from "./lineas-pdf.mjs";
const [pdf, out, older] = process.argv.slice(2);
const pages = await linesOf(pdf, { decode: iast });

// ---- the pages in their order
for (const p of pages) {
  const foot = p.lines.filter((l) => /^\d{1,3}$/.test(l.s)).sort((a, b) => a.y - b.y)[0]; // (under the text, where it ends)
  p.page = foot ? +foot.s : null;
  p.lines = p.lines.filter((l) => l !== foot && l.y < p.h * 0.925 && l.y >= 30 && !/^ŚRĪ ŚLOKĀMṚTAM - \p{Lu}+$/u.test(l.s)); // (and the title that every page repeats)
}
for (let i = 1; i < pages.length; i++) if (pages[i].page === null && pages[i - 1].page) pages[i].page = pages[i - 1].page + 1;
// (the titles that a whole chapter repeats, «TYPES OF BHAKTI»)
const shout = (l) => /\p{Lu}{3}/u.test(l.s) && l.s === l.s.toUpperCase() && !l.bold;
const again = new Map();
for (const l of pages.flatMap((p) => p.lines).filter(shout)) again.set(l.s, (again.get(l.s) ?? 0) + 1);
for (const p of pages) p.lines = p.lines.filter((l) => !shout(l) || again.get(l.s) < 3);
const first = pages.findIndex((p) => p.page === 1 && p.lines[0]?.size > 17);
const front = pages.slice(0, first), body = pages.slice(first).sort((a, b) => a.page - b.page);
const holes = [];
for (let i = 1; i < body.length; i++) if (body[i].page !== body[i - 1].page + 1) holes.push(`${body[i - 1].page}→${body[i].page}`);
console.log(`${pages.length} páginas; ${front.length} de delante; saltos en la numeración: ${holes.join(" ") || "ninguno"}`);

// ---- what each line is
const near = (a, ...b) => b.some((x) => Math.abs(a - x) < 0.35);
const kind = (l, p) => {
  if (l.bold && (l.size > 17 || /^Chapter \d+ [–-] /.test(l.s))) return "chapter";
  if (l.italic && l.size > 13.4) return /^~|^\d+\s*[).]/.test(l.s) ? "section" : "motto";
  if (l.italic && near(l.size, 11.8, 12)) return /^\d+\.\s/.test(l.s) ? "contents" : "topic";
  if (l.italic && near(l.size, 11.3, 11.5, 11)) return "topic";
  if (l.bold && l.size > 9.6) return "verse";
  if (l.italic && near(l.size, 9.3, 9.5) && l.x < p.left + 60 && !/\p{L}—\p{L}/u.test(l.s)) return "ref"; // (not a word for word in that letter)
  return "text";
};
const join = joiner(wordsOf(body.filter((p) => p.page < 946).flatMap((p) => p.lines.map((l) => l.s))));

/** the runs of a line, with what is in italics between asterisks */
const marked = (l) => l.runs.map((r) => (r.italic && /\p{L}/u.test(r.s) ? r.s.replace(/^(\s*)([\s\S]*?)(\s*)$/, "$1\u0001$2\u0002$3") : r.s)).join("");
const italics = (s) => s.replace(/\u0002([\s-]*)\u0001/g, "$1").replace(/\u0001\s*/g, "*").replace(/\s*\u0002/g, "*").replace(/\*\*/g, "").replace(/\*([.,;:)]+)\*/g, "$1");
const tidy = (s) => s.replace(/\s+/g, " ").replace(/\( /g, "(").replace(/ ([),.;:])/g, "$1").trim();

// ---- blocks: lines of the same kind one after another (a paragraph begins with a gap or further in)
// «1. athāto brahma-jijñāsā – Vedānta-sūtra 1.1.1», «15. ati bhakti corera lakṣaṇa - Too much devotion…»: a verse and what goes after it
const aphorism = (l) => {
  const n = l.runs.findIndex((r) => !r.bold && /\p{L}/u.test(r.s));
  const bold = l.runs.slice(0, Math.max(0, n)).map((r) => r.s).join("");
  if (l.bold || !/^\d{1,2}\. ?\p{Ll}/u.test(bold.trim()) || bold.length < 10) return [l];
  const part = (runs, k) => ({ ...l, runs, k, s: runs.map((r) => r.s).join("").replace(/\s+/g, " ").trim().replace(/^[–-]\s*|\s*[–-]$/g, "") });
  const rest = l.runs.slice(n);
  return [part(l.runs.slice(0, n), "verse"), part(rest, rest.filter((r) => r.italic).map((r) => r.s).join("").length * 2 > rest.map((r) => r.s).join("").length ? "ref" : "text")];
};
const blocksOf = (list) => {
const blocks = [];
for (const p of list) {
  p.left = Math.min(...p.lines.filter((l) => l.s.length > 40).map((l) => l.x), 60);
  let prev = null;
  for (const l of p.lines.flatMap(aphorism)) {
    const b = blocks.at(-1);
    let k = l.k ?? kind(l, p);
    if (k === "verse" && b?.k === "text" && /\p{L}-$/u.test(b.lines.at(-1).s)) k = "text"; // (a verse named in bold inside a note)
    if (k === "ref" && b?.k !== "verse" && b?.k !== "ref") k = "text"; // (a note all in italics)
    const gap = prev ? prev.y - l.y : 0;
    const same = b && b.k === k && k !== "contents" && (k === "text" ? l.x < p.left + 6 && (!prev || gap < 14) : prev ? gap < l.size * 1.62 : k === "verse" || k === "ref");
    if (same) b.lines.push(l);
    else blocks.push({ k, page: p.page, lines: [l] });
    prev = l;
  }
}
return blocks;
};
const said = (b, f = (l) => l.s) => b.lines.map(f).reduce((a, s) => join(a.trimEnd(), s.trimStart()));

// ---- the references as the app knows them; the others of the same verse, as the book gives them
const NAMES = [[/^CC Mad(?:hya)?\b\.?/i, "CC Madhya"], [/^CC [AĀ]di\b/i, "CC Ādi"], [/^CC Ant(?:ya)?\b/i, "CC Antya"], [/^BS\b/, "Brahma-saṁhitā"], [/^RRSN\b/, "Rādhā-rasa-sudhā-nidhi"], [/^VK\b/, "Vilāpa-kusumāñjali"], [/^MS\b/, "Manaḥ-śikṣā"], [/^GG\b/, "Gīta-govinda"], [/^BB\b/, "Bṛhad-bhāgavatāmṛta"], [/^PS\b/, "Prema-sampuṭa"], [/^SBG\b(?! p)/, "BG"], [/^Hari-bhakti-vil[aā]sa\b/, "HBV"]];
const refs = (s) => tidy(s).replace(/(\d)\. (\d)/g, "$1.$2").replace(/(līlā|līla|Ādi|Adi|Madhya|Antya)\. (?=\d)/g, "$1 ").split(/\s*[/]\s*(?=[^\d\s])/).map((r) => r.trim()).filter(Boolean).map((r) => NAMES.reduce((x, [a, b]) => x.replace(a, b), r));

// ---- the text
const sections = [];
let chapter = "", section = null, verses = 0, noRef = 0, noTr = 0, noSyn = 0;
const put = (t) => section.text.push(t);
const begin = (heading) => sections.push((section = { heading, text: [] }));
// «‘svarūpa’ haya», between its two signs; «śuśrūṣubhir ’tra», a letter that is not said
const quoted = (s) => s.replace(/(^|[\s(-])[‘'’]([\p{L}\p{M}][\p{L}\p{M} -]*?)['’](?=[\s,;.:)!?-]|$)/gu, "$1\u0001$2\u0002").replace(/(^|[\s-])[‘'](?=\p{Ll})/gu, "$1’").replace(/\u0001/g, "‘").replace(/\u0002/g, "’");
const gloss = (s) => (s.match(/—|--/g) ?? []).length >= 2 && /;/.test(s);
const write = (blocks) => {
for (let i = 0; i < blocks.length; i++) {
  const b = blocks[i];
  if (b.page >= 946) break; // (the index of its first lines, and the abbreviations: below)
  if (b.k === "chapter") { chapter = tidy(said(b)); begin(chapter); }
  else if (b.k === "section") {
    const name = tidy(said(b)).replace(/^~\s*|\s*~$/g, "").replace(/^(\d+)\. /, "$1) ");
    if (section && !section.text.length && section.heading === chapter) sections.pop();
    begin(`${chapter} › ${name}`);
  } else if (b.k === "contents") continue;
  else if (b.k === "motto") put(`*${tidy(said(b))}*`);
  else if (b.k === "topic") {
    const s = tidy(said(b)), t = s.replace(/^~\s*|\s*~$/g, "").replace(/^Yugala-gīta \(SB/, "11) Yugala-gīta (SB");
    // (a section whose title is in the letter of the topics: the number that goes after the last one)
    const n = /^(\d+)(\.\d)?\) /.exec(t), before = +(/› (\d+)/.exec(section?.heading)?.[1] ?? 0);
    if (n && chapter && section.heading.startsWith(chapter) && (n[2] ? +n[1] === before : +n[1] === before + 1) && !/adhikārī$/.test(t)) begin(`${chapter} › ${t}`);
    else if (!/^(Thus ends?|and Chapter \d|Chapter \d+ .*$|and Śrī Ślokāmṛtam|End of)/i.test(t)) put(t !== s ? `## ${t}` : `### ${t}`);
  }
  else if (b.k === "verse") {
    // (several verses in a row, whose reference, meaning and translation come after the last one: «SB 9.4.18-20»)
    const all = [b];
    while (blocks[i + 1]?.k === "verse" && all.length < 12 && !b.lines.some((l) => /\(\d{1,2}[a-z]?\)$/.test(l.s))) all.push(blocks[++i]);
    const lines = all.flatMap((v, n) => [...(n ? [{ s: "" }] : []), ...v.lines]).map((l) => tidy(l.s).replace(/^\((?:\d{1,2})\)\s*|\s*\(\d{1,2}[a-z]?\)$/g, "").replace(/^3\.\d+\s*|^\d{1,2}\. (?=\p{Ll})/gu, "")).map(quoted).join("\n").replace(/\n{3,}/g, "\n\n").trim().split("\n");
    const after = blocks[i + 1];
    // bold that is no verse: the names of a list, the titles of the invocations, the list of the ślokas most used (with their pages)
    const one = all.length === 1 && b.lines.length === 1 && after?.k !== "ref" && !(after?.k === "text" && gloss(after.lines.map((l) => l.s).join(" ")));
    if (b.lines.every((l) => /^(\d+ [–-]|•) /.test(l.s)) || (one && /^(\p{Lu}(?!\p{Lu})|\[|\()/u.test(b.lines[0].s) && !/[|।]$/.test(b.lines[0].s))) {
      put(b.lines.map((l) => `**${tidy(l.s)}**`).join("  \n"));
      continue;
    }
    let r = [];
    if (after?.k === "ref") r = refs(said(blocks[++i]));
    verses++;
    if (!r.length) noRef++;
    let t = `::: verse ${r[0] ?? ""}`.trimEnd() + `\n${lines.join("\n")}\n:::`;
    if (r.length > 1) t += `\n\n<small>${r.slice(1).join(" · ")}</small>`;
    if (blocks[i + 1]?.k === "text" && gloss(blocks[i + 1].lines.map((l) => l.s).join(" "))) {
      const g = tidy(said(blocks[++i])).replace(/\s*(?:—|--)\s*/g, " — ");
      t += `\n\n*Synonyms.* ${g}`;
    } else noSyn++;
    if (blocks[i + 1]?.k === "text") t += `\n\n**Translation.** ${tidy(italics(said(blocks[++i], marked)))}`;
    else noTr++;
    put(t);
  } else put(tidy(b.k === "ref" ? `<small>${said(b)}</small>` : italics(said(b, marked))));
}
};
// the first lines of its verses, with their page: the index of the book
const bare = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]/g, "");
const idx = pages.filter((p) => p.page >= 963).flatMap((p) => p.lines).map((l) => /^(.{6,}?)\s+(\d[\d, ]*)$/.exec(l.s)).filter(Boolean);

// ---- the chapter that its PDF lacks, from the edition before it
const lacks = () => {
  const title = "Chapter 3 – Bhagavat-tattva";
  const parts = [[133, "1) The Glories and Benefits of Śrīmad Bhāgavatam"], [144, "2) Śrīmad Bhāgavatam & Vedānta-sūtra"], [147, "3) The Book Bhāgavata & the Person Bhāgavata"], [150, "4) The Bhāgavatam Must Not be Neglected or Heard from a Non-Vaiṣṇava"], [154, "5) Other Bhāgavatam Topics"], [158, "6) Catuḥ Ślokī Bhāgavatam"], [161, "7) Catuḥ Ślokī Bhagavad-gītā"]];
  const all = old.flatMap((p) => p.lines);
  const from = all.findIndex((l) => l.s.startsWith("Chapter 3 – ")), to = all.findIndex((l) => l.s.startsWith("Thus ends the 3rd"));
  const mine = new Set(all.slice(from + 1, to).filter((l) => l.size > 9.2)); // (without the number of the page, the title that repeats and the number of each verse)
  const blocks = blocksOf(old.map((p) => ({ ...p, lines: p.lines.filter((l) => mine.has(l)) })).filter((p) => p.lines.length));
  // each verse with the title over it and what is under it: to the page where this edition has it
  const units = [];
  for (const b of blocks) {
    if (b.k === "section") continue;
    const u = units.at(-1);
    if (!u || (b.k === "topic" && u.verse) || (b.k === "verse" && u.verse && u.blocks.at(-1).k !== "verse")) units.push({ blocks: [b], verse: b.k === "verse" });
    else { u.blocks.push(b); u.verse ||= b.k === "verse"; }
  }
  const at = new Map();
  for (const m of idx) for (const n of m[2].split(/\D+/).map(Number).filter((n) => n >= 133 && n <= 162)) at.set(bare(m[1]).slice(0, 16), n);
  const found = new Set();
  let last = 133, topic = 133;
  units.forEach((u, i) => {
    const v = u.blocks.filter((b) => b.k === "verse").flatMap((b) => b.lines).map((l) => bare(l.s.replace(/^3\.\d+\s*/, "").replace(/^\[.*\]\s*/, "")));
    const k = v.flatMap((s) => [...at.keys()].filter((k) => s.slice(0, 16) === k || s.startsWith(k.slice(0, 12))))[0];
    if (k) found.add(k);
    u.page = k ? at.get(k) : last;
    u.i = i;
    if (!k) console.log(`  capítulo 3, sin página propia (${u.page}): ${u.blocks.find((b) => b.k === "verse")?.lines[0].s}`);
    last = u.page;
  });
  units.sort((a, b) => a.page - b.page || a.i - b.i);
  begin(title);
  put("*Śrīmad Bhāgavatam is the crown jewel of all revealed scriptures*");
  put("*Editorial note of this library:* the PDF of this edition lacks the pages 133–162. This chapter comes from the edition before it.");
  for (const [n, [page, name]] of parts.entries()) {
    begin(`${title} › ${name}`);
    write(units.filter((u) => u.page >= page && u.page < (parts[n + 1]?.[0] ?? 999)).flatMap((u) => u.blocks).map((b) => ({ ...b, page: 133 })));
  }
  const only = idx.filter((m) => at.has(bare(m[1]).slice(0, 16)) && !found.has(bare(m[1]).slice(0, 16)) && !/,/.test(m[2]));
  begin(`${title} › Verses of these pages that are only in the printed book`);
  put("The index of the book has these first lines too; the PDF lacks them:");
  put(only.sort((a, b) => a[2] - b[2]).map((m) => `${m[1]} … p. ${m[2]}`).join("  \n"));
  console.log(`capítulo 3, de la edición anterior: ${units.length} versos; del índice de esta faltan ${[...at].filter(([k]) => !found.has(k)).length}: ${idx.filter((m) => at.has(bare(m[1]).slice(0, 16)) && !found.has(bare(m[1]).slice(0, 16))).map((m) => `${m[1]} (${m[2]})`).join("; ")}`);
};
// «12) Bhramara-gīta (SB 10.47.12-21)»: each one its number
const numbered = () => {
  for (const s of sections) {
    const m = /\((SB) ([\d.]+?)\.(\d+)\s*-\s*(\d+)\)|(Brahm)[aā]-saṁhitā \((1), (29) - (56)\)/.exec(s.heading.replace("(SB 10.29-41)", "(SB 10.29.31-41)").replace("(SB 10.31.1-19 & 10.32.1-2)", "(SB 10.31.1-21)"));
    if (!m) continue;
    const nums = m[5] ? ["1", ...Array.from({ length: 28 }, (_, i) => `${29 + i}`)] : Array.from({ length: m[4] - m[3] + 1 }, (_, i) => `${+m[3] + i}`);
    const work = m[5] ? "Brahma-saṁhitā 5" : `SB ${m[2]}`;
    if (work === "SB 10.31") nums.splice(19, 2, "32.1", "32.2");
    const all = s.text.filter((t) => t.startsWith("::: verse")).length;
    console.log(`${s.heading}: ${all} versos, ${nums.length} números`);
    if (all !== nums.length) continue;
    let n = 0;
    s.text = s.text.map((t) => (t.startsWith("::: verse") ? t.replace(/^::: verse[^\n]*/, `::: verse ${`${work}.${nums[n++]}`.replace("10.31.32.", "10.32.")}`) : t));
  }
};
const old = older ? (await linesOf(older, { decode: iast, from: 45, to: 54, turned: true })) : null;
const cut = body.findIndex((p) => p.page > 132);
write(blocksOf(body.slice(0, cut)));
if (old) lacks();
write(blocksOf(body.slice(cut)));
numbered();
// the introduction, before; and the abbreviations of the references, after
const plain = (list) => { const o = []; for (const p of list) { let prev = null; for (const l of p.lines) { const gap = prev ? prev.y - l.y : 99; const big = l.bold && l.size > 13; if (big) o.push(`## ${l.s}`); else if (prev && !(prev.bold && prev.size > 13) && gap < l.size * 1.5 && l.x < 52 && o.length) o[o.length - 1] = join(o.at(-1), tidy(l.s)); else o.push(tidy(l.s)); prev = l; } } return o; };
const intro = front.filter((p) => p.lines.length && !/ONTENTS|^Contents|^\d+\. /m.test(p.lines.slice(0, 6).map((l) => l.s).join("\n")) && p.lines.filter((l) => / \d{1,3}$/.test(l.s)).length < 3 && !/^[ivx]+$/.test(p.lines.map((l) => l.s).join("")));
for (const p of intro) p.lines = p.lines.filter((l) => !/^[ivx]+$/.test(l.s));
const abbr = body.find((p) => /Abbreviations/.test(p.lines[0]?.s ?? ""));
const all = [{ heading: "Introduction", text: plain(intro) }, ...sections, ...(abbr ? [{ heading: "Abbreviations", text: abbr.lines.slice(1).map((l) => l.s) }] : [])].filter((s) => s.text.length).map((s) => ({ heading: s.heading.replace(/^(Chapter \w+) - /, "$1 – "), text: s.text.join("\n\n") + "\n" }));
// a few titles have each letter twice («ŚŚāānnttaa-rraassaa»); some sentences, the number of a note that the book does not have
// («…His own form.3»); and the title of the last chapters, that is at the end of the one before them
for (const s of all) s.text = s.text.replace(/(?:(\p{L})\1){3,}/gu, (w) => [...w].filter((_, i) => i % 2 === 0).join("")).replace(/(?<=\p{L}{3}[.,][”"]?)\d{1,2}(?=\s|$)/gu, "").replace(/\n\*Additional Chapters\*\n/, "\n").replace(/\n{3,}/g, "\n\n");
fs.writeFileSync(out, JSON.stringify({ sections: all }, null, 1));
console.log(`${all.length} secciones, ${verses} versos: sin referencia ${noRef}, sin palabra por palabra ${noSyn}, sin traducción ${noTr}; ${all.reduce((a, s) => a + s.text.length, 0)} letras`);

// ---- against its own index of first lines: every one of them, with its page
const text = bare(all.map((s) => (s.text.match(/::: verse[^\n]*\n[\s\S]*?\n:::/g) ?? []).map((v) => v.split("\n").slice(1, -1).join(" ")).join(" ")).join(" "));
const lost = idx.filter((m) => !text.includes(bare(m[1]).slice(0, 18)));
console.log(`índice del libro: ${idx.length} primeras líneas, ${lost.length} que no encuentro`);
fs.writeFileSync(out.replace(/\.json$/, "-faltan.txt"), lost.map((m) => m[0]).join("\n"));
process.exit(0);
