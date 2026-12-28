// Everything there is, as one list with what is known of each thing (28-12-2026, Whisper: «Advanced search… with filters:
// audio, video, documents… after all ours is a database»): what kind of thing it is, who speaks or wrote it, when, where,
// in which language and on which book. What each thing says is read from its name, its folder or the head of its text;
// what they do not say stays empty. Nothing here touches the window (catalog.test.ts).
import { foldName } from "./fold";
import { langOf } from "./langOf";

export const KINDS = ["audio", "video", "document", "book", "person", "place"] as const;
export type Kind = (typeof KINDS)[number];

/** what it is, whatever it comes in */
export const TYPES = ["lecture", "conversation", "walk", "darshan", "parikrama", "song", "film", "life", "other"] as const;
export type Type = (typeof TYPES)[number];

/** what a click opens */
export type Open =
  | { rec: "audio" | "video"; rel: string; playable: boolean }
  /** by: as its singer is called in the songs */
  | { song: string; by: string }
  | { lib: number; rel: string }
  | { doc: number }
  | { person: number }
  | { place: number };

export interface Item {
  key: string;
  kind: Kind;
  title: string;
  /** 1973-04-18, 1973-04 or 1973 («» not said) */
  date: string;
  /** the years it is of: one, or several («1971–1975») */
  years: string[];
  place: string;
  /** who speaks, sings or wrote it */
  who: string;
  lang: string;
  type: Type | "";
  /** the books it is on, by their letters («SB») */
  books: string[];
  /** the verse, as it is shown: «SB 1.8.28» */
  verse: string;
  /** it can be read, or it has its written text or its subtitles */
  text: boolean;
  /** a recording that has its text in the app: that text */
  doc?: { id: number; ordinal?: number };
  /** it has a picture: the path of the cover, in a library; of a record or a tīrtha, only that there is one */
  photo?: string;
  /** what it is found by, folded, with a space before each word: its own name */
  hay: string;
  /** and the same with who it is of and where it was */
  all: string;
  open: Open;
}

/** what the filters go by, in the order they are shown */
export const FACETS = ["who", "type", "year", "place", "book", "lang", "text"] as const;
export type Facet = (typeof FACETS)[number];
export type Picks = Record<Facet, string[]>;
export const NO_PICKS: Picks = { who: [], type: [], year: [], place: [], book: [], lang: [], text: [] };
export const hasPicks = (p: Picks) => FACETS.some((f) => p[f].length > 0);
/** a filter pressed: chosen, or not any more */
export const toggled = (p: Picks, f: Facet, v: string): Picks => ({ ...p, [f]: p[f].includes(v) ? p[f].filter((x) => x !== v) : [...p[f], v] });

/** «none»: it is not said */
const valuesOf = (x: Item, f: Facet): string[] => {
  if (f === "year") return x.years;
  if (f === "book") return x.books;
  // (only a recording can be without its text)
  if (f === "text") return x.kind === "audio" || x.kind === "video" ? [x.text ? "yes" : "no"] : [];
  const v = x[f];
  return v ? [v] : [];
};

// ------------------------------------------------------------------ what a name says

/** without its marks and in small letters: «Māyāpur» → «mayapur» */
export const bare = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** a name to be looked in: its words folded, with the numbers of a verse as they are typed («SB 10_33_3» → «sb 10 33 3») */
export const hayOf = (...parts: (string | undefined)[]) => ` ${foldName(parts.filter(Boolean).join(" ").replace(/[_[\]«»"“”·|/]+/g, " ").replace(/([a-z])(\d)/gi, "$1 $2"))}`;

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?";
const p2 = (n: number | string) => String(n).padStart(2, "0");
const YEAR = "((?:19|20)\\d\\d)";

