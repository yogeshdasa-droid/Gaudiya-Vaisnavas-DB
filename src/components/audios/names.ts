// What the file names of the recordings say (18-11-2026; its own file since 24-12-2026): the date, the place, the title
// and the parts of one lecture. Nothing here touches the window, so it is tested alone (names.test.ts).
import type { LibEntry } from "../../api";
import { foldName } from "../../fold";

/** «Audios» (the recordings, library 0) or «Vídeos» (library -1) */
export type MediaKind = "audio" | "video";
/** what the window can play (the other formats, only with the PC's program) */
const PLAYABLE: Record<MediaKind, RegExp> = { audio: /\.(mp3|wav|m4a|ogg|opus|flac|aac|mp4|webm)$/i, video: /\.(mp4|m4v|webm)$/i };
export const MEDIA: Record<MediaKind, RegExp> = {
  audio: /\.(mp3|wav|m4a|ogg|opus|flac|aac|wma|mp4|webm|wmv|avi|mpg|mpeg)$/i,
  video: /\.(wmv|asf|avi|mp4|m4v|mpg|mpeg|mod|mts|m2ts|3gp|mov|mkv|flv|webm|vob)$/i,
};

// ------------------------------------------------------------------ reading the names

export interface Rec {
  rel: string;
  name: string;
  /** the folder it is in, in «Por escucha»: «Hindi - 1 seguro»; «Ingles» / «Bengali»: by the name; «»: not classified */
  group: string;
  lang: "en" | "hi" | "bn" | "sa" | "mixEn" | "mixInd" | "doubt" | "other" | "none";
  /** 0 by the name, 1 sure, 2 fairly sure, 3 unsure; -1 does not apply */
  sure: number;
  /** the folder it came from («Year 2001», «Syamarani»…) */
  origin: string;
  /** 1996-05-06, 1996-11 or 1996 («» unknown) */
  date: string;
  year: string;
  part: "" | "AM" | "PM";
  place: string;
  title: string;
  /** what the name says, when it says nothing and `title` is the place and the date instead (`withClearTitle`) */
  raw?: string;
  playable: boolean;
  hay: string;
}

export const LANG_ORDER = ["en", "hi", "bn", "sa", "mixEn", "mixInd", "doubt", "other", "none"] as const;

export function groupInfo(g: string): { lang: Rec["lang"]; sure: number } {
  const m = g.match(/^(Ingles|Hindi|Bengali|Sanscrito) - (\d)/);
  const L: Record<string, Rec["lang"]> = { Ingles: "en", Hindi: "hi", Bengali: "bn", Sanscrito: "sa" };
  if (m) return { lang: L[m[1]], sure: +m[2] };
  if (g === "Ingles") return { lang: "en", sure: 0 };
  if (g === "Bengali") return { lang: "bn", sure: 0 };
  if (/^Mezcla - mas ingles/.test(g)) return { lang: "mixEn", sure: -1 };
  if (/^Mezcla/.test(g)) return { lang: "mixInd", sure: -1 };
  if (/^Dudosos/.test(g)) return { lang: "doubt", sure: -1 };
  if (/^Otros/.test(g)) return { lang: "other", sure: -1 };
  return { lang: "none", sure: -1 };
}

