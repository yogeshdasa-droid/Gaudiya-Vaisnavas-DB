// The books that the workshop has read, ready to go into the app: their text again from the pages that were read (nothing is read again),
// with clean titles, or by pages as they are now in the app («pp. 1–6»: its chapters come from the PDF, chapters.ts).   (26-12-2026)
//   node pone.mjs <folder> [id,id]     writes <folder>/<record>.json, for ../ocr/pdfjs/cargar-uno.mjs (--ver: the words that «withP» and «acute» change)
import fs from "node:fs";
import path from "node:path";
import { HOME } from "./cambia.mjs";
import { corrector, fold } from "./letras.mjs";
import { shape } from "./forma.mjs";
import { books } from "./libro.mjs";
import { BARE, cleaner } from "./sobran.mjs";

const c = corrector(), SIGN = /[āīūṛṝḷṇṣśṭḍḥṁṅñ]/i;
const PLACE = /^(?:chapter|section|canto|act|scene|part|book|text|anuccheda|verse|appendix|cap[ií]tulo|parte|volume)\b/i;
// the first pages: who wrote it, who prints it
const FRONT = /^(?:by|his divine grace|a\.? ?c\.? ?bhaktivedanta|swami prabhup|founder|published|publisher|printed|edited|translated|books? by|other (?:major )?(?:books|writings)|limited printing|bhaktivedanta book|the bhaktivedanta|all glor|also known|iskcon cent|international society|taken from|professor|dr\.|volume [ivx]+$|sr[iī]la (?:sacc|bhaktiv)|tattva vic[aā]ra pub|(?:table of )?contents(?: \W?\w)?$|letters from)/i;
/** A title as it is to be shown; null: a line of a verse, a running title, letters that could not be read. */
export function title(raw, times) {
  const t = raw.replace(/\s+/g, " ").replace(/^[^\p{L}\p{N}“"(]+|[^\p{L}\p{N}.?!”")’']+$/gu, "").replace(/(\p{L})[¹²³⁴⁵⁶⁷⁸⁹⁰]+(?=\s|$)/gu, "$1").trim(), w = t.match(/[\p{L}\p{M}’']+/gu) ?? [];
  if (!w.length || t.length > 95 || times > 2 || FRONT.test(fold(t))) return null;
  if (PLACE.test(t) && /^\p{L}+[\s:.]+(?:[ivxlc]+|\d+|one|two|three|four|five|six|seven|eight|nine|ten|\p{L}+teen|\p{L}+ty|\p{L}+(?:st|nd|rd|th))\b/iu.test(t) && !/[|{}~¢€¥£\\@#*_•√¬]/.test(t)) return t;
  if (/[|{}~¢€¥£\\@#*_•√¬=+<>]|[¹²³⁴⁵⁶⁷⁸⁹⁰]|\p{Ll}\p{Lu}|\d\p{L}|\p{L}\d/u.test(t) || /^\p{Ll}/u.test(t) || /[-–,;]$/.test(raw.trim())) return null;
  const long = w.filter((x) => x.length > 2), known = long.filter((x) => c.has(x.replace(/[’']s?$/, "")) > 2).length;
  if (!long.some((x) => x.length > 3) || known < long.length || w.filter((x) => x.length === 1 && !/^[aioyeAIOYE]$/.test(x)).length) return null;
  // (the first line of a verse, with a capital letter)
  return w.length > 3 && w.filter((x) => SIGN.test(x)).length > w.length * 0.6 && !/^(?:Śrī|Sri)/i.test(t) ? null : t;
}

// the books whose titles are all there and well read; the rest, by pages: a list with half of its chapters says of the others what they are not
const TITLED = new Set([6008, 6501, 6505, 6507, 6518, 6620, 6775]);
// printed with worn letters: many «c» were read as «e» («whieh», «erown»). A word that is none, and is one with its «c» back (and only one), is that one
const WORN_C = new Set([6304]);
const withC = (text) => text.replace(/[\p{L}\p{M}]{3,}/gu, (w) => {
  if (!/e/i.test(w) || c.has(w)) return w;
  const at = [...w.matchAll(/e/gi)].map((m) => m.index), put = (s, i) => s.slice(0, i) + (s[i] === "E" ? "C" : "c") + s.slice(i + 1);
  const can = [...new Set(at.flatMap((i) => [put(w, i), ...at.filter((j) => j > i).map((j) => put(put(w, i), j))]))].filter((x) => c.has(x) > 2);
  return can.length === 1 ? can[0] : w;
});
const drop = /^\W*(?:(?:chapter|appendix) \p{L}+|act \p{L}+|(?:january|february|march|april|may|june|july|august|september|october|november|december)(?:, 19\d\d)?|19\d\d|preface|foreword|introduction|conclusion|glossary|index)\W*$|^(?:the pastimes of (?:nityananda prabhu|lord k.*)|the glories of .*|pastimes in .*garden|mahaprabhu.s water sports.*|in narendra.*|descriptions? of.*|vaikun.ha|the \p{L}+ shower of .*|considerations|achievement of the|characteristics of|direct and indirect|putana|batsasur|the serpent k.*|manmatha.*|r.dh.-(?:sa.ga|pras.d.*)|ve.u-.*|.arad-vi.*|gaur.-t.rtha.*|varieties of planetary systems|antimaterial worlds)$/iu;
// a Bhakti-rasāmṛta-sindhu with the number of each verse before it («||1.2.221||»); the base of verses reads it after its verse, as the whole
// edition has it (verse_brs.rs), and took what was before, a commentary, for the verse. Here it is «[1.2.221]»: it is there, and says nothing else
const BEFORE = new Set([6066]);
const before = (text) => text.replace(/\|\|\s*\*?\s*(\d)\s*\.\s*(\d{1,2})\s*\.\s*(\d{1,3}(?:\s*[-–,]\s*\d{1,3})?)\s*\*?\s*\|\|\*?/g, "[$1.$2.$3]");
// a slanted capital letter that was read as two, in one book: «(VJaiva Dharma Chapter 4)» (28-12-2026: 49 times in #6765)
const SLANTED = new Set([6765]);
const slanted = (text) => text.replace(/\([V√/]*J?V?aiva(?=\s+Dharma)/g, "(Jaiva").replace(/\(VWi[sṣ][nṇ]upriyā/g, "(Viṣṇupriyā");
// a slanted «p» with a tall stem, read as «b» («bādāmbuja», «kṛbā», «paraṁbparā»), in the books of one press. A word that is none, and is one with
// its «p» back (and only one), is that one   (30-12-2026: 144 words in these nine, seen one by one; in the others «b» is «b»: «basted»)
const TALL_P = new Set([6520, 6726, 6727, 6728, 6729, 6730, 6731, 6759, 6911]);
const withP = (text) => text.replace(/[\p{L}\p{M}]{4,}/gu, (w) => {
  if (!/b/i.test(w) || c.has(w) || /^(?:bins|daraba)$/i.test(w)) return w; // (a village, near Jagatsinghapur)
  const at = [...w.matchAll(/b/gi)].map((m) => m.index), can = [...new Set([w.replace(/([mṁ])(?:bp|pb)/g, "mp"), ...at.map((i) => w.slice(0, i) + (w[i] === "B" ? "P" : "p") + w.slice(i + 1))])].filter((x) => x !== w && c.has(x) > 2);
  if (can.length !== 1) return w;
  if (process.argv.includes("--ver")) console.log("  ", w, "→", can[0]);
  return can[0];
});
// «ā» read as «á», or as two letters («bráāhmaṇa», «nāárada»): an acute accent is in no Sanskrit word. Of a word that has other signs, or that
// is one with its long letters and is none without them (Spanish stays: «Señor», «devoción», «así»)   (30-12-2026)
const LONG = { á: "ā", í: "ī", ú: "ū", Á: "Ā", Í: "Ī", Ú: "Ū" };
// (a book in Spanish: «māás» is «más», and «maháābhāva» is «mahābhāva»; the one that is a word, and with no other sign, the Spanish one)
const SPANISH = new Set([6576, 6911]);
const acute = (text, spanish) => text.replace(/[\p{L}\p{M}]*[áíú][\p{L}\p{M}]*/giu, (w) => {
  if (c.has(w)) return w;
  const to = w.replace(/[áíú]/gi, (x) => LONG[x]).replace(/([āīū])\1+/giu, "$1"), sanskrit = w.length > 3 && SIGN.test(w.replace(/ñ/gi, ""));
  if (spanish) {
    const es = w.replace(/[aāá]*(?:āá|áā)[aāá]*/gi, "á").replace(/[iīí]*(?:īí|íī)[iīí]*/gi, "í").replace(/[uūú]*(?:ūú|úū)[uūú]*/gi, "ú"), first = /^\p{Lu}/u.test(w) ? es[0].toUpperCase() + es.slice(1) : es;
    if (c.has(first) > c.has(to) || (!c.has(to) && !/[ṛṝḷṇṣśṭḍḥṁṅ]/i.test(w))) return first;
  }
  if (!sanskrit && !(w.length > 3 && c.has(to) > 0)) return w;
  if (process.argv.includes("--ver")) console.log("  ", w, "→", to);
  return to;
});
// slips of one verse, seen in the photo of its page
const OWN = { 6726: [["vāṅ-manah-kāyaiḥ sa sāstrajñaḥ", "vāṅ-manaḥ-kāyaiḥ sa śāstrajñaḥ"], ["sloka-padasya vaktāpi", "śloka-pādasya vaktāpi"]] };
// those that are read by their chapters, said by hand: [page, title]
const months = (year, l) => l.map(([page, m, at]) => [page, `${m} ${year}`, at]);
const CHAPTERS = {
  6021: [[1, "Letters from Śrīla Prabhupāda, volume II"], ...months(1969, [[5, "January"], [34, "February"], [89, "March"], [134, "April"], [154, "May", /^69-5-1/], [196, "June"], [239, "July"], [296, "August"], [329, "September", /^69-9-1/], [360, "October"], [391, "November"], [422, "December"]]), ...months(1970, [[442, "January"], [487, "February"], [544, "March"], [588, "April"], [640, "May", /^70-5-1/], [670, "June"]])],
  6022: [[1, "Letters from Śrīla Prabhupāda, volume I"], [5, "Preface"], [6, "1947–1949"], [19, "The 1950s"], [87, "1966"], ...months(1967, [[115, "January"], [121, "February"], [134, "March"], [147, "April"], [160, "May", /^67-5-1/], [169, "June"], [178, "July"], [184, "August", /^67-8-1/], [195, "September", /^67-9-1/], [209, "October"], [231, "November"], [245, "December"]]), ...months(1968, [[263, "January"], [289, "February"], [328, "March"], [359, "April"], [376, "May", /^68-5-1/], [391, "June"], [428, "July"], [456, "August"], [488, "September", /^68-9-1/], [516, "October"], [559, "November"], [600, "December"]]), [643, "January 1969"]],
  6071: [[1, "Act One. Veṇu-nāda-vilāsa"], [60, "Act Two. Manmatha-lekha"], [131, "Act Three. Rādhā-saṅga"], [197, "Act Four. Veṇu-haraṇa"], [266, "Act Five. Rādhā-prasādana"], [351, "Act Six. Śarad-vihāra"], [431, "Act Seven. Gaurī-tīrtha-vihāra"], [544, "Epilogue"]],
  6239: [[1, "Mādhurya-kādambinī"], [2, "The First Shower of Nectar"], [6, "The Second Shower of Nectar", /^the second/i], [8, "The Third Shower of Nectar", /^the third/i], [13, "The Fourth Shower of Nectar", /^the fourth/i], [14, "The Fifth Shower of Nectar", /^the fifth/i], [15, "The Sixth Shower of Nectar", /^the sixth/i], [16, "The Seventh Shower of Nectar", /^the seventh/i], [17, "The Eighth Shower of Nectar", /^the eighth/i]],
  6475: [[1, "Easy Journey to Other Planets"], [16, "Preface"], [18, "Antimaterial Worlds"], [70, "Varieties of Planetary Systems"], [98, "Glossary"], [102, "Index"]],
  6497: [[1, "Śrī Caitanya-bhāgavata, Antya-khaṇḍa 5–10"], [6, "Foreword"], [8, "5. The Pastimes of Nityānanda Prabhu"], [179, "6. The Glories of Nityānanda Prabhu"], [217, "7. Pastimes in Śrī Gadādhara’s Garden"], [257, "8. Mahāprabhu’s Water Sports in Narendra-sarovara"], [303, "9. The Glories of Advaita Prabhu"], [405, "10. The Glories of Śrī Puṇḍarīka Vidyānidhi"]],
  6622: [[1, "Śrī Kṛṣṇa-saṁhitā"], [9, "Preface"], [11, "Foreword"], [13, "Introduction"], [74, "1. Descriptions of Vaikuṇṭha"], [84, "2. Descriptions of the Lord’s Energies"], [98, "3. Descriptions of the Lord’s Incarnations"], [104, "4. The Pastimes of Lord Kṛṣṇa (1)"], [112, "5. The Pastimes of Lord Kṛṣṇa (2)"], [122, "6. The Pastimes of Lord Kṛṣṇa (3)"], [129, "7. Considerations on Kṛṣṇa’s Pastimes"], [135, "8. Direct and Indirect Considerations on the Moods of Vraja"], [147, "9. Achievement of the Lotus Feet of Lord Kṛṣṇa"], [159, "10. Characteristics of Lord Kṛṣṇa’s Associates"], [170, "Conclusion"], [206, "Appendix A. Pūtanā"], [214, "Appendix B. Batsasur"], [220, "Appendix C. The Serpent Kāliya"], [224, "Glossary"]],
};
const [out, ids] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
if (!out) throw new Error("node pone.mjs <carpeta> [ficha,ficha]");
fs.mkdirSync(out, { recursive: true });
const all = books(), state = JSON.parse(fs.readFileSync(path.join(HOME, "estado.json"), "utf8"));
for (const id of ids ? ids.split(",").map(Number) : Object.keys(state).filter((k) => state[k].done && !state[k].error).map(Number)) {
  const dir = path.join(HOME, "paginas", String(id)), b = all.get(id);
  if (!b || !fs.existsSync(dir)) { console.log(id, "NO: sin páginas"); continue; }
  const pages = fs.readdirSync(dir).filter((f) => /^\d+\.json$/.test(f)).sort().map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"))).filter((p) => !p.error), total = pages.length;
  const name = b.title.replace(/ · \d+$/, "").replace(/\.pdf\b/i, "").trim();
  const byHand = CHAPTERS[id], how = byHand ? "capítulos" : TITLED.has(id) ? "títulos" : "páginas";
  const r = shape(pages, c.has, byHand ? { chapters: byHand.map(([page, title, at]) => ({ page, title, at, drop })) } : { title, by: how === "páginas" ? "pages" : undefined });
  const put = WORN_C.has(id) ? withC : BEFORE.has(id) ? before : SLANTED.has(id) ? slanted : TALL_P.has(id) ? withP : (text) => text;
  const clean = cleaner(c, BARE.has(id)), sections = r.sections.map((s) => ({ ...s, heading: s.heading.replace(/^…/, name), text: (OWN[id] ?? []).reduce((t, [a, b]) => t.replace(a, b), acute(put(clean.text(s.text)), SPANISH.has(id))) }));
  fs.writeFileSync(path.join(out, `${id}.json`), JSON.stringify({ id, title: b.title, source: b.source, quality: r.quality, photo: true, sections }, null, 1));
  console.log(`#${id} ${name.slice(0, 50)} [${total} p.] ${how}${how === "páginas" ? "" : ": " + sections.map((s) => s.heading).join(" | ")}`);
}