/** The day, the month or the year a title says, and all its years: «Los Angeles, April 18, 1973», «Oct 1972 - Mar 1973», «1971–1975». */
export function dateIn(title: string): { date: string; years: string[] } {
  const s = bare(title);
  let date = "";
  let m = s.match(new RegExp(`(?<!\\d)${YEAR}-(\\d\\d)(?:-(\\d\\d))?(?!\\d)`));
  if (m && +m[2] >= 1 && +m[2] <= 12) date = [m[1], m[2], m[3]].filter(Boolean).join("-");
  else if ((m = s.match(new RegExp(`(?<![a-z])${MONTH} (\\d{1,2})(?:st|nd|rd|th)?,? ${YEAR}(?!\\d)`)))) date = `${m[3]}-${p2(MONTHS.indexOf(m[1]) + 1)}-${p2(m[2])}`;
  else if ((m = s.match(new RegExp(`(?<!\\d)(\\d{1,2})(?:st|nd|rd|th)? ${MONTH},? ${YEAR}(?!\\d)`)))) date = `${m[3]}-${p2(MONTHS.indexOf(m[2]) + 1)}-${p2(m[1])}`;
  else if ((m = s.match(new RegExp(`(?<![a-z])${MONTH},? ${YEAR}(?!\\d)`)))) date = `${m[2]}-${p2(MONTHS.indexOf(m[1]) + 1)}`;
  const said = [...s.matchAll(new RegExp(`(?<!\\d)${YEAR}(?!\\d)`, "g"))].map((x) => +x[1]).filter((y) => y >= 1880 && y <= 2030);
  if (!said.length) return { date: "", years: [] };
  const first = Math.min(...said), last = Math.max(...said);
  // («1971–1975» is all of them; two years far from each other are two dates)
  const range = last > first && new RegExp(`${first}\\s*(?:-|–|—|to)\\s*(?:${MONTH.replace("(", "(?:")} )?${last}`).test(s);
  // («DVD 2: 1919 to 2000» are minutes and seconds)
  if (range && last - first > 12) return { date: "", years: [] };
  const span = range;
  const years = span ? Array.from({ length: last - first + 1 }, (_, i) => String(first + i)) : [...new Set(said)].sort().map(String);
  return { date: date || years[0], years };
}