/** Places that appear in the names (how they are written → one name). */
const PLACES: [string, string][] = [
  ["Mathurā", "mathura[i]?"],
  ["Govardhana", "govardhana?|govardham|govardan|gov"],
  ["Vṛndāvana", "vrindavana?|vrndavana?|vrindaban|brindavan|gopinath ?bh\\w*|gopbhavan|rupa? ?sanatana?|imlitala|(?:rsgm|vvgm) ?vrndavan\\w*"],
  ["Navadvīpa", "navadvipa?|navadwipa?|navadweep"],
  ["Māyāpura", "mayapura?"],
  ["Śyāmanagar", "syamanagar"],
  ["Vraja-maṇḍala", "vraja ?mandala"],
  ["Varṣāṇā", "varsana|barsana"],
  ["Jagannātha Purī", "puri(?= dham)|puri"],
  ["Delhi", "delhi|southdelhi|motikhan ?delhi"],
  ["Faridabad", "faridabad"],
  ["Jaipur", "jaipura?|jairpura|jaiprua"],
  ["Bombay", "bombay|mumbai"],
  ["Amritsar", "amritsar"],
  ["Jammu", "jammu|janmu"],
  ["Calcutta", "calcutta|kolkata"],
  ["Badger", "badger|bager"],
  ["Houston", "houston|houstan"],
  ["Alachua", "alachua"],
  ["Hawaii", "hawaii\\w*|hilo|maui|kona"],
  ["Los Angeles", "los ?angeles|la(?= )"],
  ["San Francisco", "san ?fran\\w*|sf"],
  ["Miami", "miami"],
  ["Washington", "washington|lake ?washing\\w*"],
  ["Eugene", "eugene"],
  ["Las Vegas", "las ?vegas"],
  ["Placentia", "placentia"],
  ["Oakland", "oakland"],
  ["New York", "new ?york|ny"],
  ["San Diego", "san ?diego"],
  ["Boise", "boise"],
  ["Bakersfield", "bakersfield"],
  ["Gita Nagari", "gita ?nagari|gitanagari"],
  ["Birmingham", "birmingham|englandbi"],
  ["Wales", "wales"],
  ["Radlett", "radlett|raddlet"],
  ["Watford", "watfo[rt]\\w*"],
  ["Leicester", "leicester"],
  ["London", "london"],
  ["Bath", "bath"],
  ["Tunbridge Wells", "tu?rn?bridge"],
  ["Brighton", "brighton"],
  ["Glastonbury", "glastonbury"],
  ["Holland", "holland"],
  ["France", "france"],
  ["Venice", "venice"],
  ["Italy", "italy"],
  ["Frielendorf", "frielendorf"],
  ["Paderborn", "paderborn"],
  ["Berlin", "berlin"],
  ["Olpe", "olpe"],
  ["Germany", "germany"],
  ["Spain", "spain"],
  ["Moscow", "moscow"],
  ["Odessa", "odessa"],
  ["Volgograd", "volgograd"],
  ["Russia", "russia"],
  ["Istanbul", "istanbul"],
  ["Penang", "penang"],
  ["Malaysia", "malaysia|malaisiya|kl"],
  ["Singapore", "singapore"],
  ["Hong Kong", "hong ?kong"],
  ["Taipei", "taipei"],
  ["Cebu", "cebu"],
  ["Bali", "bali"],
  ["Lautoka", "lautoka"],
  ["Fiji", "fiji"],
  ["Murwillumbah", "murwi\\w*"],
  ["Brisbane", "brisbane"],
  ["Perth", "perth"],
  ["Australia", "australia|aust?"],
  ["Auckland", "auckland"],
  ["Vancouver", "vanco?uver"],
  ["Toronto", "toronto"],
  ["Canada", "canada"],
  ["Mexico", "mexico"],
  ["Brasil", "bra[sz]il"],
  ["Costa Rica", "costa ?rica"],
  ["São Paulo", "sao ?paulo"],
];
const PLACE_RES = PLACES.map(([n, re]) => [n, new RegExp(`(?:^| )(?:${re})(?= |$)`)] as const);
// (names written together in capitals: «GOPINATHBHAVAN», «HAWAIIHILO» — the start of a word is enough for these)
const PLACE_PREFIX = PLACES.filter(([, re]) => re.includes("\\w*"));

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const LANG_WORDS = new Set(
  "am pm eng engl english hindi hin hind bangla beng bengali ben hindieng enghindi banglaeng bangeng engchin englishrussian hbe c1 tape".split(" "),
);
const p2 = (n: number) => String(n).padStart(2, "0");

