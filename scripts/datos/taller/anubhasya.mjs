// The Anubhāṣya of Śrīla Bhaktisiddhānta Sarasvatī Ṭhākura (with the Amṛta-pravāha-bhāṣya), in English, from bhaktinotes.org/anubhasya → a book for
// harmonist-pon.mjs (a-….json). In the site there is a page for each chapter; the ones that there are go in, each verse in its own section and
// its notes beside it. The translation is © Bhakti Notes: for the private library only, never in the release nor in GitHub.   (1-1-2027)
//   node anubhasya.mjs <folder>\a-anubhasya.json        looks for the chapters that its index has, and writes the book with all of them
import fs from "node:fs";
import { paragraphs } from "./harmonist-web.mjs";

const HOME = "https://bhaktinotes.org/anubhasya/", get = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.text(); };
const index = await get(HOME), LILA = { 1: "Ādi", 2: "Madhya", 3: "Antya" };
const list = [...new Set([...index.matchAll(/href="(?:https:\/\/bhaktinotes\.org)?\/anubhasya\/(\d)\/(\d+)\/?"/g)].map((m) => `${m[1]}/${m[2]}`))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
// (the three lines in Bengali that are not hidden in the site go too; two bold pieces, or two in italics, one after the other, are one)
const one = (h) => paragraphs(h).filter((p) => !/\p{Script=Bengali}{2}/u.test(p)).join("\n\n").replace(/(?<=\S)\*\* \*\*(?=\S)/g, " ").replace(/(?<=[^\s*])\* \*(?=[^\s*])/g, " ");
const sections = [{ heading: "About this text", text: [
  "English translations of two Bengali commentaries on *Śrī Caitanya-caritāmṛta*: the **Anubhāṣya** of Śrīla Bhaktisiddhānta Sarasvatī Ṭhākura and the **Amṛta-pravāha-bhāṣya** of Śrīla Bhaktivinoda Ṭhākura.",
  "The Sanskrit and Bengali verses and their English translations are from the edition of Śrīla A. C. Bhaktivedanta Swami Prabhupāda.",
  `Source: bhaktinotes.org/anubhasya (chapters there on ${new Date().toISOString().slice(0, 10)}: ${list.map((x) => `${LILA[x[0]]}-līlā ${x.slice(2)}`).join(", ")}). The Bengali text of the commentaries can be seen there.`,
  "Translations and notes © 2026 Bhakti Notes, all rights reserved; verses and translations of Śrīla Prabhupāda’s edition, under their own copyright. Copy for private reading.",
].join("\n\n") }];
for (const ch of list) {
  const name = `${LILA[ch[0]]} ${ch.slice(2)}`;
  let h = await get(`${HOME}${ch}/`);
  h = h.slice(h.lastIndexOf("<div", h.indexOf("CHAPTER SUMMARY")), h.search(/Serving the Parampara/)).replace(/<a [^>]*class="bengali-toggle"[\s\S]*?<\/a>/g, "");
  // (the Bengali: each group is a div of divs without others inside)
  h = h.replace(/<div id="anubhasya-bengali-\d+"[^>]*>(?:\s*<(div|p)[^>]*>(?:(?!<\/?(?:div|p)\b)[\s\S])*<\/\1>)*\s*<\/div>/g, "").replace(/<div class="verse-bengali">[\s\S]*?<\/div>/g, "").replace(/<p class="(?:notes-backlink|anubhasya-note-link)"[\s\S]*?<\/p>/g, "").replace(/<div class="series-navigation">[\s\S]*?<\/div>/g, "");
  const k = h.search(/<h2[^>]*>(?:\s|<[^>]+>)*Chapter Outline/), body = h.slice(0, k < 0 ? undefined : k), notes = k < 0 ? "" : h.slice(k);
  const parts = body.split(/(?=<div class="heading-english-pair">|<div class="verse-number">)/);
  // the notes: those of a verse, and the general ones
  const own = new Map(), general = [];
  for (const n of notes.split(/(?=<h2)/)) {
    const m = /^<h2[^>]*>([\s\S]*?)<\/h2>/.exec(n); if (!m) continue;
    const title = one(m[1]).replace(/\*/g, ""), v = /Notes on \d+\.\d+\.(\d+)/.exec(title);
    let t = n.slice(m[0].length).replace(/<h4[^>]*>([\s\S]*?)<\/h4>/g, (_, x) => `<p><strong>${x.replace(/<\/?strong>/g, "")}</strong></p>`);
    t = t.replace(/<div class="notes-list-item notes-list-level-(\d)"[^>]*><span class="notes-list-marker">([^<]*)<\/span>\s*<div>([\s\S]*?)<\/div>\s*<\/div>/g, (_, d, mark, x) => `<p>\u0003${d}${/\d/.test(mark) ? mark.trim() + " " : "- "}${x}</p>`);
    t = one(t).replace(/\u0003(\d)/g, (_, d) => "  ".repeat(+d)).replace(/\n\n(?=\s*(?:- |\d+\. ))/g, "\n");
    if (v) own.set(+v[1], t); else if (t) general.push({ heading: `${name} · ${title}`, text: t });
  }
  let over = "";
  const first = parts.shift();
  sections.push({ heading: `${name} · Chapter Summary`, text: one(first.replace(/<div class="commentary-title">CHAPTER SUMMARY<\/div>/, "")) }, ...general);
  for (const p of parts) {
    const title = (x) => x.replace(/<div class="commentary-title">([\s\S]*?)<\/div>/g, "<p><strong>$1</strong></p>").replace(/<div class="verse-transliteration">([\s\S]*?)<\/div>/g, "<p><em>$1</em></p>");
    if (p.startsWith('<div class="heading-english-pair">')) { over += (over ? "\n\n" : "") + "**" + one(p).replace(/\*/g, "") + "**"; continue; }
    const m = /^<div class="verse-number">([\s\S]*?)<\/div>/.exec(p), no = one(m[1]).split(".").slice(2).join("."), v = parseInt(no);
    sections.push({ heading: `${name}.${no}`, text: [over, one(title(p.slice(m[0].length))), own.has(v) ? "**NOTES**\n\n" + own.get(v) : ""].filter(Boolean).join("\n\n") });
    own.delete(v); over = "";
  }
  if (own.size) console.log("notas sin su verso:", [...own.keys()]);
  if (over) console.log("encabezado suelto:", over.slice(0, 100));
}
fs.writeFileSync(process.argv[2], JSON.stringify({ title: "Anubhāṣya · Śrī Caitanya-caritāmṛta", dir: "Libros/Śrīla Bhakti Siddhānta Sarasvatī", source: HOME, cover: null, sections }, null, 1));
console.log(`${list.length} capítulo(s), ${sections.length} partes, ${Math.round(sections.reduce((n, s) => n + s.text.length, 0) / 1000)}K letras`);