/** «Kṛṣṇa&#x27;s Appearance» → «Kṛṣṇa's Appearance» (the names of some files came from a web page) */
export const unescaped = (s: string) => s.replace(/&#(?:x([\da-f]{1,5})|(\d{1,6}));/gi, (_, h, d) => String.fromCodePoint(h ? parseInt(h, 16) : +d)).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");

/** the books whose lectures and commentaries there are, by their letters, and how they are written in a name (without marks) */
const BOOKS: [string, RegExp][] = [
  ["SB", /(?:^|[^a-z])(?:sb|s\.b\.|srimad[\s-]*bh?agavata[m]?|bhagavatam)(?![a-z])/],
  ["BG", /(?:^|[^a-z])(?:bg|b\.g\.|bhagavad[\s-]*g[ie]e?ta)(?![a-z])/],
  ["CC", /(?:^|[^a-z])(?:cc|c\.c\.|c(?:h)?aitanya[\s-]*c(?:h)?aritamr[iu]?ta)(?![a-z])/],
  ["CB", /(?:^|[^a-z])(?:c(?:h)?aitanya[\s-]*bhagavata)(?![a-z])/],
  ["BRS", /(?:^|[^a-z])(?:brs|nod|nectar of devotion|bhakti[\s-]*rasamr[iu]?ta[\s-]*sindhu(?:[\s-]*bindu)?)(?![a-z])/],
  ["NOI", /(?:^|[^a-z])(?:noi|nectar of instruction|(?:sri )?upade[s]h?amr[iu]?ta)(?![a-z])/],
  ["ISO", /(?:^|[^a-z])(?:(?:sri )?is[h]?opanis[h]?ad)(?![a-z])/],
  ["BSAM", /(?:^|[^a-z])brahma[\s-]*samhita(?![a-z])/],
  ["JD", /(?:^|[^a-z])jaiva[\s-]*dharma(?![a-z])/],
  ["SIKSA", /(?:^|[^a-z])(?:s[h]?iks[h]?as[h]?taka[m]?)(?![a-z])/],
  ["MSIKSA", /(?:^|[^a-z])mana[h]?[\s-]*s[h]?iks[h]?a(?![a-z])/],
  ["VG", /(?:^|[^a-z])venu[\s-]*g[ie]e?ta(?![a-z])/],
  ["GOPIG", /(?:^|[^a-z])gopi[\s-]*g[ie]e?ta(?![a-z])/],
];
export const BOOK_ORDER = BOOKS.map(([k]) => k);
/** the most that the first number of a verse can be: over it, it is a date («CC 06-08-94») */
const MOST: Record<string, number> = { SB: 12, BG: 18 };

/** The books a name speaks of, and its verse: «Srimad Bhagavatam 1.8.28, Los Angeles» → SB, «SB 1.8.28». */
export function booksIn(name: string): { books: string[]; verse: string } {
  const s = bare(name).replace(/_/g, " ");
  const books: string[] = [];
  let verse = "";
  for (const [k, re] of BOOKS) {
    const m = s.match(re);
    if (!m) continue;
    books.push(k);
    if (verse || !(k in MOST || k === "CC")) continue;
    const rest = s.slice(m.index! + m[0].length);
    const n = rest.match(k === "CC" ? /^[\s.:,-]*(?:(adi|madhya|antya)(?:[\s-]*lila)?[\s.:,-]*)(\d{1,2})[.\s:-](\d{1,3})(?!\d)/ : /^[\s:,-]*(?:lectures?\s+)?(\d{1,2})[.\s:-](\d{1,3})(?:[.\s:-](\d{1,3}))?(?!\d)/);
    if (!n) continue;
    if (k === "CC") verse = `CC ${n[1][0].toUpperCase()}${n[1].slice(1)} ${+n[2]}.${+n[3]}`;
    else if (+n[1] >= 1 && +n[1] <= MOST[k]) verse = `${k} ${[n[1], n[2], k === "SB" ? n[3] : undefined].filter((x) => x !== undefined).map(Number).join(".")}`;
  }
  return { books, verse };
}

const SPANISH = /espa[nñ]ol|spanish|castellano|(?:^|\s)esp$/i;
const SAYS: [string, RegExp][] = [
  ["es", SPANISH],
  ["hi", /\bhindi\b/i],
  ["bn", /\b(?:bengali|bangla)\b/i],
  ["en", /\benglish\b/i],
];
/** The language of a text: what its title says, or a piece of it by its commonest words («sa»: neither English nor Spanish). */
export function langOfText(title: string, sample: string): string {
  for (const [l, re] of SAYS) if (re.test(title)) return l;
  if (langOf(title) === "es") return "es";
  if (/[ऀ-ॿ]/.test(sample)) return "hi";
  if (/[ঀ-৿]/.test(sample)) return "bn";
  return sample.trim().length < 40 ? "" : langOf(sample);
}

/** Where a written lecture was given, if its head says it next to its date: «*Birmingham, England: June 27, 2001*». `placeIn`:
 *  the place a piece of a name speaks of. A place that is only spoken of in the text is not where it was given. */
export function placeInHead(head: string, placeIn: (s: string) => string): string {
  const when = /(?:19|20)\d\d(?!\d)|\d{1,2}[-./]\d{1,2}[-./]\d{2}(?!\d)/;
  for (const line of head.replace(/https?:\/\/\S+/g, " ").split(/\n|\*\*|>/)) {
    if (!when.test(line) || line.length > 160) continue;
    const p = placeIn(line.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_*[\]()]/g, " "));
    if (p) return p;
  }
  return "";
}

