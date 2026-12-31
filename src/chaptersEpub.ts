// The chapters of a book kept by pages, as its EPUB has them (30-12-2026, Whisper: «can we make it look as when I open
// them with the epub reader?»). The titles of an EPUB were taken from the printed page: with them come the cover, the
// running titles, verses in bold and lines badly read. Only what is a title stays, each in its place in the text.
import type { TocEntry } from "./api";
import { breathe, calm, type Chapter, numberOf, type Part, tidyTitle, words } from "./chapters";
import { goesOn } from "./pages";
import { titleOf } from "./verseRefs";

/** a title of the EPUB, and the first words that are read there */
export interface EpubChapter {
  title: string;
  text: string;
}

const UNITS = "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred first second third fourth fifth sixth seventh eighth ninth tenth uno dos tres cuatro cinco seis siete ocho nueve diez once doce primero segundo tercero".split(" ");
const UNIT = `(?:${[...UNITS].sort((a, b) => b.length - a.length).join("|")})`;
/** «Chapter 7», «CHAPTER ONE HUNDRED AND THIRTYNINE», «Capítulo II» */
const LABEL = `(?:chapter|cap[ií]tulo|canto|wave|ray|anuccheda|section|sección)\\s+(?:\\d{1,3}(?:\\.\\d{1,2})?|[ivxlc]{1,9}|${UNIT}(?:(?:\\s+and\\s+|[\\s-]?)${UNIT}){0,6})`;
const LABELLED = new RegExp(`^${LABEL}(?![\\p{L}\\d])`, "iu");
const BARE = new RegExp(`^${LABEL}[\\s.:–—-]*$`, "iu");
const roman = (s: string) => {
  const v: Record<string, number> = { i: 1, v: 5, x: 10, l: 50, c: 100 };
  return [...s].reduce((n, c, i) => n + (v[c] < (v[s[i + 1]] ?? 0) ? -v[c] : v[c]), 0);
};
/** «one hundred and thirtynine» → 139, «XIV» → 14, «7» → 7 */
function countOf(text: string): number {
  const said = text.toLowerCase().trim();
  if (/^\d/.test(said)) return parseInt(said, 10);
  if (/^[ivxlc]+$/.test(said)) return roman(said);
  let n = 0;
  for (const w of said.match(new RegExp(UNIT, "g")) ?? []) {
    if (w === "hundred") n = Math.max(1, n) * 100;
    else n += { sixty: 60, seventy: 70, eighty: 80, ninety: 90 }[w] ?? numberOf(w);
  }
  return n;
}
/** «Chapter one hundred and thirtynine» → «Chapter 139» */
function inFigures(title: string): string {
  const m = LABELLED.exec(title);
  if (!m) return title;
  const [unit, ...rest] = m[0].split(/\s+/);
  if (/^\d/.test(rest[0])) return title;
  const n = countOf(rest.join(" "));
  return n ? `${unit[0].toUpperCase()}${unit.slice(1).toLowerCase()} ${n}${title.slice(m[0].length)}` : title;
}
const DIVISION = /^(?:part|parte|book|libro|canto|division)\s+(?:\d{1,3}|[ivxl]{1,7}|\p{L}{3,9})(?!\p{L})/iu;
const BARE_DIVISION = /^(?:part|parte|book|libro|canto|division)\s+(?:\d{1,3}|[ivxl]{1,7}|one|two|three|four|five|six|seven|eight|nine|ten|uno|dos|tres|cuatro|cinco|primera|segunda|tercera)[\s.:–—-]*$/iu;
/** what stands beside the chapters, before them and after */
const OUTER = /^(?:the )?(?:foreword|preface|prologue|prólogo|prefacio|introduction|introducción|introductory|dedication|dedicatoria|acknowledge?ments?|agradecimientos?|publisher['’]?s? note|editor['’]?s? note|translator['’]?s? note|nota del|epilogue|epílogo|conclusion|conclusión|afterword|appendix|appendices|apéndice|glossary|glosario|bibliography|bibliografía|index|verse index|general index|pronunciation|guide to|about the author|sobre el autor|maṅgalācaraṇa|maṅgalācharaṇa|maṅgala-ācaraṇa)(?!\p{L})/iu;
const CONTENTS = /^(?:table of )?(?:contents|contenidos?|[ií]ndice(?: general)?)(?:\s+pages?)?$/i;
/** the names of who wrote, translated or printed the book */
const CREDIT = /\b(?:rights reserved|vedic library|publishing co)\b|\s(?:by|por)$|^(?:by|por|translated|traducid|edited|editad|compiled|published|publicad|printed|founder|founded|also by|books? by|other books|available|copyright|©|all rights|limited printing|world headquarters|international society for|bhaktivedanta book trust|archaeological survey|his divine grace|srila [ab]\.? ?[cr]\.|śrī śrīmad|oṁ viṣṇup|om vi[sṣ][nṇ]up|a\. ?c\. ?bhaktivedanta|first (?:edition|printing)|isbn|www\.|https?:|[a-z\d-]+\.(?:com|org|net)\b|jaya? śrī|all glor(?:y|ies) to|e-?mail|tel\b)/iu;
/** signs that a title does not have: the letters of another alphabet read as ours leave them */
const NOISE = /[|\\{}[\]<>=~^_@#$%*+€£¥¢®™°¬¦§¿¡•■□◆●►²³¹⁰⁴⁵⁶⁷⁸⁹√∙]|\p{L}\d\p{L}|\p{Ll}\p{Lu}{2}|(?:^|\s)\p{P}{2,}(?:\s|$)/u;

const fold = (s: string) => words(s).map((x) => x.w).join(" ");

/** A title fit to be read, or null: a verse, a sentence, an entry of the printed contents, a line badly read. */
export function goodTitle(raw: string): string | null {
  let x = raw.normalize("NFC").replace(/[¹²³⁴⁵⁶⁷⁸⁹⁰*†‡]+$/u, "").replace(/\s+/g, " ").trim();
  // «1 / Characteristics of…», «“Your Original Consciousness…»
  x = x.replace(/^(\d{1,3})\s*[/|]\s*/, "$1. ").replace(/^["“”‘’'`´.,:;•·–—\s-]+(?=[\p{L}\d])/u, "").replace(/["“‘`´,:;•·–—\s-]+$/u, "");
  if (!/[“"]/.test(x)) x = x.replace(/”+$/, "");
  // («( The dalliance of Śiva)», «111 The Ontology of Māyā»)
  x = x.replace(/^\(\s*([^()]*?)\s*\)?$/, "$1").replace(/\(\s+/g, "(").replace(/\s+\)/g, ")").replace(/^(?!108|1008)\d{1,3} (?=\p{Lu}\p{Ll})/u, "");
  if (!/\).*$/.test(x.slice(x.lastIndexOf("(") + 1))) x = x.replace("(", "");
  if (x.length < 3 || x.length > 130 || CONTENTS.test(x) || CREDIT.test(x) || NOISE.test(x)) return null;
  // (the running title of a page, with its number: «Preface ix», «Appreciations xix»)
  const bare = BARE.test(x) || BARE_DIVISION.test(x);
  if (!bare && /\.{3,}|…|(?:\s\.){2,}|\. ?\.|\d\s+chapter\b|\s(?:\d{1,4}|[xvi]{2,6})$/iu.test(x)) return null;
  if (/\bsaid\s*[:—-]|:—/.test(x)) return null;
  // a whole sentence: long, and nearly all its words in small letters
  const long = x.split(" ").filter((w) => w.length > 3);
  if (x.length > 72 && /\b(?:the|of|and|is|to|in)\b/.test(x) && long.filter((w) => /^\P{L}*\p{Lu}/u.test(w)).length < long.length * 0.4) return null;
  const letters = x.replace(/[^\p{L}\p{M}]/gu, "");
  if (letters.length < 3 || (!bare && letters.length < x.replace(/\s/g, "").length * 0.72)) return null;
  // a verse begins in small letters, and so does the rest of a sentence
  if (/^[^\p{L}]*\p{Ll}/u.test(x)) return null;
  if (/^\d+[a-z]?(?:[-–]\d+[a-z]?)?\.\s/.test(x) && x.length > 70) return null;
  // «Question: Do you believe…», «Ms. Nixon: Can one…»: somebody speaks
  if (/^[\p{L}. ’'-]{2,30}:\s.*[?.!]?$/u.test(x) && !LABELLED.test(x) && x.length > 60) return null;
  if (/[.;,]$/.test(x) && x.length > 60) return null;
  if (/\p{L}{3,}[.;]\s+\p{L}/u.test(x) && x.length > 70) return null;
  const all = x.split(" ");
  // loose letters: «S RI R ADH A», «ot q a»
  if (all.length > 2 && all.filter((w) => /^\p{L}$/u.test(w) && !/^[aioyeuAIOYEU]$/.test(w)).length > all.length * 0.3) return null;
  return tidyTitle(calm(x)) || null;
}

const PHRASE = 9;

/** The titles of the EPUB, each one where it is in the text that the app has. `book`: the title of the book. */
export async function fromEpub(list: EpubChapter[], parts: Part[], book = ""): Promise<Chapter[]> {
  if (!list.length) return [];
  // the words of all the text, without the marks that the EPUB does not have (each letter stays in its place)
  const text: { w: string; k: number; i: number }[] = [];
  for (const [k, p] of parts.entries()) {
    const s = p.text.replace(/^:::.*$|<[^>\n]*>/gm, (x) => " ".repeat(x.length));
    for (const x of words(s)) text.push({ w: x.w, k, i: x.i });
    await breathe();
  }
  const asked = list.map((c) => ({ raw: c.title, own: words(c.title).map((x) => x.w), first: words(c.text).map((x) => x.w) }));
  const wanted = new Set(asked.flatMap((a) => [...a.first.slice(0, 3), ...a.first.slice(a.own.length, a.own.length + 3)]));
  const where = new Map<string, number[]>();
  text.forEach((x, n) => wanted.has(x.w) && (where.get(x.w)?.push(n) ?? where.set(x.w, [n])));
  /** where these words are read, one after another, from a place on */
  const seek = (phrase: string[], from: number): number => {
    if (phrase.length < 3) return -1;
    const need = Math.ceil(phrase.length * 0.85);
    for (const n of where.get(phrase[0]) ?? []) {
      if (n < from) continue;
      let same = 0;
      for (let j = 0; j < phrase.length; j++) if (text[n + j]?.w === phrase[j]) same++;
      if (same >= need) return n;
    }
    return -1;
  };
  interface Item {
    raw: string;
    title: string | null;
    n: number;
    /** the word after the title */
    to: number;
  }
  const items: Item[] = [];
  let cursor = 0;
  for (const a of asked) {
    await breathe();
    // with its title, or (the title is only in the contents) from the words after it
    const titled = a.own.length > 0 && a.own.every((w, i) => a.first[i] === w);
    let n = seek(a.first.slice(0, PHRASE), cursor);
    let to = n + (titled ? a.own.length : 0);
    if (n < 0) (n = seek(a.first.slice(1, PHRASE + 1), cursor)), (to = n + Math.max(0, a.own.length - 1));
    if (n < 0 && titled) (n = seek(a.first.slice(a.own.length, a.own.length + PHRASE), cursor)), (to = n);
    if (n < 0) continue;
    cursor = Math.max(n + 1, to);
    items.push({ raw: a.raw, title: goodTitle(a.raw), n, to });
  }
  if (items.length < 3) return [];

  // the lines of one title, one under the other: «Chapter one» + «The Plane of Dedication», «How to Discharge» + «Devotional Service»
  const whole: Item[] = [];
  for (const it of items) {
    const last = whole[whole.length - 1];
    if (last?.title && it.n - last.to <= 0) {
      const label = BARE.test(last.title) || BARE_DIVISION.test(last.title);
      if (label && it.title && !LABELLED.test(it.title)) {
        last.title = `${last.title.replace(/[\s.:–—-]+$/u, "")} — ${it.title}`;
        last.to = it.to;
        continue;
      }
      const open = /(?:\b(?:of|the|and|to|in|for|by|with|from|a|an|de|del|la|el|los|las|y|en|a)|[&,:–—-])$/i.test(last.raw.trim());
      if ((open || (/^\p{Ll}/u.test(it.raw) && !NOISE.test(it.raw) && !/[āīūṛṣṭḍṇ]/iu.test(it.raw))) && last.title.length + it.raw.length < 110) {
        last.title = tidyTitle(`${last.title} ${it.raw}`);
        last.to = it.to;
        continue;
      }
    }
    whole.push({ ...it });
  }

  // the cover, the names and the printed contents come before the first chapter
  const early = text.length * 0.2;
  let from = whole.reduce((k, x, i) => (x.n < early && CONTENTS.test(x.raw.trim()) ? i + 1 : k), 0);
  if (!from) from = Math.max(0, whole.findIndex((x) => x.n < early && x.title && (OUTER.test(x.title) || LABELLED.test(x.title))));
  // (a title that comes again and again is the one at the top of the pages)
  const times = new Map<string, number>();
  for (const x of whole) if (x.title) times.set(fold(x.title), (times.get(fold(x.title)) ?? 0) + 1);
  const named = fold(book);
  let last = "";
  const kept = whole.slice(from).filter((x) => {
    if (!x.title) return false;
    const f = fold(x.title);
    if (f === last || (!LABELLED.test(x.title) && ((times.get(f) ?? 0) > 2 || (f.length > 5 && named.startsWith(f))))) return false;
    last = f;
    return true;
  });

  // «Chapter two» and nothing more: its name may be the next line of the text
  const name = (x: Item): string => {
    if (!BARE.test(x.title!)) return x.title!;
    const w = text[x.to];
    const line = w && w.k === text[x.n].k ? (/^[^\n]*/.exec(parts[w.k].text.slice(w.i))?.[0] ?? "") : "";
    const good = line.length <= 80 && !/[.,;:]$/.test(line.trim()) ? goodTitle(line.replace(/[*_#]/g, "")) : null;
    return good ? `${x.title!.replace(/[\s.:–—-]+$/u, "")} — ${good}` : x.title!;
  };
  const labels = kept.filter((x) => LABELLED.test(x.title!)).length;
  let out = kept.map((x) => {
    const at = text[x.n];
    const outer = LABELLED.test(x.title!) || DIVISION.test(x.title!) || OUTER.test(x.title!);
    return { title: inFigures(name(x)), ord: parts[at.k].ordinal, at: at.i / Math.max(1, parts[at.k].text.length), level: labels > 2 && !outer ? 1 : 0 };
  });
  // (a few loose titles in a very long book are no contents)
  if (!labels && text.length / Math.max(1, out.length) > 14000) return [];
  if (out.length > 300) out = out.filter((c) => c.level === 0);
  return out.length >= 3 ? out.slice(0, 400) : [];
}

// ---------------------------------------------------------------- the books of songs

const SONG = /^[ \t#*_]*((?:song|canción|kīrtana|bhajana)[ \t]+(\d{1,3}))[ \t*_.:]*$/gimu;
/** «First Principle of Surrender: Dainya Humility - Seven Songs -» */
const GROUP = /^(?:thus ends [^\n]*\s)?([^\n]{4,170}?)\s*[-–—]\s*(\p{L}{3,9}|\d{1,2})\s+(?:songs|canciones)\s*[-–—]?\s*$/iu;

/** The songs of a book that numbers them («Song 1», under the name of their group), with how each one begins. */
export function fromSongs(parts: Part[]): Chapter[] {
  const out: Chapter[] = [];
  let songs = 0;
  for (const [k, p] of parts.entries()) {
    const size = Math.max(1, p.text.length);
    let from = 0;
    const heads = [...p.text.matchAll(/^#{1,3} +([^\n]+)$/gm)].map((m) => ({ i: m.index, title: goodTitle(m[1]) }));
    const list = [...p.text.matchAll(SONG)];
    const put = (upTo: number) => {
      for (const h of heads) if (h.title && h.i >= from && h.i < upTo) out.push({ title: h.title, ord: p.ordinal, at: h.i / size, level: 0 });
    };
    for (const m of list) {
      put(m.index);
      if (Number(m[2]) === 1) {
        // the name of the group: the line before, or the two before (one name cut by the end of the line)
        const lines = [...p.text.slice(from, m.index).matchAll(/[^\n]+/g)].map((x) => ({ i: from + x.index, s: x[0].trim() })).filter((x) => x.s);
        const end = lines[lines.length - 1];
        const g = end && GROUP.exec(end.s);
        if (g) {
          const up = lines[lines.length - 2];
          const cut = !!up && /(?:^|[.\s])\p{Lu}[^.]*:[^.]*$/u.test(up.s) && !/[.!?”"]$/.test(up.s) && up.s.length < 140;
          const name = `${cut ? up.s.replace(/^.*?[.!?](?=\p{Lu})/u, "") + " " : ""}${g[1]}`;
          out.push({ title: tidyTitle(name.replace(/:\s*['’‘]?(?=\p{L})/u, ": ")), ord: p.ordinal, at: (cut ? up.i : end.i) / size, level: 0 });
        }
      }
      // how it begins: its first line of verse
      // (it may be on the next page; «hari he!», «(prabhu he!)» are only how it calls)
      const after = (p.text + "\n\n" + (parts[k + 1]?.text ?? "").slice(0, 400)).slice(m.index + m[0].length).slice(0, 400);
      const lines = after.replace(/^:::.*$/gm, "").split("\n").map((s) => s.replace(/^\s*\(\d+[^)]*\)/, "").replace(/^\s*\([^)]*\)/, "").trim());
      const line = lines.find((s) => (s.match(/\p{L}{2,}/gu) ?? []).length > 2) ?? "";
      const begins = line.replace(/^(?:hari|prabhu)\s+he\s*!\s*/i, "").split(/\s+/).slice(0, 6).join(" ").replace(/[,;:.!?…\s-]+$/u, "");
      out.push({ title: begins ? `${m[1]} — ${begins.replace(/^\p{Ll}/u, (c) => c.toUpperCase())}` : m[1], ord: p.ordinal, at: m.index / size, level: 1 });
      songs++;
      from = m.index + m[0].length;
    }
    put(p.text.length);
  }
  return songs >= 4 ? out : [];
}

// ---------------------------------------------------------------- the books kept in one piece

/** as many letters as thirty pages, more or less: with fewer, a book needs no contents */
export const LONG_BOOK = 60000;
/** A book whose parts are only pieces of one long text («Krsna Book», «Krsna Book (2)»…): it says nothing of its chapters. */
export const inOnePiece = (toc: Pick<TocEntry, "heading" | "ordinal">[]) => toc.length > 0 && ownContents(toc).length < 2;

// («Chapter Thirteen Five Potent Forms…» is the thirteenth, and not the eighteenth)
const ONES = "one|two|three|four|five|six|seven|eight|nine|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|primero|segundo|tercero";
const WORDY = new RegExp(`^(?:(?:(?:one|two|three) )?hundred(?: and)?[ -]?)?(?:(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[ -]?(?:${ONES}))?|ten(?:th)?|eleven|twelve|(?:thir|four|fif|six|seven|eigh|nine)teen|diez|once|doce|${ONES})(?!\\p{L})`, "iu");
/** the name of a chapter, if a line is one (a whole paragraph is not) */
const nameIn = (line: string) => {
  // («Evening PastimesEvening Pastimes (6:00 p.m. - 8:24 p.m.)»: written twice, and with its hours)
  const s = line.replace(/[*_#>]+/g, " ").trim().replace(/\s*\([^()]*\d[^()]*\)$/, "").replace(/^(.{6,}?)\s*\1$/, "$1");
  return s.length <= 110 && !/[.,;:]$/.test(s) ? goodTitle(s) : null;
};

/** The chapters of a long text by the lines that name them: «Chapter Seventy-one», and under it «Krsna Liberates King Nrga». The
 *  contents printed at the beginning are not the chapters, but they know their names (30-12-2026). */
export function fromLabels(parts: Part[], book = ""): Chapter[] {
  interface Label {
    n: number;
    unit: string;
    name: string | null;
    k: number;
    i: number;
    /** from the beginning of the book */
    far: number;
  }
  const all: Label[] = [];
  let before = 0;
  for (const [k, p] of parts.entries()) {
    for (const m of p.text.matchAll(/^[ \t>*_#]*(chapter|cap[ií]tulo)[ \t]+([^\n]+)$/gimu)) {
      // (its number, in figures or in words, and the rest of the line)
      const said = /^(?:\d{1,3}|[ivxlc]{1,9})(?![\p{L}\d])/iu.exec(m[2])?.[0] ?? WORDY.exec(m[2])?.[0];
      const n = said ? countOf(said) : 0;
      if (!n) continue;
      const rest = m[2].slice(said!.length).replace(/^[*_]*[ \t]*[:.–—-]*[ \t]*/, "").replace(/[*_ \t]+$/, "");
      const name = rest ? nameIn(rest) : nameIn(/^\s*([^\n]+)/.exec(p.text.slice(m.index + m[0].length))?.[1] ?? "");
      // («Chapter Nine of the Gītā says that…»: a sentence, if it is not marked as a title)
      if (rest && !name && !/^[ \t>]*[*#]/.test(m[0])) continue;
      all.push({ n, unit: m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(), name, k, i: m.index, far: before + m.index });
    }
    before += p.text.length;
  }
  // the printed contents: three or more, one right after another
  const runs: Label[][] = [];
  for (const x of all) {
    const run = runs[runs.length - 1];
    const last = run?.[run.length - 1];
    if (last && x.n > last.n && x.far - last.far < 600) run.push(x);
    else runs.push([x]);
  }
  const names = new Map(runs.filter((r) => r.length > 2).flatMap((r) => r.map((x) => [x.n, x.name] as const)));
  // (the Caitanya-caritāmṛta, by the names that the app knows)
  const lila = /^c[ah]*aitanya c[ah]*arit\w* .*?(adi|madhya|antya)\b/.exec(fold(book).replace(/^(?:sri|shri) /, ""))?.[1];
  const known = (n: number) => (lila ? titleOf("CC", { adi: "Ādi", madhya: "Madhya", antya: "Antya" }[lila]!, n) : "");
  const out: Chapter[] = [];
  let last = 0;
  for (const x of runs.filter((r) => r.length < 3).flat()) {
    // (a second volume begins again)
    if (!(x.n > last && x.n <= last + 4) && !(x.n === 1 && last > 2)) continue;
    last = x.n;
    const name = x.name ?? names.get(x.n) ?? known(x.n);
    out.push({ title: `${x.unit} ${x.n}${name ? ` — ${name}` : ""}`, ord: parts[x.k].ordinal, at: x.i / Math.max(1, parts[x.k].text.length), level: 0 });
  }
  return out.length > 2 ? out : [];
}

// ---------------------------------------------------------------- the titles marked in the text

const MOST = 150;
/** When there is nothing else: the lines marked as titles in the text of the app («## Section 36», «## Text 14»). */
export function fromHeads(parts: Part[], book = ""): Chapter[] {
  const all: Chapter[] = [];
  for (const p of parts)
    // («## The 1st Verse» and, right under it, «### (The objects of devotion)»: one title, in two lines)
    for (const m of p.text.matchAll(/^#{1,4} +([^\n]+)(?:\n#{2,4} +(\([^\n]+))?$/gm)) {
      const text = /^(?:texts?|verse|śloka|mantra)\s+\d+(?:\s*[-–]\s*\d+)?[\s.:]*$/i.exec(m[1].trim()) ? calm(m[1].trim().replace(/[\s.:]+$/, "")) : null;
      const title = text ?? ((m[2] && goodTitle(`${m[1].trim().replace(/[.:]$/, "")} ${m[2]}`)) || goodTitle(m[1]));
      if (title) all.push({ title: inFigures(title), ord: p.ordinal, at: m.index / Math.max(1, p.text.length), level: 0 });
    }
  const times = new Map<string, number>();
  for (const c of all) times.set(fold(c.title), (times.get(fold(c.title)) ?? 0) + 1);
  const named = fold(book);
  // (what is repeated again and again is the top of the pages; the texts begin again in each chapter)
  let list = all.filter((c, i) => /\d$/.test(c.title) || ((times.get(fold(c.title)) ?? 0) < 3 && !(i < 3 && named.startsWith(fold(c.title)))));
  // a book that numbers its texts: the rest are the lines of its cover, or verses in bold
  const numbered = list.filter((c) => /^\p{L}+ \d+(?:\s*[-–]\s*\d+)?(?: —|$)/u.test(c.title));
  if (numbered.length > Math.max(4, list.length * 0.4)) list = list.filter((c) => numbered.includes(c) || OUTER.test(c.title));
  // (in a short book two are enough: a line in bold here and there is a title by chance)
  if (list.length < (parts.length > 10 ? 4 : 2)) return [];
  // a thousand texts: one in so many
  const step = Math.ceil(list.length / MOST);
  return list.filter((_, i) => i % step === 0);
}

// ---------------------------------------------------------------- the chapters put by hand

/** The chapters that Whisper puts with the pencil: a line that begins with one «# ». They are said as they are written, always,
 *  each in its place among the ones that were found (30-12-2026: 63 books have none, and «maybe I make them little by little»). */
export function withHand(found: Chapter[], parts: Part[]): Chapter[] {
  const hand = parts.flatMap((p) =>
    [...p.text.matchAll(/^# +([^\n]*[\p{L}\d][^\n]*)$/gmu)].map((m) => ({ title: m[1].replace(/[*_]+/g, "").trim(), ord: p.ordinal, at: m.index / Math.max(1, p.text.length), level: 0 })),
  );
  if (!hand.length) return found;
  const size = new Map(parts.map((p) => [p.ordinal, p.text.length]));
  // (one that was found right there is the same)
  const others = found.filter((c) => !hand.some((h) => h.ord === c.ord && Math.abs(h.at - c.at) * size.get(c.ord)! < 60 + h.title.length));
  return [...others, ...hand].sort((a, b) => a.ord - b.ord || a.at - b.at);
}

// ---------------------------------------------------------------- the books that have their own chapters

/** The contents of a book whose parts are its chapters: «Humility › Bhuliyā Tomāre» goes under «Humility», and the parts
 *  that are only a line of the cover or of the credits are not said (they are read in their place just the same). */
export function ownContents(toc: Pick<TocEntry, "heading" | "ordinal">[]): Chapter[] {
  const list = toc
    .filter((e, i) => !i || !goesOn(e.heading, toc[i - 1].heading))
    .map((e) => ({ ord: e.ordinal, path: (e.heading ?? "").replace(/\s*\(\d{1,3}\)$/, "").split(/\s*›\s*/).map((s) => s.trim()) }))
    .filter((e) => /[\p{L}\d]/u.test(e.path.join("")));
  const good = list.filter((e) => goodTitle(e.path[e.path.length - 1]) !== null);
  const kept = good.length >= 3 && good.length >= list.length * 0.7 ? good : list;
  const out: Chapter[] = [];
  let before: string[] = [];
  for (const { ord, path } of kept) {
    let same = 0;
    while (same < path.length - 1 && path[same] === before[same]) same++;
    path.slice(same).forEach((s, i) => s && out.push({ title: calm(s), ord, at: 0, level: same + i }));
    before = path;
  }
  return out;
}

// ---------------------------------------------------------------- which ones are shown

/** the chapters that say what they are about: «Chapter 3», and nothing more, says little */
const told = (l: Chapter[]) => l.filter((c) => c.level === 0 && !BARE.test(c.title)).length;

/** The best contents of a book, of all that can be known: the list inside its PDF (`listed`: how many of `own` come from
 *  it), its songs, the titles of its EPUB, and what is found in its text. */
export function best(listed: boolean, own: Chapter[], songs: Chapter[], epub: Chapter[], heads: Chapter[] = []): Chapter[] {
  if (listed) return own;
  if (songs.length) return songs;
  if (!own.length || !epub.length) return own.length ? own : epub.length ? epub : heads;
  const chapters = epub.filter((c) => c.level === 0).length;
  // (the EPUB has all the chapters, more or less, or says their names)
  return chapters >= own.length * 0.8 && told(epub) >= told(own) * 0.8 ? epub : own;
}
