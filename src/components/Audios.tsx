// «Audios» (Whisper, 18-11-2026): Śrīla Gurudeva's recordings — the folder «Srila Gurudeva mp3» sorted by language
// («Por escucha\Hindi - 1 seguro\…», «Ingles\…», «Bengali\…») — with a search over titles, places and dates (and,
// if wanted, inside the written lectures of the same day), lists by language, year and place, and a page for each
// recording with its player and its written lecture below («like the Prabhupāda transcriptions»): the one of the same
// day in «Lectures Gurudeva» or the Anthology, or any text linked by hand. The files stay in their folder (library 0).
import { CSSProperties, ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { ArrowDown, ArrowLeft, ArrowUp, BookOpen, ListMusic, ListPlus, Plus, Trash2, Check, CheckCircle2, ChevronRight, Circle, ExternalLink, Eye, EyeOff, FilePlus2, Film, FolderOpen, Headphones, Link2, Link2Off, MapPin, MapPinned, Pause, Pencil, Play, RotateCcw, RotateCw, Search, SkipBack, SkipForward, Star, X } from "lucide-react";
import { api, searchIn, AUDIOS_LIB, VIDEOS_LIB, AudioMark, AudioTexts, DocListItem, fileUrl, LibEntry, libUrl, Place, SectionText } from "../api";
import { Lang, T } from "../i18n";
import { LectureGrid } from "./LectureGrid";
import { anthologyVolumes, ANTHOLOGY, formatLecDate } from "./Anthology";
import { foldName } from "./Sidebar";
import type { ReaderStyle } from "./Reader";
import { SectionView } from "./reader/SectionView";
import { letterSize } from "../reading";
import { clock, player, savedPosition, Track, usePlayer } from "../audioPlayer";
import { templeMandalaUrl } from "./TempleMandala";
import { audioKey, setAudioData, updateAudio, updateLists, useAudioData, useAudioLists } from "../audioData";
import { ask } from "./ui";

/** what is behind the written lecture (Whisper, 18-11-2026): the lotus of a temple floor, the parchment, or nothing */
type Bg = "mandala" | "parchment" | "none";
const BG_KEY = "bio.audioBg";
function readBg(): Bg {
  try {
    const v = localStorage.getItem(BG_KEY + K.suf);
    return v === "parchment" || v === "none" ? v : "mandala";
  } catch {
    return "mandala";
  }
}

const DEFAULT_FOLDERS = ["O:\\Gaudiya Vaisnavas DB\\Biblioteca\\Srila Gurudeva mp3"];
const LECTURES = "Lectures Gurudeva";
/** what the window can play (WMA and WMV only with the PC's program) */
const PLAYABLE = /\.(mp3|wav|m4a|ogg|opus|flac|aac|mp4|webm)$/i;
const MEDIA = /\.(mp3|wav|m4a|ogg|opus|flac|aac|wma|mp4|webm|wmv|avi|mpg|mpeg)$/i;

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
  playable: boolean;
  hay: string;
}

const LANG_ORDER = ["en", "hi", "bn", "sa", "mixEn", "mixInd", "doubt", "other", "none"] as const;