/** «1973-04-18 Śrīmad-Bhāgavatam 1.8.26 (Los Angeles).md» → its name and its place */
export function bracketPlace(title: string): { title: string; place: string } {
  // (a name that is too long was cut: «… Appearance Day Lecture (Ba Los Ang»)
  const cut = title.match(/^(.{40,}?)\s*\((?:[A-Z][a-z\d] )?\p{Lu}[^()]*$/u);
  if (cut) return { title: cut[1], place: "" };
  const m = title.match(/^(.+?)\s*\(([^()]{2,60})\)\s*$/);
  // («(part 2)», «(33 min)»; a place is a name)
  if (!m || !/^\p{Lu}/u.test(m[2]) || /\b(?:part|hindi|bengali|english|min|vol|unknown|conference)\b/i.test(m[2])) return { title, place: "" };
  // («Dt Seattle», «L2 Surat»: two letters of the archive it comes from, that say what it is)
  return { title: m[1], place: m[2].trim().replace(/^(?!(?:St|La|El|Le|Ft|Mt|Al) )[A-Z][a-z\d] (?=\p{Lu})/u, "").replace(/^Gorakphur$/, "Gorakhpur") };
}

/** what comes with a name to honour it, and is not always written */
const HONOUR = /\b(?:srila|sri|sripada?|srimad|gosvami|goswami|maharaja?|svami|swami|deva|dev|prabhu)\b/g;
const whoKey = (s: string) => bare(s).replace(/[^a-z]+/g, " ").replace(HONOUR, " ").replace(/\bballabha\b/g, "vallabha").replace(/\s+/g, " ").trim();
/** Who someone is among the records, by how he is called somewhere else: «Śrīla Gour Govinda Svāmī» → «Śrīla Gour Govinda Svāmī
 *  Mahārāja». With only one word left («Dāmodara», «Sudarśana Prabhu») it may be anyone: only if it is written the same. */
export function whoAmong(names: string[]): (who: string) => string {
  const by = new Map<string, string[]>();
  for (const n of names) {
    const k = whoKey(n), l = by.get(k);
    if (l) l.push(n);
    else by.set(k, [n]);
  }
  return (who) => {
    const k = whoKey(who), l = by.get(k) ?? [];
    return l.find((n) => bare(n) === bare(who)) ?? (l.length === 1 && k.includes(" ") ? l[0] : who);
  };
}

/** What a recording or a lecture is, by its folder and its name. */
export function typeOf(name: string, dir = ""): Type | "" {
  const s = ` ${bare(`${dir} / ${name}`).replace(/[_.]/g, " ")} `;
  if (/morning walk|[^a-z]walks?[^a-z]/.test(s)) return "walk";
  if (/interview|conversation|room talk|press conference|discussion/.test(s)) return "conversation";
  if (/dars[h]?an[^a]/.test(s) && !/prabhupada darshan/.test(s)) return "darshan";
  if (/parikram|yatra/.test(s) && !/ratha/.test(s)) return "parikrama";
  if (/kirtan|bhajan|[^a-z]arati|aratrika|[^a-z]songs?[^a-z]|singing|mangalacaran/.test(s)) return "song";
  return "";
}

// ------------------------------------------------------------------ the words typed

/** a way of looking in the names what the search looks for in the texts: words, "phrases", -without, one OR another */
export function nameMatcher(typed: string): ((hay: string) => boolean) | null {
  const parts = typed.replace(/[“”„«»″]/g, '"').match(/-?"[^"]*"?|\S+/g) ?? [];
  const groups: string[][] = [];
  const not: string[] = [];
  let or = false;
  for (const raw of parts) {
    if ((raw === "OR" || raw === "|") && groups.length) {
      or = true;
      continue;
    }
    const neg = raw.length > 1 && raw.startsWith("-");
    const w = hayOf((neg ? raw.slice(1) : raw).replace(/["*]/g, " ")).trim();
    if (!w) continue;
    if (neg) not.push(w);
    else if (or) groups[groups.length - 1].push(w);
    else groups.push([w]);
    or = false;
  }
  if (!groups.length) return null;
  // the beginning of a word («krsn»); inside one only when it is long, for the names written together («MathuraClass»); and a
  // number is that number («1.8.2» is not «1.8.28»)
  const has = (hay: string, w: string) => (/\d$/.test(w) ? `${hay} `.includes(` ${w} `) : hay.includes(` ${w}`) || (w.length >= 5 && hay.includes(w)));
  return (hay) => groups.every((g) => g.some((w) => has(hay, w))) && !not.some((w) => hay.includes(` ${w}`));
}

/** where the words are in the text of a thing */
export interface InText {
  at: number;
  times: number;
  score: number;
}

export interface Match {
  item: Item;
  /** its name says it */
  named: boolean;
  inText?: InText;
}
/** The things whose name or text has what was typed; all of them, with nothing typed. */
export function matching(items: Item[], typed: string, texts: Map<string, InText> | null): Match[] {
  const named = nameMatcher(typed);
  if (!named && !typed.trim()) return items.map((item) => ({ item, named: false }));
  const out: Match[] = [];
  for (const item of items) {
    const is = !!named && named(item.hay);
    const inText = texts?.get(item.key);
    if (is || inText || named?.(item.all)) out.push({ item, named: is, inText });
  }
  return out;
}

export interface Counted {
  /** those that pass all the filters */
  list: Match[];
  /** how many of each kind there would be */
  kinds: Map<Kind, number>;
  /** of each filter, how many of each value, with the others as they are */
  facets: Record<Facet, Map<string, number>>;
}
/** What the filters leave, and how many each one would give: the counts of a filter do not take away its own values, so that
 *  another year can be chosen besides 1973. */
export function count(found: Match[], kind: Kind | null, picks: Picks): Counted {
  const chosen = FACETS.filter((f) => picks[f].length).map((f) => [f, new Set(picks[f])] as const);
  const facets = Object.fromEntries(FACETS.map((f) => [f, new Map<string, number>()])) as Counted["facets"];
  const kinds = new Map<Kind, number>();
  const list: Match[] = [];
  const add = <K>(m: Map<K, number>, k: K) => m.set(k, (m.get(k) ?? 0) + 1);
  for (const x of found) {
    const failed = chosen.filter(([f, set]) => !valuesOf(x.item, f).some((v) => set.has(v))).map(([f]) => f);
    const other = kind !== null && x.item.kind !== kind;
    if (failed.length + (other ? 1 : 0) > 1) continue;
    if (!failed.length) add(kinds, x.item.kind);
    if (other) continue;
    if (!failed.length) list.push(x);
    for (const f of failed.length ? failed : FACETS) for (const v of valuesOf(x.item, f)) add(facets[f], v);
  }
  // (what is chosen is always there to be taken away, although nothing is left of it)
  for (const [f, set] of chosen) for (const v of set) if (!facets[f].has(v)) facets[f].set(v, 0);
  return { list, kinds, facets };
}

export const SORTS = ["best", "old", "new", "title"] as const;
export type SortBy = (typeof SORTS)[number];
/** In order: the best first (its name says it; then, the text that has it more), by date or by name. Those without date, last. */
export function inOrder(list: Match[], by: SortBy): Match[] {
  const names = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
  const title = (a: Match, b: Match) => names.compare(a.item.title, b.item.title);
  // («1973» goes after «1973-04-18»: of the year, but not known when)
  const day = (x: Match) => x.item.date + "~~~~~~~~~~".slice(x.item.date.length);
  const RANK: Record<Kind, number> = { person: 0, place: 1, video: 2, audio: 2, document: 2, book: 2 };
  const cmp: Record<SortBy, (a: Match, b: Match) => number> = {
    title,
    old: (a, b) => Number(!a.item.date) - Number(!b.item.date) || (day(a) < day(b) ? -1 : day(a) > day(b) ? 1 : title(a, b)),
    new: (a, b) => Number(!a.item.date) - Number(!b.item.date) || (a.item.date > b.item.date ? -1 : a.item.date < b.item.date ? 1 : title(a, b)),
    best: (a, b) => Number(b.named) - Number(a.named) || Number(!!b.inText) - Number(!!a.inText) || (a.named ? RANK[a.item.kind] - RANK[b.item.kind] : 0) || (a.inText?.score ?? 0) - (b.inText?.score ?? 0) || title(a, b),
  };
  return [...list].sort(cmp[by]);
}

// ------------------------------------------------------------------ the same book twice

const bookKey = (s: string) =>
  bare(s)
    .replace(/\s·\s\d+$/, "")
    .replace(/\.(pdf|epub)$/i, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(the|a|an|of|and)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** The PDFs of a library whose text is already in the app: path → that text. `whose`: a text of its author goes before another
 *  one called the same. `roots`: the folders of the app that have books. */
export function booksInApp(files: { rel: string; name: string; title: string }[], docs: { id: number; dir: string; title: string }[], whose: string, roots = ["Libros"]): Map<string, number> {
  const byKey = new Map<string, { id: number; dir: string }[]>();
  for (const d of docs) {
    if (!roots.some((r) => d.dir.startsWith(r))) continue;
    const k = bookKey(d.title);
    const l = byKey.get(k);
    if (l) l.push(d);
    else byKey.set(k, [d]);
  }
  const who = bookKey(whose).split(" ")[0] ?? "";
  const out = new Map<string, number>();
  for (const f of files) {
    const c = byKey.get(bookKey(f.title)) ?? byKey.get(bookKey(f.name));
    if (c?.length) out.set(f.rel, (c.find((d) => bookKey(d.dir).includes(who)) ?? c[0]).id);
  }
  return out;
}