/** «20010524USA_ALACHUA_PM_HARI_DAS_THAKUR.mp3» → 2001-05-24, PM, Alachua, «Hari Das Thakur» */
export function readName(name: string, origin: string): Pick<Rec, "date" | "year" | "part" | "place" | "title"> {
  const base = name.replace(/\.[^.]+$/, "");
  let date = "";
  let m = base.match(/(?:^|\D)((?:19[5-9]|20[0-2])\d)(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])(?!\d)/);
  if (m) date = `${m[1]}-${m[2]}-${m[3]}`;
  else if ((m = base.match(/^((?:19|20)\d\d)(0[1-9]|1[0-2])xx/i))) date = `${m[1]}-${m[2]}`;
  else if ((m = base.match(/(?:^|\D)(\d{1,2}) ?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* ?(\d{2}|\d{4})(?!\d)/i))) {
    const y = m[3].length === 2 ? (+m[3] > 30 ? 1900 : 2000) + +m[3] : +m[3];
    date = `${y}-${p2(MONTHS[m[2].toLowerCase()])}-${p2(+m[1])}`;
  } else if ((m = base.match(/^((?:19[5-9]|20[0-2])\d)/) ?? base.match(/(?:^|[^\dT])((?:19[5-9]|20[0-2])\d)(?!\d)/))) date = m[1];
  else if ((m = origin.match(/Year ((?:19|20)\d\d)(?!\d|-)/))) date = m[1];
  const year = date.slice(0, 4) || (origin.match(/Year (\d{4}-\d+)/)?.[1] ?? "");
  const words = base
    .replace(/([a-z])(\d)/gi, "$1 $2")
    .replace(/(\d)([a-z])/gi, "$1 $2")
    .replace(/[_,.()\-–&#+]+/g, " ")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
  const part = /(?:^| )am(?= |$)/.test(words) ? "AM" : /(?:^| )pm(?= |$)/.test(words) ? "PM" : "";
  // the place said first in the name
  let place = "";
  let at = Infinity;
  for (const [n, re] of PLACE_RES) {
    const i = words.search(re);
    if (i >= 0 && i < at) [place, at] = [n, i];
  }
  if (!place)
    for (const [n, re] of PLACE_PREFIX) {
      const i = words.search(new RegExp(`(?:^| )(?:${re})`));
      if (i >= 0 && i < at) [place, at] = [n, i];
    }
  // the title: the name without its date, the language tags, the morning/evening mark and a place at its start
  let t = base
    .replace(/^\d{4,9}(?:xx)?(?:\s*(?:&|and|-)\s*\d{1,8})?/i, "")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const tw = t.split(" ").filter((w) => !LANG_WORDS.has(w.toLowerCase().replace(/[^a-z0-9]/g, "")));
  if (place && tw.length > 1) {
    const src = PLACES.find(([n]) => n === place)![1];
    const whole = new RegExp(`^(?:usa |uk )?(?:${src})$`);
    for (let k = Math.min(3, tw.length - 1); k >= 1; k--) {
      // (not folded: the search's folding writes «alachua» «alacua», and those places stayed in the title)
      const head = tw.slice(0, k).join(" ").toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
      if (whole.test(head)) {
        tw.splice(0, k);
        break;
      }
    }
    if (/^(usa|uk)$/i.test(tw[0] ?? "") && tw.length > 1) tw.shift();
  }
  t = tw.join(" ").replace(/^[\s\-–,.:;]+|[\s\-–,:;]+$/g, "");
  if (t && !/[a-z]/.test(t)) t = t.toLowerCase().replace(/(^|[\s(“"])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
  return { date, year, part, place, title: t || base };
}

export function toRec(e: LibEntry, kind: MediaKind = "audio"): Rec {
  const parts = e.rel.split("/");
  let group = "";
  let origin = parts.slice(0, -1).join("/");
  if (parts[0] === "Por escucha" && parts.length > 2) [group, origin] = [parts[1], parts.slice(2, -1).join("/")];
  else if ((parts[0] === "Ingles" || parts[0] === "Bengali") && parts.length > 1) [group, origin] = [parts[0], parts.slice(1, -1).join("/")];
  const gi = groupInfo(group);
  const r = readName(e.name, origin);
  return {
    rel: e.rel,
    name: e.name,
    group,
    ...gi,
    origin,
    ...r,
    playable: PLAYABLE[kind].test(e.name),
    hay: ` ${foldName([r.title, r.place, e.name.replace(/[_.]/g, " "), origin, r.date, r.part].join(" "))}`,
  };
}

// ------------------------------------------------------------------ parts of one lecture

/** «P1/P2», «Part 3a/3b», «pt01», «Tape 2», «T11A/T11B», «side_b2», «ISK67A/ISK67B», «Bhisma Stuti-1/-2» (Whisper,
 *  18-11-2026): the name without that mark, in the same folder it came from, is the lecture; `ord` orders its parts.
 *  Only a lecture with two parts or more counts (551 of them, 1.145 recordings, on 18-11-2026). */
const MARK = /(?:^|[\s_\-.(])(?:part|pt|p|tape|t)[\s_\-.]*(\d{1,3})([a-d])?(?=$|[\s_\-.)])/gi;
const SIDE = /(?:^|[\s_\-.])side[\s_\-]*([a-d])(\d)?(?=$|[\s_\-.])/i;
const letterIx = (l?: string) => (l ? "abcd".indexOf(l.toLowerCase()) + 1 : 0);
export function partOf(name: string, origin: string): { key: string; ord: number } | null {
  const base = name.replace(/\.[^.]+$/, "").trim();
  let key: string;
  let ord: number;
  let m: RegExpMatchArray | null;
  let last: RegExpExecArray | null = null;
  let x: RegExpExecArray | null;
  MARK.lastIndex = 0;
  while ((x = MARK.exec(base))) last = x;
  const side = base.match(SIDE);
  if (side) {
    key = base.slice(0, side.index) + "#" + base.slice(side.index! + side[0].length);
    ord = letterIx(side[1]) * 100 + +(side[2] || 0);
  } else if (last) {
    key = base.slice(0, last.index) + "#" + base.slice(last.index + last[0].length);
    ord = +last[1] * 10 + letterIx(last[2]);
  } else if ((m = base.match(/^(.*?\d)([a-d])$/i))) {
    key = m[1] + "#";
    ord = letterIx(m[2]);
  } else if ((m = base.match(/^(.*?\D)[\s_\-]+(\d{1,2})$/))) {
    key = m[1] + "#";
    ord = +m[2] * 10;
  } else return null;
  return { key: `${origin}|${key}`.toLowerCase().replace(/\s+/g, " "), ord };
}

/** The title of a lecture in parts: its first part's, without the mark of the part («Raya Ramananda Tape6 P1» → «Raya
 *  Ramananda Tape6»); as it is if nothing else is left. */
export function withoutPart(title: string): string {
  let last: RegExpExecArray | null = null;
  let x: RegExpExecArray | null;
  MARK.lastIndex = 0;
  while ((x = MARK.exec(title))) last = x;
  const side = title.match(SIDE);
  const m = title.match(/^(.*?\d)[a-d]$/i) ?? title.match(/^(.*?\D)[\s_\-]+\d{1,2}$/);
  const cut = side ? title.replace(SIDE, " ") : last ? title.slice(0, last.index) + " " + title.slice(last.index + last[0].length) : m ? m[1] : title;
  return cut.replace(/\s+/g, " ").replace(/^[\s\-–,.:;]+|[\s\-–,:;(]+$/g, "") || title;
}

// ------------------------------------------------------------------ titles that say nothing

/** «wc», «15», «Class P2», «Gov 2», «Holland» in Holland… (24-12-2026: 1 of every 9 names): what they add to the place
 *  and the date is nothing, or an abbreviation of two or three letters. */
const EMPTY_WORDS = new Set(
  "part pt p tape t wc mw class classes am pm ampm eve cont and play gov hi hin eng en usa uk mov pie mp small misc min mins undated test hitest th st nd rd day vol v b a o d untitled audio video track rec".split(" "),
);
export function saysNothing(title: string, place = ""): boolean {
  // («Sb 11.46», «NOI 10»: a verse of a book)
  if (/(?:^|[^a-z])(sb|bg|cc|cb|bs|noi|nod)[\s._-]*\d/i.test(title)) return false;
  const words = title
    .replace(/(\p{L})(\d)/gu, "$1 $2")
    .replace(/(\d)(\p{L})/gu, "$1 $2")
    .replace(/[^\p{L}\d]+/gu, " ")
    .toLowerCase()
    .replace(/mov [\da-f ]+$/, "")
    .trim();
  const re = PLACE_RES.find(([n]) => n === place)?.[1];
  const rest = (re ? words.replace(re, " ") : words).split(" ").filter((w) => w && !/^\d+$/.test(w) && !EMPTY_WORDS.has(w));
  return rest.join("").length < 4;
}

/** How the place and the date make a title: in the language of the window */
export interface TitleWords {
  /** «3 de julio de 1996», or «1996» */
  date: (iso: string) => string;
  /** «Charla del 3 de julio de 1996», for one without a place */
  lecture: (date: string) => string;
}
/** A recording whose name says nothing, with its place and its date as the title («Holland, 1996»), and what the name
 *  said in `raw`. The files are not touched. Without a place or a date there is nothing better: as it is. */
export function withClearTitle(r: Rec, w: TitleWords): Rec {
  if (!saysNothing(r.title, r.place)) return r;
  const date = r.date ? w.date(r.date) : r.year;
  if (!date && !r.place) return r;
  // («Govardhana» in Govardhana adds nothing to it)
  const raw = r.place && foldName(r.title) === foldName(r.place) ? "" : r.title;
  return { ...r, title: r.place ? [r.place, date].filter(Boolean).join(", ") : w.lecture(date), raw };
}

/** the name the picture of a video is kept under */
export const thumbKey = (r: Rec) => `videos|${r.name}`;