function groupInfo(g: string): { lang: Rec["lang"]; sure: number } {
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
  ["Govardhana", "govardhana?|govardan|gov(?= class)"],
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
      const head = foldName(tw.slice(0, k).join(" ")).replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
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

function toRec(e: LibEntry, kind: MediaKind = "audio"): Rec {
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
    playable: kind === "audio" && PLAYABLE.test(e.name),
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

// ------------------------------------------------------------------ written lectures

export interface Written {
  doc: number;
  ord?: number;
  title: string;
  date: string;
  src: "lec" | "anth" | "other";
}

/** «Lectures Gurudeva» texts («1996-05-06 · title») and the Anthology's lectures, by their date */
export async function writtenByDate(docs: DocListItem[]): Promise<{ byDate: Map<string, Written[]>; all: Written[] }> {
  const all: Written[] = [];
  for (const d of docs) {
    if (d.dir.split("/")[0] !== LECTURES) continue;
    const m = d.title.match(/^(\d{4}-\d{2}-\d{2}) · (.*)$/);
    if (m) all.push({ doc: d.id, title: m[2], date: m[1], src: "lec" });
  }
  try {
    for (const v of await anthologyVolumes(docs))
      for (const l of v.lectures) all.push({ doc: l.docId, ord: l.ordinal, title: `${l.title} · ${l.place}`, date: l.date, src: "anth" });
  } catch {
    /* without the Anthology */
  }
  const byDate = new Map<string, Written[]>();
  for (const w of all) {
    const k = w.date;
    if (!byDate.has(k)) byDate.set(k, []);
    byDate.get(k)!.push(w);
  }
  return { byDate, all };
}

/** how a written lecture is named in the list of those removed from a recording */
const wKey = (w: { doc: number; ord?: number }) => (w.ord === undefined ? `${w.doc}` : `${w.doc}:${w.ord}`);

// ------------------------------------------------------------------ the languages shown

/** An eye for each language next to the title (Whisper, 18-11-2026): a closed one takes those recordings out of
 *  everything — the list, the search, the counts. The mixed ones follow their languages; «Others» = unclear, music or
 *  noise, not classified. Remembered on this PC. */
const EYES = ["en", "hi", "bn", "sa", "other"] as const;
type EyeKey = (typeof EYES)[number];
const EYES_KEY = "bio.audioLangs";
function readEyes(suf = K.suf): Record<EyeKey, boolean> {
  const all = { en: true, hi: true, bn: true, sa: true, other: true };
  try {
    return { ...all, ...JSON.parse(localStorage.getItem(EYES_KEY + suf) || "{}") };
  } catch {
    return all;
  }
}
function seen(lang: Rec["lang"], eyes: Record<EyeKey, boolean>): boolean {
  if (lang === "en" || lang === "hi" || lang === "bn" || lang === "sa") return eyes[lang];
  if (lang === "mixEn") return eyes.en;
  if (lang === "mixInd") return eyes.hi || eyes.bn;
  return eyes.other;
}

// ------------------------------------------------------------------ the page

interface Filters {
  words: string;
  inText: boolean;
  lang: string;
  group: string;
  year: string;
  /** «1996-05»: a month of the grid of the lectures */
  month: string;
  /** one of the own lists (its id): only its recordings, in its order */
  list: string;
  place: string;
  withText: boolean;
  fav: boolean;
  unheard: boolean;
}
const NO_FILTERS: Filters = { words: "", inText: false, lang: "", group: "", year: "", month: "", list: "", place: "", withText: false, fav: false, unheard: false };
// what was shown last (coming back to the section finds it as it was)
/** «Audios» or «Vídeos» (Whisper, 21-11-2026): the same section on «Srila Gurudeva mp3» (library 0) or on «Srila
 *  Gurudeva Videos» (library -1); the videos open with the PC's program (almost all are WMV). What each one remembers
 *  on this PC has its own keys («.video» after the audio ones). */
export type MediaKind = "audio" | "video";
const VIDEO_EXT = /\.(wmv|asf|avi|mp4|m4v|mpg|mpeg|mod|mts|m2ts|3gp|mov|mkv|flv|webm|vob)$/i;
const KINDS = {
  audio: { kind: "audio" as MediaKind, lib: AUDIOS_LIB, folders: DEFAULT_FOLDERS, media: MEDIA, suf: "" },
  video: { kind: "video" as MediaKind, lib: VIDEOS_LIB, folders: ["O:\\Gaudiya Vaisnavas DB\\Biblioteca\\Srila Gurudeva Videos"], media: VIDEO_EXT, suf: ".video" },
};
type Store = {
  // what was shown last (coming back to the section finds it as it was)
  memo: { filters: Filters; sel: string | null; scroll: number };
  scan: { folder: string; recs: Rec[] } | null;
  // how long each recording lasts (rel → seconds), read once per session
  dur: Record<string, number> | null;
};
const STORES: Record<MediaKind, Store> = {
  audio: { memo: { filters: NO_FILTERS, sel: null, scroll: 0 }, scan: null, dur: null },
  video: { memo: { filters: NO_FILTERS, sel: null, scroll: 0 }, scan: null, dur: null },
};
/** the kind on screen (only one of the two is shown at a time) */
let K = KINDS.audio;
let S = STORES.audio;
/** the order of the list (Whisper, 18-11-2026): by date, the longest first or the shortest first; remembered */
type SortBy = "date" | "long" | "short";
const SORT_KEY = "bio.audioSort";
function readSort(): SortBy {
  try {
    const v = localStorage.getItem(SORT_KEY + K.suf);
    return v === "long" || v === "short" ? v : "date";
  } catch {
    return "date";
  }
}
/** 4512 s → «1 h 15 min»; 2712 → «45 min» */
function hm(s: number): string {
  const m = Math.round(s / 60);
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min` : `${Math.max(1, m)} min`;
}

interface Props {
  /** «Audios» or «Vídeos» */
  kind?: MediaKind;
  t: T;
  lang: Lang;
  docs: DocListItem[];
  readerStyle: ReaderStyle;
  fontSize: number;
  /** changes when the texts change (an edit saved) */
  reload: number;
  /** a new empty text (a transcription), its id */
  onNewText: (title: string, collection: string) => Promise<number>;
  /** opens the editor of a text's part */
  onEditText: (docId: number, ordinal: number) => void;
  /** a recording to show (from the bar at the bottom) */
  focus?: { rel: string; n: number };
  onOpenDoc: (docId: number, ordinal?: number) => void;
  onToast: (msg: string) => void;
  /** the Tīrthas: a recording whose place has a photo shows it behind its player (Whisper, 18-11-2026) */
  places?: Place[];
  onPlace?: (id: number) => void;
}

/** a Tīrtha with a photo for each name it goes by (its name first, then its other names; «Gokula (Nanda-bhavana)» also
 *  as «Gokula») */
function placePhotos(places: Place[]): Map<string, Place> {
  const by = new Map<string, Place>();
  const withPic = places.filter((p) => p.hasPhoto);
  const put = (n: string, p: Place) => {
    const k = foldName(n.trim());
    if (k && !by.has(k)) by.set(k, p);
  };
  for (const p of withPic) put(p.name, p);
  const bare = (n: string) => n.replace(/\s*\(.*?\)\s*/g, " ");
  for (const p of withPic) put(bare(p.name), p);
  for (const p of withPic) for (const a of p.aka.split(/[,;·\n]/)) put(bare(a), p);
  return by;
}

/** The recordings of the Audios folder (read once per session; also used by Home, «Today, in other years»). */
export async function scanAudios(fresh = false, kind: MediaKind = "audio"): Promise<{ folder: string | null; missing: boolean; recs: Rec[] }> {
  const st = STORES[kind];
  const k = KINDS[kind];
  if (!fresh && st.scan) return { folder: st.scan.folder, missing: false, recs: st.scan.recs };
  let v = await api.getLibrary(k.lib);
  if (!v.folder) {
    for (const d of k.folders) {
      try {
        await api.setLibraryFolder(k.lib, d);
        v = await api.getLibrary(k.lib);
        break;
      } catch {
        /* the next one */
      }
    }
  }
  const recs = v.entries.filter((e) => k.media.test(e.name)).map((e) => toRec(e, kind));
  if (v.folder) st.scan = { folder: v.folder, recs };
  return { folder: v.folder, missing: v.missing, recs };
}

/** whether the eyes of «Audios» show this recording's language (closed eyes hide it everywhere, also on Home) */
export const langShown = (l: Rec["lang"]) => seen(l, readEyes(""));

export function Audios({ kind = "audio", t, lang, docs, readerStyle, fontSize, reload, onNewText, onEditText, focus, onOpenDoc, onToast, places: tirthas, onPlace }: Props) {
  K = KINDS[kind];
  S = STORES[kind];
  const picOf = useMemo(() => placePhotos(tirthas ?? []), [tirthas]);
  const A = t.au;
  const [folder, setFolder] = useState<string | null>(S.scan?.folder ?? null);
  const [recs, setRecs] = useState<Rec[] | null>(S.scan?.recs ?? null);
  const [missing, setMissing] = useState(false);
  const [noFolder, setNoFolder] = useState(false);
  const [f, setF] = useState<Filters>(S.memo.filters);
  const [sel, setSel] = useState<string | null>(focus?.rel ?? S.memo.sel);
  const [limit, setLimit] = useState(200);
  const links = useAudioData();
  const [durs, setDurs] = useState<Record<string, number> | null>(S.dur);
  const [sortBy, setSortBy] = useState<SortBy>(readSort);
  const chooseSort = (s: SortBy) => {
    setSortBy(s);
    setLimit(200);
    try {
      localStorage.setItem(SORT_KEY + K.suf, s);
    } catch {
      /* not remembered */
    }
  };
  const [written, setWritten] = useState<{ byDate: Map<string, Written[]>; all: Written[] } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const load = async (fresh = false) => {
    if (!fresh && S.scan) return;
    setRecs(null);
    try {
      const v = await scanAudios(fresh, kind);
      setFolder(v.folder);
      setNoFolder(!v.folder);
      setMissing(v.missing);
      setRecs(v.recs);
    } catch (e) {
      onToast(String(e));
      setRecs([]);
    }
  };
  useEffect(() => {
    void load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // the lengths: after the list, in the background (the first time ~20 s for 6.600 files; then from the kept list)
  useEffect(() => {
    if (!recs?.length || S.dur) return;
    let alive = true;
    api.audioDurations(K.lib).then(
      (d) => {
        STORES[kind].dur = d;
        if (alive) setDurs(d);
      },
      () => {},
    );
    return () => {
      alive = false;
    };
  }, [recs]); // eslint-disable-line react-hooks/exhaustive-deps
  const docsKey = docs.length;
  useEffect(() => {
    let alive = true;
    writtenByDate(docs).then((w) => alive && setWritten(w), () => {});
    return () => {
      alive = false;
    };
  }, [docsKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (focus) setSel(focus.rel);
  }, [focus?.n]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    S.memo = { ...S.memo, filters: f, sel };
  }, [f, sel]);

  const chooseFolder = async () => {
    const d = await open({ directory: true, title: A.chooseFolder });
    if (typeof d !== "string") return;
    try {
      await api.setLibraryFolder(K.lib, d);
      S.scan = null;
      void load(true);
    } catch (e) {
      onToast(String(e));
    }
  };

  const textOf = (r: Rec): Written | null => {
    const l = links[r.name.toLowerCase()];
    if (l?.doc !== undefined) return { doc: l.doc, ord: l.ord, title: "", date: r.date, src: "other" };
    return written?.byDate.get(r.date)?.find((w) => !l?.hide?.includes(wKey(w))) ?? null;
  };

  // words inside the written lectures: the days whose lecture says them
  const [textDays, setTextDays] = useState<Map<string, string> | null>(null);
  useEffect(() => {
    const q = f.words.trim();
    if (!q || !f.inText || !written) return setTextDays(null);
    let alive = true;
    const h = window.setTimeout(() => {
      // by folder: the lectures are kept by year («Lectures Gurudeva/2003»), and a collection name alone missed them
      Promise.all([LECTURES, ANTHOLOGY].map((dir) => searchIn(q, dir, 500)))
        .then((rs) => ({ hits: rs.flatMap((x) => x.hits) }))
        .then((r) => {
          if (!alive) return;
          const dateOf = new Map<string, string>();
          for (const w of written.all) dateOf.set(w.ord === undefined ? `${w.doc}` : `${w.doc}:${w.ord}`, w.date);
          const days = new Map<string, string>();
          for (const hit of r.hits) {
            const d = dateOf.get(`${hit.docId}:${hit.ordinal}`) ?? dateOf.get(`${hit.docId}`);
            if (d && !days.has(d)) days.set(d, hit.snippet);
          }
          // and the texts linked by hand
          for (const [name, l] of Object.entries(links)) {
            if (l.doc !== undefined && r.hits.some((hit) => hit.docId === l.doc && (l.ord === undefined || hit.ordinal === l.ord))) days.set(`name:${name}`, "");
          }
          setTextDays(days);
        })
        .catch(() => alive && setTextDays(new Map()));
    }, 350);
    return () => {
      alive = false;
      window.clearTimeout(h);
    };
  }, [f.words, f.inText, written, links]);

  // the titles given by hand
  const everything = useMemo(
    () =>
      (recs ?? []).map((r) => {
        const own = links[r.name.toLowerCase()]?.title;
        return own ? { ...r, title: own, hay: `${r.hay} ${foldName(own)}` } : r;
      }),
    [recs, links],
  );
  // only the languages whose eye is open
  const [eyes, setEyes] = useState(readEyes);
  const flipEye = (k: EyeKey) => {
    const next = { ...eyes, [k]: !eyes[k] };
    setEyes(next);
    try {
      localStorage.setItem(EYES_KEY + K.suf, JSON.stringify(next));
    } catch {
      /* not remembered */
    }
  };
  const all = useMemo(() => everything.filter((r) => seen(r.lang, eyes)), [everything, eyes]);
  // the parts of each lecture (in their order), for each recording that has them
  const partsOf = useMemo(() => {
    const by = new Map<string, { r: Rec; ord: number }[]>();
    for (const r of everything) {
      const x = partOf(r.name, r.origin);
      if (!x) continue;
      if (!by.has(x.key)) by.set(x.key, []);
      by.get(x.key)!.push({ r, ord: x.ord });
    }
    const of = new Map<string, { key: string; parts: Rec[] }>();
    for (const [key, v] of by) {
      if (v.length < 2) continue;
      const parts = v.sort((a, b) => a.ord - b.ord || a.r.name.localeCompare(b.r.name)).map((x) => x.r);
      for (const r of parts) of.set(r.rel, { key, parts });
    }
    return of;
  }, [everything]);
  const words = foldName(f.words).split(" ").filter(Boolean);
  // the own lists; the one shown, and where each of its recordings goes
  const lists = useAudioLists();
  const curList = f.list ? lists.find((l) => l.id === f.list) ?? null : null;
  const listIx = useMemo(() => new Map((curList?.items ?? []).map((k, i) => [k, i])), [curList]);
  const listErr = (e: unknown) => onToast(String(e));
  const moveInList = (k: string, by: number) =>
    void updateLists(
      (ls) =>
        ls.map((l) => {
          if (l.id !== f.list) return l;
          const items = [...l.items];
          const i = items.indexOf(k);
          const j = i + by;
          if (i < 0 || j < 0 || j >= items.length) return l;
          [items[i], items[j]] = [items[j], items[i]];
          return { ...l, items };
        }),
      listErr,
    );
  const removeFromList = (k: string) => void updateLists((ls) => ls.map((l) => (l.id === f.list ? { ...l, items: l.items.filter((x) => x !== k) } : l)), listErr);
  const keep = (r: Rec, skip?: keyof Filters) =>
    (skip === "lang" || !f.lang || r.lang === f.lang) &&
    (skip === "lang" || !f.group || r.group === f.group) &&
    (skip === "year" || !f.year || r.year === f.year) &&
    (skip === "year" || !f.month || r.date.startsWith(f.month)) &&
    (!f.list || listIx.has(audioKey(r.name))) &&
    (skip === "place" || !f.place || r.place === f.place) &&
    (!f.withText || !!textOf(r)) &&
    (!f.fav || !!links[audioKey(r.name)]?.fav) &&
    (!f.unheard || !links[audioKey(r.name)]?.heard);
  const matchWords = (r: Rec) =>
    !words.length || words.every((w) => r.hay.includes(` ${w}`)) || (!!textDays && (textDays.has(r.date) || textDays.has(`name:${r.name.toLowerCase()}`)));
  const list = useMemo(
    () =>
      all
        .filter((r) => keep(r) && matchWords(r))
        .sort((a, b) => {
          if (f.list) return (listIx.get(audioKey(a.name)) ?? 0) - (listIx.get(audioKey(b.name)) ?? 0);
          if (sortBy !== "date" && durs) {
            // the unknown ones last
            const da = durs[a.rel] || (sortBy === "long" ? -1 : 1e9);
            const db = durs[b.rel] || (sortBy === "long" ? -1 : 1e9);
            if (da !== db) return sortBy === "long" ? db - da : da - db;
          }
          const pa = partsOf.get(a.rel);
          const pb = partsOf.get(b.rel);
          return (
            (a.date || "9999").localeCompare(b.date || "9999") ||
            (a.part || "").localeCompare(b.part || "") ||
            (pa?.key ?? a.name.toLowerCase()).localeCompare(pb?.key ?? b.name.toLowerCase()) ||
            (pa && pb ? pa.parts.indexOf(a) - pb.parts.indexOf(b) : 0) ||
            a.name.localeCompare(b.name)
          );
        }),
    [all, f, textDays, links, written, partsOf, sortBy, durs, listIx], // eslint-disable-line react-hooks/exhaustive-deps
  );
  // the counts of each list, with the other filters on
  const counts = useMemo(() => {
    const by = (k: "lang" | "year" | "place", get: (r: Rec) => string) => {
      const n = new Map<string, number>();
      for (const r of all) if (keep(r, k) && matchWords(r)) n.set(get(r), (n.get(get(r)) ?? 0) + 1);
      return n;
    };
    return { group: by("lang", (r) => r.group), lang: by("lang", (r) => r.lang), year: by("year", (r) => r.year), place: by("place", (r) => r.place) };
  }, [all, f, textDays, links, written]); // eslint-disable-line react-hooks/exhaustive-deps
  const groupsOf = useMemo(() => {
    const g = new Map<string, Set<string>>();
    for (const r of all) {
      if (!g.has(r.lang)) g.set(r.lang, new Set());
      g.get(r.lang)!.add(r.group);
    }
    return g;
  }, [all]);

  const set = (p: Partial<Filters>) => {
    setF((o) => ({ ...o, ...p }));
    setLimit(200);
    setSel(null);
  };
  const groupLabel = (r: Pick<Rec, "lang" | "sure">) => A.langs[r.lang] + (r.sure >= 0 ? ` · ${A.sure[r.sure]}` : "");
  const tracks = (rs: Rec[]): Track[] =>
    rs.filter((r) => r.playable).map((r) => ({ rel: r.rel, url: libUrl(K.lib, r.rel), title: r.title, sub: [r.date && formatLecDate(r.date.length === 7 ? r.date.slice(0, 4) : r.date, lang), r.place].filter(Boolean).join(" · ") }));
  const play = (r: Rec, from?: Rec[]) => {
    // (a lecture in parts: «next» is its next part)
    const src = from ?? partsOf.get(r.rel)?.parts ?? list;
    const ts = tracks(src.some((x) => x.rel === r.rel) ? src : [r]);
    player.play(ts, Math.max(0, ts.findIndex((x) => x.rel === r.rel)));
  };
  /** a video (or a recording the window can't play): with the PC's program */
  const openPc = (r: Rec) => void api.libraryOpen(K.lib, r.rel).catch((e) => onToast(String(e)));
  const saveLinks = (next: AudioTexts) => {
    setAudioData(next, (e) => onToast(String(e)));
  };

  const pl = usePlayer();
  // the grid of the lectures: the recordings with every filter on but the year and month
  const gridRecs = useMemo(() => all.filter((r) => keep(r, "year") && matchWords(r)), [all, f, textDays, links, written]); // eslint-disable-line react-hooks/exhaustive-deps
  const filtering = !!(f.words.trim() || f.lang || f.group || f.year || f.month || f.list || f.place || f.withText || f.fav || f.unheard);
  const toggle = (r: Rec, k: "fav" | "heard") => void updateAudio(audioKey(r.name), (e) => ({ ...e, [k]: !e[k] }), (e) => onToast(String(e)));
  const rec = sel ? everything.find((r) => r.rel === sel) ?? null : null;

  // back from a recording: where the list was
  useEffect(() => {
    if (!rec && listRef.current) listRef.current.scrollTop = S.memo.scroll;
  }, [rec]);

  const years = [...counts.year].sort((a, b) => (a[0] || "9999").localeCompare(b[0] || "9999"));
  const places = [...counts.place].filter(([p]) => p).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

  return (
    <div className="audios" ref={listRef} onScroll={(e) => !rec && (S.memo.scroll = (e.target as HTMLElement).scrollTop)}>
      <header className="anth-head au-head">
        {kind === "video" ? <Film size={30} /> : <Headphones size={30} />}
        <div>
          <h1>{kind === "video" ? A.video.title : A.title}</h1>
          <p className="muted">
            {recs ? (kind === "video" ? A.video.count(all.length) : A.count(all.length)) : A.loading}
            {recs && all.length < everything.length && <> {A.hiddenCount(everything.length - all.length)}</>}
            {folder && (
              <>
                {" · "}
                <span className="au-folder" title={folder}>
                  {folder}
                </span>
              </>
            )}
          </p>
        </div>
        <div className="au-eyes">
          {EYES.map((k) => {
            const name = A.eyeLangs[k];
            const label = k === "other" ? `${name} (${A.eyeOther})` : name;
            return (
              <button key={k} className={`au-eye${eyes[k] ? " on" : ""}`} onClick={() => flipEye(k)} title={eyes[k] ? A.eyeOn(label) : A.eyeOff(label)} aria-pressed={eyes[k]}>
                {eyes[k] ? <Eye size={15} /> : <EyeOff size={15} />}
                <span>{name}</span>
              </button>
            );
          })}
        </div>
        <div className="au-head-btns">
          <button className="icon-btn" onClick={() => void load(true)} title={A.rescan}>
            <RotateCw size={16} />
          </button>
          <button className="icon-btn" onClick={chooseFolder} title={A.chooseFolder}>
            <FolderOpen size={16} />
          </button>
        </div>
      </header>

      {(noFolder || missing) && (
        <div className="au-empty">
          <p>{missing && folder ? A.missing(folder) : kind === "video" ? A.video.noFolder : A.noFolder}</p>
          <button className="btn" onClick={chooseFolder}>
            <FolderOpen size={15} /> {A.chooseFolder}
          </button>
        </div>
      )}

      {rec ? (
        <AudioPage
          key={rec.rel}
          t={t}
          lang={lang}
          r={rec}
          groupLabel={groupLabel(rec)}
          pic={rec.place ? picOf.get(foldName(rec.place)) : undefined}
          dur={durs?.[rec.rel] || 0}
          onToast={onToast}
          onPlace={onPlace}
          link={links[rec.name.toLowerCase()]?.doc !== undefined ? (links[rec.name.toLowerCase()] as { doc: number; ord?: number }) : undefined}
          ownTitle={!!links[rec.name.toLowerCase()]?.title}
          fav={!!links[audioKey(rec.name)]?.fav}
          heard={!!links[audioKey(rec.name)]?.heard}
          onToggle={(k) => toggle(rec, k)}
          marks={links[audioKey(rec.name)]?.marks ?? []}
          onMarks={(marks) => void updateAudio(audioKey(rec.name), (e) => ({ ...e, marks }), (e) => onToast(String(e)))}
          hide={links[rec.name.toLowerCase()]?.hide ?? []}
          reload={reload}
          onHide={(hide) => {
            const k = rec.name.toLowerCase();
            const next = { ...links, [k]: { ...links[k], hide: hide.length ? hide : undefined } };
            if (!hide.length) delete next[k].hide;
            if (!Object.keys(next[k]).length) delete next[k];
            saveLinks(next);
          }}
          onNewText={async () => {
            try {
              const title = `${rec.date ? `${rec.date} · ` : ""}${rec.title}`;
              const id = await onNewText(title, A.transcripts);
              const k = rec.name.toLowerCase();
              const next = { ...links, [k]: { ...links[k], doc: id } };
              delete next[k].ord;
              saveLinks(next);
              onEditText(id, 0);
            } catch (e) {
              onToast(String(e));
            }
          }}
          onEditText={onEditText}
          onTitle={(title) => {
            const k = rec.name.toLowerCase();
            const next = { ...links, [k]: { ...links[k], title: title.trim() || undefined } };
            if (!next[k].title) delete next[k].title;
            if (next[k].doc === undefined && !next[k].title) delete next[k];
            saveLinks(next);
          }}
          written={written}
          docs={docs}
          parts={partsOf.get(rec.rel)?.parts ?? []}
          sameDay={rec.date.length === 10 ? all.filter((x) => x.date === rec.date && x.rel !== rec.rel && !partsOf.get(rec.rel)?.parts.includes(x)) : []}
          readerStyle={readerStyle}
          fontSize={fontSize}
          onBack={() => setSel(null)}
          onCrumb={(p) => set(p)}
          onPlay={() => play(rec)}
          onPlayAt={(sec) => {
            const ts = tracks(list.some((x) => x.rel === rec.rel) ? list : [rec]);
            player.playAt(ts, Math.max(0, ts.findIndex((x) => x.rel === rec.rel)), sec);
          }}
          onOther={(x) => setSel(x.rel)}
          onPlayOther={(x) => play(x, [rec, ...all.filter((y) => y.date === rec.date && y.rel !== rec.rel)])}
          onLink={(w) => {
            const k = rec.name.toLowerCase();
            const title = links[k]?.title;
            const next = { ...links };
            if (w) next[k] = { ...(w.ord === undefined ? { doc: w.doc } : { doc: w.doc, ord: w.ord }), ...(title ? { title } : {}) };
            else if (title) next[k] = { title };
            else delete next[k];
            saveLinks(next);
          }}
          onOpenDoc={onOpenDoc}
        />
      ) : (
        recs &&
        !noFolder && (
          <>
            <div className="anth-filters au-filters">
              <label className="anth-search">
                <Search size={15} />
                <input value={f.words} placeholder={A.search} spellCheck={false} onChange={(e) => set({ words: e.target.value })} autoFocus />
                {f.words && (
                  <button className="icon-btn" onClick={() => set({ words: "" })}>
                    <X size={13} />
                  </button>
                )}
              </label>
              <label className="au-check" title={A.inText}>
                <input type="checkbox" checked={f.inText} onChange={(e) => set({ inText: e.target.checked })} />
                <BookOpen size={14} /> {A.inText}
              </label>
              <label className="au-check">
                <input type="checkbox" checked={f.withText} onChange={(e) => set({ withText: e.target.checked })} />
                <LotusMark className="au-has-text" /> {A.withText}
              </label>
              <label className="au-check">
                <input type="checkbox" checked={f.fav} onChange={(e) => set({ fav: e.target.checked })} />
                <Star size={14} className="au-star-ico" /> {A.favs}
              </label>
              <label className="au-check">
                <input type="checkbox" checked={f.unheard} onChange={(e) => set({ unheard: e.target.checked })} />
                <Circle size={14} /> {A.unheard}
              </label>
              {filtering && (
                <button className="btn ghost" onClick={() => set(NO_FILTERS)}>
                  <X size={14} /> {t.clearFilters}
                </button>
              )}
            </div>

            <div className="au-grid-box au-facets">
              <FacetBox id="grid" title={A.grid.title} active={f.month ? f.month : ""}>
                <LectureGrid
                  t={t}
                  lang={lang}
                  recs={gridRecs}
                  written={written?.all ?? []}
                  month={f.month}
                  year={f.year}
                  onMonth={(m) => set({ month: m, year: "" })}
                  onYear={(y) => set({ year: y, month: "" })}
                  onOpenDoc={onOpenDoc}
                />
              </FacetBox>
            </div>

            <div className="au-body">
              <aside className="au-facets">
                <FacetBox id="lists" title={A.lists.title} active={curList?.name ?? ""}>
                  <OwnLists t={t} current={f.list} onList={(id) => set({ ...NO_FILTERS, list: f.list === id ? "" : id })} onToast={onToast} />
                </FacetBox>
                <FacetBox id="lang" title={A.byLang} active={f.group ? groupLabel(groupInfo(f.group)) : f.lang ? A.langs[f.lang] : ""}>
                  {LANG_ORDER.filter((l) => groupsOf.has(l)).map((l) => {
                    const gs = [...groupsOf.get(l)!].sort((a, b) => groupInfo(a).sure - groupInfo(b).sure);
                    const one = gs.length === 1;
                    return (
                      <div key={l} className="au-lang">
                        <button className={`au-facet${f.lang === l && !f.group ? " on" : ""}`} onClick={() => set(f.lang === l && !f.group ? { lang: "", group: "" } : { lang: l, group: "" })}>
                          <span>{A.langs[l]}</span>
                          <span className="n">{counts.lang.get(l) ?? 0}</span>
                        </button>
                        {!one &&
                          gs.map((g) => (
                            <button key={g} className={`au-facet sub${f.group === g ? " on" : ""}`} onClick={() => set(f.group === g ? { group: "", lang: "" } : { group: g, lang: l })}>
                              <span>{A.sure[groupInfo(g).sure] ?? g}</span>
                              <span className="n">{counts.group.get(g) ?? 0}</span>
                            </button>
                          ))}
                      </div>
                    );
                  })}
                </FacetBox>
                <FacetBox id="year" title={A.byYear} active={f.year}>
                  <div className="au-years">
                    {years.map(([y, n]) => (
                      <button key={y} className={`au-facet${f.year === y ? " on" : ""}`} onClick={() => set({ year: f.year === y ? "" : y, month: "" })}>
                        <span>{y || A.noYear}</span>
                        <span className="n">{n}</span>
                      </button>
                    ))}
                  </div>
                </FacetBox>
                <FacetBox id="place" title={A.byPlace} active={f.place}>
                  {places.map(([p, n]) => (
                    <button key={p} className={`au-facet${f.place === p ? " on" : ""}`} onClick={() => set({ place: f.place === p ? "" : p })}>
                      <span>{p}</span>
                      <span className="n">{n}</span>
                    </button>
                  ))}
                </FacetBox>
              </aside>

              <div className="au-list">
                {curList && (
                  <ListHead
                    t={t}
                    name={curList.name}
                    total={durs ? hm(list.reduce((n, r) => n + (durs[r.rel] || 0), 0)) : ""}
                    count={list.length}
                    onRename={(name) => void updateLists((ls) => ls.map((l) => (l.id === curList.id ? { ...l, name } : l)), listErr)}
                    onDelete={async () => {
                      if (!(await ask(A.lists.deleteConfirm(curList.name)))) return;
                      set({ list: "" });
                      void updateLists((ls) => ls.filter((l) => l.id !== curList.id), listErr);
                    }}
                    onClose={() => set({ list: "" })}
                  />
                )}
                <div className="au-list-head">
                  <span className="muted small">
                    {A.found(list.length)}
                    {durs && list.length > 0 && ` · ${hm(list.reduce((n, r) => n + (durs[r.rel] || 0), 0))}`}
                  </span>
                  <div className="seg au-sort" title={durs ? undefined : A.sortWait} hidden={!!curList}>
                    {(["date", "long", "short"] as SortBy[]).map((s) => (
                      <button key={s} className={sortBy === s ? "on" : ""} disabled={s !== "date" && !durs} onClick={() => chooseSort(s)}>
                        {A.sort[s]}
                      </button>
                    ))}
                  </div>
                  {list.some((r) => r.playable) && (
                    <button className="btn ghost" onClick={() => play(list.find((r) => r.playable)!, list)}>
                      <Play size={14} /> {A.playAll}
                    </button>
                  )}
                </div>
                {list.slice(0, limit).map((r) => {
                  const on = pl.track?.rel === r.rel;
                  const tx = textOf(r);
                  const snip = textDays?.get(r.date);
                  const mine = links[audioKey(r.name)];
                  return (
                    <div key={r.rel} className={`au-row${on ? " on" : ""}${mine?.heard ? " heard" : ""}`}>
                      <button
                        className="au-play"
                        disabled={!r.playable && kind !== "video"}
                        onClick={() => (!r.playable ? openPc(r) : on ? player.toggle() : play(r))}
                        title={r.playable ? A.listen : kind === "video" ? A.video.watch : A.cantPlay}
                      >
                        {on && pl.playing ? <Pause size={15} /> : <Play size={15} />}
                      </button>
                      <button className="au-row-main" onClick={() => setSel(r.rel)}>
                        <span className="au-row-title">
                          {r.title}
                          {tx && <LotusMark className="au-has-text" title={A.withText} />}
                        </span>
                        <span className="au-row-meta">
                          {r.date ? formatLecDate(r.date.length === 7 ? r.date.slice(0, 4) : r.date, lang) : A.noYear}
                          {r.part && ` · ${r.part}`}
                          {r.place && ` · ${r.place}`}
                          {partsOf.has(r.rel) && ` · ${A.partOf(partsOf.get(r.rel)!.parts.indexOf(r) + 1, partsOf.get(r.rel)!.parts.length)}`} · <span className={`au-lang-chip l-${r.lang}`}>{groupLabel(r)}</span>
                          {!!durs?.[r.rel] && <span className="au-dur"> · {clock(durs[r.rel])}</span>}
                        </span>
                        {snip && words.length > 0 && !words.every((w) => r.hay.includes(` ${w}`)) && (
                          <span className="anth-row-snip">
                            <b>{A.inWritten}:</b> <span dangerouslySetInnerHTML={{ __html: snip }} />
                          </span>
                        )}
                      </button>
                      <button className={`au-mark au-fav${mine?.fav ? " on" : ""}`} onClick={() => toggle(r, "fav")} title={mine?.fav ? A.removeFav : A.addFav}>
                        <Star size={16} />
                      </button>
                      <button className={`au-mark au-heard${mine?.heard ? " on" : ""}`} onClick={() => toggle(r, "heard")} title={mine?.heard ? A.markUnheard : A.markHeard}>
                        {mine?.heard ? <CheckCircle2 size={16} /> : <Circle size={16} />}
                      </button>
                      <AddToList t={t} k={audioKey(r.name)} onToast={onToast} />
                      {curList && (
                        <>
                          <button className="au-mark on au-order" onClick={() => moveInList(audioKey(r.name), -1)} title={A.lists.up}>
                            <ArrowUp size={15} />
                          </button>
                          <button className="au-mark on au-order" onClick={() => moveInList(audioKey(r.name), 1)} title={A.lists.down}>
                            <ArrowDown size={15} />
                          </button>
                          <button className="au-mark on au-order" onClick={() => removeFromList(audioKey(r.name))} title={A.lists.remove}>
                            <X size={15} />
                          </button>
                        </>
                      )}
                    </div>
                  );
                })}
                {list.length > limit && (
                  <button className="btn ghost au-more" onClick={() => setLimit((l) => l + 300)}>
                    {A.more(list.length - limit)}
                  </button>
                )}
              </div>
            </div>
          </>
        )
      )}
    </div>
  );
}

/** The small lotus that marks a recording with a written lecture (Whisper, 18-11-2026: «the mandala» — the temple
 *  floor's lotus in miniature: a red circle, white petals drawn in dark, an orange middle). */
function LotusMark({ className, title }: { className?: string; title?: string }) {
  const pts = Array.from({ length: 8 }, (_, i) => i * 45);
  const petal = (a: number, r1: number, r2: number, w: number) => {
    const P = (r: number, d: number) => {
      const x = ((d - 90) * Math.PI) / 180;
      return `${(r * Math.cos(x)).toFixed(2)} ${(r * Math.sin(x)).toFixed(2)}`;
    };
    return `M${P(r1, a)} Q${P((r1 + r2) / 2, a - w)} ${P(r2, a)} Q${P((r1 + r2) / 2, a + w)} ${P(r1, a)}Z`;
  };
  return (
    <svg className={`lotus-mark ${className ?? ""}`} viewBox="-12 -12 24 24" width="16" height="16" role={title ? "img" : undefined} aria-hidden={title ? undefined : true}>
      {title && <title>{title}</title>}
      <circle r="11" fill="none" stroke="#b5392c" strokeWidth="1.3" />
      <path d={pts.map((a) => petal(a + 22.5, 3, 9.6, 26)).join(" ")} fill="#f7f3ea" stroke="#3a3530" strokeWidth="0.9" />
      <path d={pts.map((a) => petal(a, 3, 10.4, 24)).join(" ")} fill="#fbf8f2" stroke="#2a2622" strokeWidth="0.9" />
      <path d={pts.map((a) => petal(a + 22.5, 2.6, 6.2, 22)).join(" ")} fill="#d0683f" stroke="#7c2c1c" strokeWidth="0.5" />
      <circle r="3" fill="#d98a2a" />
      <circle r="1.3" fill="#fbf8f2" />
    </svg>
  );
}

// ------------------------------------------------------------------ the lists on the left

/** «Por idioma», «Por año», «Por lugar» open and close with their heading (Whisper, 18-11-2026); remembered. Closed
 *  with a filter on, the heading says which. */
const FACETS_KEY = "bio.audioFacets";
const FACETS_DEFAULT: Record<string, boolean> = { lists: true, lang: true, year: false, place: false, grid: true };
function readFacets(): Record<string, boolean> {
  try {
    return { ...FACETS_DEFAULT, ...JSON.parse(localStorage.getItem(FACETS_KEY + K.suf) || "{}") };
  } catch {
    return { ...FACETS_DEFAULT };
  }
}
function FacetBox({ id, title, active, children }: { id: string; title: string; active: string; children: ReactNode }) {
  const [open, setOpen] = useState(() => readFacets()[id]);
  const toggle = () => {
    setOpen(!open);
    try {
      localStorage.setItem(FACETS_KEY + K.suf, JSON.stringify({ ...readFacets(), [id]: !open }));
    } catch {
      /* not remembered */
    }
  };
  return (
    <section className={open ? "open" : "closed"}>
      <h3>
        <button className="au-facet-head" onClick={toggle} aria-expanded={open}>
          <ChevronRight size={16} className="au-caret" />
          <span>{title}</span>
          {!open && active && <span className="au-facet-active">· {active}</span>}
        </button>
      </h3>
      {open && children}
    </section>
  );
}

// ------------------------------------------------------------------ own lists (Whisper, 18-11-2026)

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/** a box to write the name of a list (Enter = done, Escape = leave it) */
function NameBox({ placeholder, initial = "", onDone, onCancel }: { placeholder: string; initial?: string; onDone: (name: string) => void; onCancel?: () => void }) {
  const [v, setV] = useState(initial);
  return (
    <input
      className="au-list-name"
      value={v}
      placeholder={placeholder}
      autoFocus={!!onCancel}
      spellCheck={false}
      onChange={(e) => setV(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter" && v.trim()) {
          onDone(v.trim());
          setV("");
        }
        if (e.key === "Escape") onCancel?.();
      }}
      onBlur={() => onCancel?.()}
    />
  );
}

/** «Mis listas» on the left: each list with how many recordings; a new one */
function OwnLists({ t, current, onList, onToast }: { t: T; current: string; onList: (id: string) => void; onToast: (m: string) => void }) {
  const L = t.au.lists;
  const lists = useAudioLists();
  const [adding, setAdding] = useState(false);
  return (
    <div className="au-own-lists">
      {!lists.length && <p className="muted small au-lists-empty">{L.empty}</p>}
      {lists.map((l) => (
        <button key={l.id} className={`au-facet${current === l.id ? " on" : ""}`} onClick={() => onList(l.id)}>
          <span>
            <ListMusic size={13} /> {l.name}
          </span>
          <em>{l.items.length}</em>
        </button>
      ))}
      {adding ? (
        <NameBox
          placeholder={L.newName}
          onDone={(name) => {
            const id = newId();
            void updateLists((ls) => [...ls, { id, name, items: [] }], (e) => onToast(String(e)));
            setAdding(false);
            onList(id);
          }}
          onCancel={() => setAdding(false)}
        />
      ) : (
        <button className="link-btn small au-lists-new" onClick={() => setAdding(true)}>
          <Plus size={13} /> {L.new}
        </button>
      )}
    </div>
  );
}

/** the button «add to a list» of a recording, with its little menu: each list (ticked if it is in it) and a new one */
function AddToList({ t, k, chip, onToast }: { t: T; k: string; chip?: boolean; onToast: (m: string) => void }) {
  const L = t.au.lists;
  const lists = useAudioLists();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const inAny = lists.filter((l) => l.items.includes(k));
  const err = (e: unknown) => onToast(String(e));
  const flip = (id: string) =>
    void updateLists((ls) => ls.map((l) => (l.id !== id ? l : l.items.includes(k) ? { ...l, items: l.items.filter((x) => x !== k) } : { ...l, items: [...l.items, k] })), err);
  return (
    <span className="au-addlist-wrap" ref={box}>
      <button
        className={chip ? `au-chip au-mark-chip${inAny.length ? " on" : ""}` : `au-mark au-addlist${inAny.length ? " on" : ""}`}
        onClick={() => setOpen(!open)}
        title={inAny.length ? L.inLists(inAny.map((l) => l.name).join(", ")) : L.add}
      >
        <ListPlus size={chip ? 13 : 16} />
        {chip && ` ${inAny.length ? inAny.map((l) => l.name).join(", ") : L.addShort}`}
      </button>
      {open && (
        <div className="au-list-menu">
          <div className="au-list-menu-head">{L.add}</div>
          {lists.map((l) => (
            <label key={l.id} className="au-list-menu-row">
              <input type="checkbox" checked={l.items.includes(k)} onChange={() => flip(l.id)} />
              <span>{l.name}</span>
              <em>{l.items.length}</em>
            </label>
          ))}
          <NameBox placeholder={L.newName} onDone={(name) => void updateLists((ls) => [...ls, { id: newId(), name, items: [k] }], err)} />
        </div>
      )}
    </span>
  );
}

/** over the list when one own list is shown: its name (to change), how long it all lasts, delete it */
function ListHead(p: { t: T; name: string; total: string; count: number; onRename: (n: string) => void; onDelete: () => void; onClose: () => void }) {
  const L = p.t.au.lists;
  const [edit, setEdit] = useState(false);
  return (
    <div className="au-list-title">
      <ListMusic size={20} />
      {edit ? (
        <NameBox
          placeholder={L.newName}
          initial={p.name}
          onDone={(n) => {
            p.onRename(n);
            setEdit(false);
          }}
          onCancel={() => setEdit(false)}
        />
      ) : (
        <h2>{p.name}</h2>
      )}
      <span className="muted small">
        {L.count(p.count)}
        {p.total && ` · ${p.total}`}
      </span>
      <span className="au-list-title-btns">
        <button className="icon-btn" onClick={() => setEdit(true)} title={L.rename}>
          <Pencil size={14} />
        </button>
        <button className="icon-btn" onClick={p.onDelete} title={L.delete}>
          <Trash2 size={14} />
        </button>
        <button className="icon-btn" onClick={p.onClose} title={L.close}>
          <X size={14} />
        </button>
      </span>
    </div>
  );
}

// ------------------------------------------------------------------ one recording

function AudioPage(p: {
  t: T;
  lang: Lang;
  r: Rec;
  groupLabel: string;
  /** its place in «Tīrthas», with a photo */
  pic?: Place;
  /** how long it lasts (seconds; 0 = not known) */
  dur: number;
  onToast: (m: string) => void;
  onPlace?: (id: number) => void;
  link?: { doc: number; ord?: number };
  /** the title was given by hand */
  ownTitle: boolean;
  fav: boolean;
  heard: boolean;
  onToggle: (k: "fav" | "heard") => void;
  marks: AudioMark[];
  onMarks: (marks: AudioMark[]) => void;
  /** the lectures of that day removed from this recording */
  hide: string[];
  onHide: (hide: string[]) => void;
  reload: number;
  onNewText: () => void;
  onEditText: (docId: number, ordinal: number) => void;
  onTitle: (title: string) => void;
  written: { byDate: Map<string, Written[]>; all: Written[] } | null;
  docs: DocListItem[];
  sameDay: Rec[];
  /** the parts of its lecture, itself among them (none: not in parts) */
  parts: Rec[];
  readerStyle: ReaderStyle;
  fontSize: number;
  onBack: () => void;
  onCrumb: (f: Partial<Filters>) => void;
  onPlay: () => void;
  /** plays it from that second */
  onPlayAt: (sec: number) => void;
  onOther: (r: Rec) => void;
  onPlayOther: (r: Rec) => void;
  onLink: (w: { doc: number; ord?: number } | null) => void;
  onOpenDoc: (docId: number, ordinal?: number) => void;
}) {
  const { t, lang, r } = p;
  const A = t.au;
  // the lectures of that day, the one most like the recording's title first (several on one day: Whisper, 18-11-2026)
  const day = useMemo(() => {
    const ws = (p.written?.byDate.get(r.date) ?? []).filter((w) => !p.hide.includes(wKey(w)));
    const mine = new Set(foldName(r.title).split(" ").filter((w) => w.length > 2));
    const score = (w: Written) => foldName(w.title).split(" ").filter((x) => x.length > 2 && [...mine].some((m) => x.startsWith(m) || m.startsWith(x))).length;
    return [...ws].sort((x, y) => score(y) - score(x));
  }, [p.written, r.date, r.title, p.hide]);
  // the text shown: the one linked by hand, or else the first of that day
  const shown = p.link ?? (day[0] ? { doc: day[0].doc, ord: day[0].ord } : null);
  const [picking, setPicking] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [bg, setBgState] = useState<Bg>(readBg);
  const setBg = (b: Bg) => {
    setBgState(b);
    try {
      localStorage.setItem(BG_KEY + K.suf, b);
    } catch {
      /* not remembered */
    }
  };
  const saveTitle = () => {
    if (editing !== null && editing.trim() !== r.title) p.onTitle(editing);
    setEditing(null);
  };
  const pl = usePlayer();
  const isThis = pl.track?.rel === r.rel;
  const docTitle = (w: { doc: number; ord?: number }) => {
    const x = p.written?.all.find((y) => y.doc === w.doc && y.ord === w.ord);
    if (x) return `${x.date} · ${x.title}`;
    return p.docs.find((d) => d.id === w.doc)?.title ?? `#${w.doc}`;
  };
  return (
    <article className="au-page">
      <button className="link-btn au-back" onClick={p.onBack}>
        <ArrowLeft size={15} /> {t.vamsaBack}
      </button>
      <nav className="au-crumbs">
        <button className="link-btn" onClick={() => p.onCrumb({ ...NO_FILTERS })}>
          {K.kind === "video" ? t.videos : t.audios}
        </button>
        {" / "}
        <button className="link-btn" onClick={() => p.onCrumb({ ...NO_FILTERS, lang: r.lang, group: r.group })}>
          {p.groupLabel}
        </button>
        {r.year && (
          <>
            {" / "}
            <button className="link-btn" onClick={() => p.onCrumb({ ...NO_FILTERS, lang: r.lang, group: r.group, year: r.year })}>
              {r.year}
            </button>
          </>
        )}
      </nav>
      {editing === null ? (
        <h1 className="au-title">
          {r.title}
          <button className="icon-btn au-title-btn" onClick={() => setEditing(r.title)} title={A.editTitle}>
            <Pencil size={15} />
          </button>
          {p.ownTitle && (
            <button className="icon-btn au-title-btn" onClick={() => p.onTitle("")} title={A.resetTitle}>
              <RotateCcw size={15} />
            </button>
          )}
        </h1>
      ) : (
        <div className="au-title-edit">
          <input
            autoFocus
            value={editing}
            spellCheck={false}
            onChange={(e) => setEditing(e.target.value)}
            onKeyDown={(e) => (e.key === "Enter" ? saveTitle() : e.key === "Escape" && setEditing(null))}
          />
          <button className="btn" onClick={saveTitle}>
            <Check size={14} /> {A.save}
          </button>
          <button className="btn ghost" onClick={() => setEditing(null)}>
            {A.cancel}
          </button>
        </div>
      )}
      <div className="au-meta">
        {r.date && <span>{formatLecDate(r.date.length === 7 ? r.date.slice(0, 4) : r.date, lang)}</span>}
        {p.dur > 0 && <span className="au-chip au-dur">{clock(p.dur)}</span>}
        {r.part && <span className="au-chip">{r.part}</span>}
        {r.place && (
          <button className="au-chip" onClick={() => p.onCrumb({ ...NO_FILTERS, place: r.place })}>
            <MapPin size={12} /> {r.place}
          </button>
        )}
        <button className={`au-chip au-lang-chip l-${r.lang}`} onClick={() => p.onCrumb({ ...NO_FILTERS, lang: r.lang, group: r.group })}>
          {p.groupLabel}
        </button>
        <button className={`au-chip au-mark-chip${p.fav ? " on" : ""}`} onClick={() => p.onToggle("fav")} title={p.fav ? A.removeFav : A.addFav}>
          <Star size={13} /> {A.favs.replace(/s$/, "")}
        </button>
        <button className={`au-chip au-mark-chip${p.heard ? " on" : ""}`} onClick={() => p.onToggle("heard")} title={p.heard ? A.markUnheard : A.markHeard}>
          {p.heard ? <CheckCircle2 size={13} /> : <Circle size={13} />} {A.heard}
        </button>
        <AddToList t={t} k={audioKey(r.name)} chip onToast={p.onToast} />
        <code className="au-file" title={r.rel}>
          {r.name}
        </code>
      </div>

      <section
        className={`au-card${p.pic ? " has-pic" : ""}`}
        style={p.pic ? ({ "--pic": `url("${fileUrl("placephoto", p.pic.id)}?v=${encodeURIComponent(p.pic.modified)}")` } as CSSProperties) : undefined}
      >
        <div className="au-card-head">
          <span className="au-card-label">{A.original}</span>
          {p.pic && p.onPlace && (
            <button className="au-pic-place" onClick={() => p.onPlace!(p.pic!.id)} title={A.openPlace}>
              <MapPin size={13} /> {p.pic.name}
            </button>
          )}
          <button className="link-btn" onClick={() => api.libraryOpen(K.lib, r.rel).catch(() => {})}>
            <ExternalLink size={13} /> {A.openPc}
          </button>
        </div>
        {!r.playable && K.kind === "video" ? (
          <button className="btn au-listen" onClick={() => void api.libraryOpen(K.lib, r.rel).catch(() => {})}>
            <Film size={16} /> {A.video.watch}
          </button>
        ) : !r.playable ? (
          <p className="muted">{A.cantPlay}</p>
        ) : isThis ? (
          <Transport t={t} big />
        ) : (
          <button className="btn au-listen" onClick={p.onPlay}>
            <Play size={16} /> {savedPosition(r.rel) ? A.resume(clock(savedPosition(r.rel))) : A.listen}
          </button>
        )}
        {isThis && pl.error && <p className="au-error">{A.playError}</p>}
        {r.playable && <Marks t={t} marks={p.marks} onMarks={p.onMarks} live={isThis} time={pl.time} onJump={p.onPlayAt} />}
      </section>

      {p.parts.length > 0 && (
        <section className="au-sameday au-parts">
          <h3>{A.partsTitle}</h3>
          {p.parts.map((x, i) => {
            const me = x.rel === r.rel;
            return (
              <div key={x.rel} className={`au-row small${me ? " on" : ""}`}>
                <button className="au-play" disabled={!x.playable && K.kind !== "video"} onClick={() => (!x.playable ? void api.libraryOpen(K.lib, x.rel).catch(() => {}) : me ? p.onPlay() : p.onOther(x))}>
                  <Play size={13} />
                </button>
                <button className="au-row-main" onClick={() => !me && p.onOther(x)}>
                  <span className="au-row-title">
                    {x.title}
                    {me && <span className="muted small"> · {A.thisPart}</span>}
                  </span>
                  <span className="au-row-meta">{[A.partOf(i + 1, p.parts.length), x.date, A.langs[x.lang]].filter(Boolean).join(" · ")}</span>
                </button>
              </div>
            );
          })}
        </section>
      )}

      {p.sameDay.length > 0 && (
        <section className="au-sameday">
          <h3>{K.kind === "video" ? A.video.sameDay : A.sameDayAudios}</h3>
          {p.sameDay.map((x) => (
            <div key={x.rel} className="au-row small">
              <button className="au-play" disabled={!x.playable && K.kind !== "video"} onClick={() => (!x.playable ? void api.libraryOpen(K.lib, x.rel).catch(() => {}) : p.onPlayOther(x))}>
                <Play size={13} />
              </button>
              <button className="au-row-main" onClick={() => p.onOther(x)}>
                <span className="au-row-title">{x.title}</span>
                <span className="au-row-meta">
                  {[x.part, x.place, A.langs[x.lang]].filter(Boolean).join(" · ")}
                </span>
              </button>
            </div>
          ))}
        </section>
      )}

      <section className="au-written">
        <div className="au-written-head">
          <h2>{A.written}</h2>
          {shown && (
            <>
              <span className="muted small">{docTitle(shown)}</span>
              <button className="link-btn" onClick={() => p.onOpenDoc(shown.doc, shown.ord ?? 0)}>
                <BookOpen size={13} /> {A.openReader}
              </button>
              <button className="link-btn" onClick={() => p.onEditText(shown.doc, shown.ord ?? 0)}>
                <Pencil size={13} /> {A.editText}
              </button>
              {p.link && (
                <button className="link-btn" onClick={() => p.onLink(null)}>
                  <Link2Off size={13} /> {A.unlink}
                </button>
              )}
            </>
          )}
          <button className="link-btn" onClick={() => setPicking((x) => !x)}>
            <Link2 size={13} /> {shown ? A.change : A.addText}
          </button>
          {!p.link && (
            <button className="link-btn" onClick={p.onNewText}>
              <FilePlus2 size={13} /> {A.newTranscript}
            </button>
          )}
          {shown && (
            <span className="au-bg-pick" title={A.bg}>
              {(["mandala", "parchment", "none"] as Bg[]).map((b) => (
                <button key={b} className={bg === b ? "on" : ""} onClick={() => setBg(b)}>
                  {A.bgs[b]}
                </button>
              ))}
            </span>
          )}
        </div>
        {/* the other lectures of that day: choose which one goes with this recording */}
        {(day.length > 0 || p.hide.length > 0) && (
          <div className="au-day-texts">
            {day.length > 0 && <span className="muted small">{A.sameDay}:</span>}
            {day.map((w) => {
              const on = shown && shown.doc === w.doc && shown.ord === w.ord;
              return (
                <span key={wKey(w)} className={`au-chip au-day-chip${on ? " on" : ""}`}>
                  <button onClick={() => p.onLink({ doc: w.doc, ord: w.ord })} title={A.link}>
                    {w.src === "anth" ? A.anth : A.lec}: {w.title}
                  </button>
                  <button
                    className="au-chip-x"
                    title={A.notThis}
                    onClick={() => {
                      // (if it was the one linked by hand, the link goes too)
                      if (p.link && p.link.doc === w.doc && p.link.ord === w.ord) p.onLink(null);
                      p.onHide([...p.hide, wKey(w)]);
                    }}
                  >
                    <X size={12} />
                  </button>
                </span>
              );
            })}
            {p.hide.length > 0 && (
              <button className="link-btn small" onClick={() => p.onHide([])}>
                {A.hiddenTexts(p.hide.length)}
              </button>
            )}
          </div>
        )}
        {picking && (
          <TextPicker
            t={t}
            written={p.written?.all ?? []}
            docs={p.docs}
            date={r.date}
            onPick={(w) => {
              p.onLink(w);
              setPicking(false);
            }}
          />
        )}
        {shown ? <WrittenText key={`${shown.doc}:${shown.ord}`} doc={shown.doc} ord={shown.ord} reload={p.reload} onTime={r.playable ? p.onPlayAt : undefined} jumpLabel={A.jumpTo} bg={bg} readerStyle={p.readerStyle} fontSize={p.fontSize} /> : <p className="muted">{A.noText}</p>}
      </section>
    </article>
  );
}

/** choose any text of the database as a recording's written lecture */
function TextPicker({ t, written, docs, date, onPick }: { t: T; written: Written[]; docs: DocListItem[]; date: string; onPick: (w: { doc: number; ord?: number }) => void }) {
  const [q, setQ] = useState(date.length === 10 ? date : "");
  const words = foldName(q).split(" ").filter(Boolean);
  const opts = useMemo(() => {
    const ws: { key: string; label: string; w: { doc: number; ord?: number } }[] = [
      ...written.map((w) => ({ key: `${w.doc}:${w.ord}`, label: `${w.date} · ${w.title} (${w.src === "anth" ? t.au.anth : t.au.lec})`, w: { doc: w.doc, ord: w.ord } })),
      ...docs.filter((d) => d.dir.split("/")[0] !== LECTURES && d.dir.split("/")[0] !== ANTHOLOGY).map((d) => ({ key: `${d.id}`, label: `${d.title} (${d.dir})`, w: { doc: d.id } })),
    ];
    return ws;
  }, [written, docs]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = words.length ? opts.filter((o) => words.every((w) => foldName(o.label).includes(w))).slice(0, 40) : [];
  return (
    <div className="au-picker">
      <label className="anth-search">
        <Search size={14} />
        <input autoFocus value={q} placeholder={t.au.pickPh} spellCheck={false} onChange={(e) => setQ(e.target.value)} />
      </label>
      <div className="au-picker-list">
        {shown.map((o) => (
          <button key={o.key} onClick={() => onPick(o.w)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

const NO_TERMS: never[] = [];
/** the written lecture under the player, as in the reader */
/** «[14:10]», «(1:02:03)» or «14:10» at the start of a line → seconds */
const TIME_RE = /[[(](\d{1,2}:)?(\d{1,2}):(\d{2})[\])]|(?<=^|\n)(\d{1,2}:)?(\d{1,2}):(\d{2})(?=\s)/g;
function secondsOf(m: RegExpExecArray): number {
  const h = m[1] ?? m[4];
  const mm = m[2] ?? m[5];
  const ss = m[3] ?? m[6];
  return (h ? +h.slice(0, -1) * 3600 : 0) + +mm * 60 + +ss;
}
/** the times written in the lecture become links that play the recording from there (Whisper, 18-11-2026) */
function linkTimes(root: HTMLElement, label: (c: string) => string) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) {
    const n = walker.currentNode as Text;
    if (!n.parentElement?.closest(".au-time-link") && /\d:\d\d/.test(n.data)) nodes.push(n);
  }
  for (const n of nodes) {
    const text = n.data;
    TIME_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    let last = 0;
    const frag = document.createDocumentFragment();
    while ((m = TIME_RE.exec(text))) {
      const sec = secondsOf(m);
      frag.append(text.slice(last, m.index));
      const a = document.createElement("button");
      a.className = "au-time-link";
      a.dataset.t = String(sec);
      a.textContent = m[0];
      a.title = label(m[0].replace(/[[\]()]/g, ""));
      frag.append(a);
      last = m.index + m[0].length;
    }
    if (!last) continue;
    frag.append(text.slice(last));
    n.replaceWith(frag);
  }
}

function WrittenText({ doc, ord, reload, onTime, jumpLabel, bg, readerStyle, fontSize }: { doc: number; ord?: number; reload: number; onTime?: (sec: number) => void; jumpLabel: (c: string) => string; bg: Bg; readerStyle: ReaderStyle; fontSize: number }) {
  const [secs, setSecs] = useState<SectionText[] | null>(null);
  const box = useRef<HTMLDivElement>(null);
  // whenever the sections (re)write their text — it may come after this component's own effects, so an observer
  // (linking again only what is not linked yet: no loop)
  const timed = !!onTime;
  useEffect(() => {
    const el = box.current;
    if (!el || !timed) return;
    let raf = 0;
    const run = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => linkTimes(el, jumpLabel));
    };
    run();
    const mo = new MutationObserver(run);
    mo.observe(el, { childList: true, subtree: true });
    return () => {
      mo.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [timed, secs]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let alive = true;
    (async () => {
      if (ord !== undefined) return api.getSections(doc, ord, ord);
      const { doc: d } = await api.getDoc(doc);
      return api.getSections(doc, 0, Math.min(d.sections, 400) - 1);
    })().then((s) => alive && setSecs(s), () => alive && setSecs([]));
    return () => {
      alive = false;
    };
  }, [doc, ord, reload]);
  if (!secs) return null;
  // with a background, always with the markdown drawn; without one, as the reader is set
  const plain = bg === "none";
  const source = plain && readerStyle === "editor";
  const cls = plain ? (source ? "src-view" : readerStyle) : bg === "parchment" ? "plain parchment" : "plain au-temple";
  const style = { fontSize: letterSize(fontSize), ...(bg === "mandala" ? { "--au-mandala": templeMandalaUrl(0.2), "--au-mandala-dark": templeMandalaUrl(0.13) } : {}) } as CSSProperties;
  return (
    <div
      ref={box}
      className={`reader-body au-text ${cls}`}
      style={style}
      onClick={(e) => {
        const t = (e.target as HTMLElement).closest<HTMLElement>(".au-time-link");
        if (t && onTime) onTime(+t.dataset.t!);
      }}
    >
      {secs.map((s) => (
        <SectionView key={s.id} s={s} terms={NO_TERMS} multi={secs.length > 1} source={source} names={null} self={null} book />
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ marked moments

/** «📍 Mark here» while it plays, with a note; the marks in order of time — a click plays from there (18-11-2026) */
function Marks({ t, marks, onMarks, live, time, onJump }: { t: T; marks: AudioMark[]; onMarks: (m: AudioMark[]) => void; live: boolean; time: number; onJump: (sec: number) => void }) {
  const A = t.au;
  const [editing, setEditing] = useState<{ t: number; note: string } | null>(null);
  const sorted = [...marks].sort((a, b) => a.t - b.t);
  const saveNote = () => {
    if (!editing) return;
    onMarks(marks.map((m) => (m.t === editing.t ? { t: m.t, ...(editing.note.trim() ? { note: editing.note.trim() } : {}) } : m)));
    setEditing(null);
  };
  return (
    <div className="au-marks">
      <div className="au-marks-head">
        {sorted.length > 0 && <span className="au-card-label">{A.marksTitle}</span>}
        <button
          className="btn ghost au-mark-here"
          disabled={!live}
          onClick={() => {
            const sec = Math.round(time);
            if (!marks.some((m) => m.t === sec)) onMarks([...marks, { t: sec }]);
            setEditing({ t: sec, note: marks.find((m) => m.t === sec)?.note ?? "" });
          }}
        >
          <MapPinned size={15} /> {A.markHere}
          {live && <span className="muted small"> · {clock(time)}</span>}
        </button>
      </div>
      {sorted.map((m) => (
        <div key={m.t} className="au-mark-row">
          <button className="au-time-link" onClick={() => onJump(m.t)} title={A.jumpTo(clock(m.t))}>
            {clock(m.t)}
          </button>
          {editing?.t === m.t ? (
            <input
              autoFocus
              className="au-note-input"
              value={editing.note}
              placeholder={A.notePh}
              spellCheck={false}
              onChange={(e) => setEditing({ t: m.t, note: e.target.value })}
              onKeyDown={(e) => (e.key === "Enter" ? saveNote() : e.key === "Escape" && setEditing(null))}
              onBlur={saveNote}
            />
          ) : (
            <button className="au-note" onClick={() => setEditing({ t: m.t, note: m.note ?? "" })} title={A.editNote}>
              {m.note || <span className="muted">{A.editNote}…</span>}
            </button>
          )}
          <button className="icon-btn au-mark-x" onClick={() => onMarks(marks.filter((x) => x.t !== m.t))} title={A.removeMark}>
            <X size={13} />
          </button>
        </div>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ the controls

/** play / pause, 15 s back and forward, the bar to move along, the time and the speed */
export function Transport({ t, big }: { t: T; big?: boolean }) {
  const A = t.au;
  const s = usePlayer();
  const [drag, setDrag] = useState<number | null>(null);
  const time = drag ?? s.time;
  return (
    <div className={`au-transport${big ? " big" : ""}`}>
      <button className="icon-btn" onClick={() => player.prev()} title={A.prev} disabled={s.index === 0 && s.time < 5}>
        <SkipBack size={big ? 17 : 15} />
      </button>
      <button className="icon-btn au-15" onClick={() => player.skip(-15)} title={A.back15}>
        −15
      </button>
      <button className="au-pp" onClick={() => player.toggle()} title={s.playing ? "Pause" : A.listen}>
        {s.playing ? <Pause size={big ? 20 : 16} /> : <Play size={big ? 20 : 16} />}
      </button>
      <button className="icon-btn au-15" onClick={() => player.skip(15)} title={A.fwd15}>
        +15
      </button>
      <button className="icon-btn" onClick={() => player.next()} title={A.next} disabled={s.index + 1 >= s.list.length}>
        <SkipForward size={big ? 17 : 15} />
      </button>
      <span className="au-time">{clock(time)}</span>
      <input
        className="au-seek"
        type="range"
        min={0}
        max={s.duration || 0}
        step={1}
        value={Math.min(time, s.duration || 0)}
        onChange={(e) => setDrag(+e.target.value)}
        onPointerUp={() => drag !== null && (player.seek(drag), setDrag(null))}
        onKeyUp={() => drag !== null && (player.seek(drag), setDrag(null))}
      />
      <span className="au-time">{clock(s.duration)}</span>
      <select className="au-rate" value={s.rate} onChange={(e) => player.rate(+e.target.value)} title={A.speed}>
        {[0.75, 1, 1.1, 1.25, 1.5, 1.75, 2].map((r) => (
          <option key={r} value={r}>
            {r}×
          </option>
        ))}
      </select>
    </div>
  );
}

/** The bar at the bottom of the window while a recording plays (it goes on while moving around the app). */
export function AudiosBar({ t, onOpen }: { t: T; onOpen: (rel: string) => void }) {
  const s = usePlayer();
  const [flash, setFlash] = useState<string | null>(null);
  if (!s.track) return null;
  return (
    <div className="audio-bar au-bar">
      <Headphones size={16} />
      <button className="link-btn audio-title" onClick={() => onOpen(s.track!.rel)} title={t.au.toPage}>
        {s.track.title}
        {s.track.sub && <span className="muted small"> · {s.track.sub}</span>}
        {s.list.length > 1 && (
          <span className="muted small">
            {" "}
            ({s.index + 1}/{s.list.length})
          </span>
        )}
      </button>
      <Transport t={t} />
      <button
        className="icon-btn au-bar-mark"
        title={flash ?? t.au.markHere}
        onClick={() => {
          const sec = Math.round(s.time);
          let failed = false;
          void updateAudio(audioKey(s.track!.rel), (e) => ({ ...e, marks: [...(e.marks ?? []), { t: sec }] }), (e) => {
            failed = true;
            setFlash(String(e));
          });
          if (!failed) setFlash(t.au.marked(clock(sec)));
          window.setTimeout(() => setFlash(null), 2500);
        }}
      >
        <MapPinned size={16} />
        {flash && <span className="au-flash">{flash}</span>}
      </button>
      <button className="icon-btn" onClick={() => player.close()} title={t.au.close}>
        <X size={15} />
      </button>
    </div>
  );
}
