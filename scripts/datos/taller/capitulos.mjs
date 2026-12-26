// The books that the workshop read well, but whose titles cannot be read (ornamental letters, devanāgarī taken for a title): their sections,
// again, by the chapters of their contents. The pages are not read again.   (26-12-2026)
//   node capitulos.mjs <record> <folder>    writes <folder>/<record>.json, to look at it and rehearse with ../ocr/pdfjs/cargar-uno.mjs
//   node capitulos.mjs <record> --dejar     the text and the EPUB of the workshop, with these chapters
import fs from "node:fs";
import path from "node:path";
import { HOME } from "./cambia.mjs";
import { corrector } from "./letras.mjs";
import { shape } from "./forma.mjs";
import { books, save } from "./libro.mjs";

const BOOKS = {
  // Harināma-cintāmaṇi, Golden Age Media, 2016
  6447: {
    drop: /^\W*CHAPTER \d+\W*$|^_ 9neface$|^Jnttaductian$|9nalague$|^\/4 \(Y|^INDEPENDENT OF KṚṢṆA$|^HoLY NAME(?: TO THE FAITHLESS)?$|^Pious ACTIVITIES TQ,$|^‘I’ AND ‘MINFE’$/i,
    chapters: [
      [1, "Śrī Harināma Cintāmaṇi"], [9, "Foreword"], [15, "Preface"], [19, "Introduction"], [23, "Prologue"],
      [27, "1. The Glories of the Holy Name"], [49, "2. Chanting the Holy Name"], [67, "3. Nāmābhāsa"], [89, "4. Criticizing Vaiṣṇavas"],
      [111, "5. Considering the Demigods Independent of Kṛṣṇa"], [131, "6. Disobeying the Spiritual Master"], [149, "7. Criticizing the Vedic Scriptures"],
      [165, "8. Interpreting the Holy Name"], [177, "9. Committing Sin on the Strength of the Holy Name"],
      [189, "10. Instructing the Glories of the Holy Name to the Faithless"], [197, "11. Equating Chanting with Pious Activities"],
      [211, "12. Inattention While Chanting"], [225, "13. Maintaining Attachments of ‘I’ and ‘Mine’"], [239, "14. Offenses in Devotional Service"],
      [251, "15. The Bhajana of Confidential Worship"],
    ],
  },
  // Laghu-bhāgavatāmṛta, Girirāja Publishing, 2016: two pages of the book in each one of the PDF
  6477: {
    heads: /BH[ĀA]GAVAT\p{L}*\s?M\p{L}*TA\b|PART (?:ONE|TWO|ON\p{L}*)|(?:ONE|TWO|THREE|THREEÉ|FOUR|FIVE|FIV E)\]|(?:RŪPA|AVASTH\p{L}|AVAT\p{L}RAS|BHAGAV\p{L}N)\s*[.•+\s]+\d{1,3}\W*$|^\W*(?:FOREWORD|PREFACE|INTRODUCTION)\s*[.•]\s*[xivXIV]+\W*$/u,
    drop: /^\W*(?:Chapter|Part) (?:One|Two|Three|Four|Five)\W*$|oreword$|^Preface$|^Śrīla Rūpa Gosvāmī$|ntroduction$|Svayaṁ-rūpa, Tad|Puruṣa-avatāras and|^Guṇa-avatāras$|Svayaṁ-bhagavān$|Yuga-avatārs|AAvasthas|ŚRĪ-(?:KṚṢṆ|BHAKT)ĀMṚTA|Nectar of|Devotees$/,
    chapters: [
      [1, "Śrī Laghu-bhāgavatāmṛta"], [7, "Foreword", /oreword$/], [9, "Preface", /^Preface$/], [12, "Śrīla Rūpa Gosvāmī", /^Śrīla Rūpa Gosvāmī$/], [17, "Introduction", /ntroduction$|^This edition of/],
      [22, "Part One, 1. Svayaṁ-rūpa, Tad-ekātma, and Āveśa"], [43, "Part One, 2. Puruṣa-avatāras and Guṇa-avatāras"], [76, "Part One, 3. Līlā-avatāras"],
      [124, "Part One, 4. Manvantara-avatāras and Yuga-avatāras", /^Chapter Four$/], [149, "Part One, 5. Para-avasthās and Svayaṁ-bhagavān", /^Chapter Five$/],
      [378, "Part Two. Śrī-bhaktāmṛta: The Nectar of Kṛṣṇa’s Devotees", /^Part Two$/],
    ],
  },
};

const [id, to] = [Number(process.argv[2]), process.argv[3]], b = BOOKS[id];
if (!b || !to) throw new Error("node capitulos.mjs <ficha> <carpeta> | --dejar");
const dir = path.join(HOME, "paginas", String(id)), pages = fs.readdirSync(dir).filter((f) => /^\d+\.json$/.test(f)).sort().map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));
const has = corrector().has, good = pages.filter((p) => !p.error);
const r = shape(good, has, { heads: b.heads, chapters: b.chapters.map(([page, title, at]) => ({ page, title, at, drop: b.drop })) });
// nothing is lost on the way: the words that had been left before, against these
const count = (s) => { const m = new Map(); for (const w of s.map((x) => x.text).join(" ").match(/[\p{L}\p{M}]{2,}/gu) ?? []) m.set(w, (m.get(w) ?? 0) + 1); return m; };
const was = count(shape(good, has).sections), now = count(r.sections), out = [];
for (const [w, n] of was) if ((now.get(w) ?? 0) < n) out.push([n - (now.get(w) ?? 0), w]);
console.log(`#${id}: ${r.sections.length} secciones, ${r.verses} versos; palabras que ya no están: ${out.reduce((a, x) => a + x[0], 0)} (${out.sort((a, z) => z[0] - a[0]).slice(0, 30).map(([n, w]) => `${w} ${n}`).join(", ")})`);
if (to === "--dejar") {
  const all = books(), s = save(all, all.get(id), { sections: r.sections, quality: r.quality, pages: pages.length }, "leído de la foto de sus páginas: puede tener erratas");
  console.log(s.file ?? "sin EPUB", s.less ? `faltan ${s.less}` : "");
} else fs.writeFileSync(path.join(to, `${id}.json`), JSON.stringify({ id, sections: r.sections }, null, 1));
