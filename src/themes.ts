// «Temas» (Whisper, 28-12-2026: «I propose the themes, like in the book Gauḍīya Kaṇṭhahāra, or like the contents of the Śrī
// Ślokāmṛtam»): what the library has of guru-tattva, of the holy name, of rasa… The verses are those of the chapters of the two
// books; the lectures, books, songs, recordings and videos, those that say it in their name, those that are on one of those
// verses, and the texts that quote several of them (verse_sets.rs). Nothing here touches the window (themes.test.ts).
import type { SetItem, SetSection, SetPart, Topics, VerseSet } from "./api";
import { bare, booksIn, Item, Kind, Match } from "./catalog";
import { foldName } from "./fold";
import type { AllSongs } from "./songs";
import { numbered, placeOf } from "./verseSets";

export const GROUPS = ["sambandha", "abhidheya", "prayojana", "more"] as const;
export type Group = (typeof GROUPS)[number];

interface Rules {
  /** what the names that speak of it say (without signs, in small letters), and what those that do not speak of it say */
  says?: RegExp;
  not?: RegExp;
  /** the parts of the song books that are of it («Śrī Guru / Prayers for Mercy»), and the song books that are of it whole */
  songs?: RegExp;
  book?: RegExp;
  /** what «Advanced search» looks for */
  words: string;
}
export interface Theme extends Rules {
  key: ThemeKey;
  group: Group;
  /** the chapters of the Śrī Ślokāmṛtam, or some sections of one: «5/1» */
  slok: string[];
  /** the chapters of the Gauḍīya Kaṇṭhahāra */
  kan: number[];
}

const KRSNA = "k(?:ri|r)sh?na";
const theme = <K extends string>(key: K, group: Group, slok: string[], kan: number[], rest: Rules) => ({ key, group, slok, kan, ...rest });
const ALL = [
  theme("guru", "sambandha", ["1"], [1], {
    says: /\bguru[ -]?(?:tattva|puja|parampara|bhakti|seva|sisya|disciple|nistha|padasraya|vandana|astaka)|\b(?:sri |the |bona fide |of |about |real |sad[ -]?|true |spiritual |original )guru\b|\bgurvastaka|vyasa[ -]?puja|spiritual master|\bdiksh?a\b|initiation|disciple|maestro espiritual|discipul|iniciacion/,
    not: /disciples? of (?!sri guru)|prabhupada('s)? disciples/,
    words: '"guru tattva" OR "spiritual master" OR "maestro espiritual" OR diksa',
    songs: /\bguru/,
  }),
  theme("vaisnava", "sambandha", ["2"], [3], {
    says: /vaish?nava[ -]?(?:tattva|aparadha|etiquette|seva|qualit|association)|\b(?:a|real|pure|true|of) (?:vaish?nava|devotee)s?\b|glor(?:y|ies) of (?:the )?(?:vaish?navas|devotees)|qualities of (?:a |the )?(?:vaish?nava|devotee|sadhu)|mahajana|(?:uttama|madhyama|kanistha)[ -]?adhikari|devoto puro/,
    words: '"vaisnava tattva" OR "pure devotee" OR "vaisnava aparadha"',
    songs: /vaisnava(?!.*acarya)|rupa gosvami\b(?! \/ songs)|six gosvami/,
  }),
  theme("bhagavata", "sambandha", ["3"], [2], {
    says: /(?:glor(?:y|ies)|essence|importance|message|nectar|secrets?|gloria|esencia|purpose|study|light) of (?:the )?(?:srimad[ -]?)?bh?agavata|bhagavatam? (?:mahatmya|is|saptah)|catu[hr]?[ -]?sloki|entering (?:the )?bhagavat|introduction to (?:the )?(?:srimad )?bhagavat/,
    words: '"glories of srimad bhagavatam" OR "catuh sloki" OR "bhagavata tattva"',
  }),
  theme("gaura", "sambandha", ["4"], [4], {
    says: /gaura[ -]?(?:tattva|lila|purnima|hari\b)|\bgauranga|(?:s?ri |lord |krsna |krishna )?ch?aitanya (?:maha|incarnation|avatara|descent|appear|is )|mah?aprabhu(?:'s)? (?:appear|mercy|descent|teach|identity|gift|mission|pastime|sannyas)|\bch?aitanya mahaprabhu\b(?! das)/,
    not: /charitamr|caritamr|bhagavata/,
    words: '"gaura tattva" OR gauranga OR "caitanya mahaprabhu"',
    songs: /gaurang|gaura[ -]?(?:tattva|mahima)|mahaprabh|(?:lord|sri) ch?aitanya/,
  }),
  theme("nityananda", "sambandha", ["5/1"], [5], { says: /nityanand(?!a das)|\bnitai\b|(?:lord |sri )?balaram(?:a)?(?:'s|[ -]?(?:tattva|purnima|appear|jayanti))/, words: "nityananda OR nitai", songs: /nityanand|nitai/ }),
  theme("advaita", "sambandha", ["5/2"], [6], { says: /advaita (?:ach?arya|prabhu|tattva|saptami)|advaita's/, words: '"advaita acarya"', songs: /advaita/ }),
  theme("gadadhara", "sambandha", ["5/3", "5/4"], [], { says: /gadadhara (?:pandita|tattva|prabhu)|shiva[ -]?(?:tattva|ratri)|\bsiva[ -]?(?:tattva|ratri)|\b(?:lord|sri) sh?iva\b|gopisvara|mahadev/, words: '"gadadhara pandita" OR "siva tattva"', songs: /gadadhara/ }),
  theme("krsna", "sambandha", ["6"], [7], {
    says: new RegExp(`${KRSNA}[ -]?(?:tattva|janmash?tami|jayanti)|svayam[ -]?bhagavan|janmash?tami|supreme (?:personality|lord)|absolute truth|${KRSNA}'s (?:mercy|beauty|appearance|birth|form|qualities|identity|opulence)|(?:who is|glories of|beauty of|appearance of) (?:lord |sri )?${KRSNA}|verdad absoluta|paramatma\\b|\\bbrahman\\b`),
    words: '"krsna tattva" OR "svayam bhagavan" OR janmastami',
    songs: /krsna(?!.*nama)(?<!nama.*)|(?:lord|sri) govinda\b|giridhar/,
  }),
  theme("sakti", "sambandha", ["7"], [8], { says: /sh?akti[ -]?(?:tattva|man)|yoga[ -]?maya|\bmaya[ -]?(?:sh?akti|devi)|\b(?:illusory|internal|external|marginal) (?:energy|potency)|hladini|paurnamasi|\bdurga\b/, words: '"sakti tattva" OR yogamaya OR "hladini sakti"', songs: /yogamaya/ }),
  theme("jiva", "sambandha", ["8"], [10], {
    says: /\bjiva[ -]?(?:tattva|sh?akti|soul|'s)|\b(?:the|of|fallen|conditioned|eternal|origin of the) (?:jivas?|souls?)\b|fall (?:down )?from goloka|we are not this body|not the body|transmigrat|reincarnat|\bel alma\b/,
    not: /jiva gos|soul of book/,
    words: '"jiva tattva" OR "origin of the jiva" OR "el alma"',
  }),
  theme("bhedabheda", "sambandha", ["9"], [11], { says: /bh?eda[ -]?abh?eda|bhedabheda|achintya|\bacintya|simultaneous(?:ly)? one|dasa?[ -]?mula/, words: '"acintya bhedabheda" OR "dasa mula"' }),
  theme("varnasrama", "sambandha", ["10"], [14, 15], { says: /varna(?:[ -]?a|a)?sh?rama|grihastha|grhastha|sannyasa?\b|(?<!das |dasa )brahmach?ari\b|brahmach?arya|vanaprastha|household|brahmanas?\b|\bfour (?:varnas|asramas|orders)/, words: "varnasrama OR grhastha OR sannyasa" }),

  theme("abhidheya", "abhidheya", ["11"], [12], { says: /abhidh?eya|(?:what is|meaning of|process of) bhakti\b|bhakti[ -]yoga|devotional service|servicio devocional|human (?:form|life|birth)|(?:goal|purpose|aim|perfection) of (?:human )?life|bhakti (?:is )?(?:superior|above)|karma[ ,]+jnana|jnana[ -]?yoga|karma[ -]?yoga|sanatana[ -]?dharma|(?:supreme|highest|para) dharma|vida humana/, words: 'abhidheya OR "human life" OR "sanatana dharma"', songs: /upadesa(?! ?mrta)|preaching to the mind|upadesamrta/ }),
  theme("sraddha", "abhidheya", ["13"], [16], { says: /\bsraddha|\bshraddha|sh?aranagati|surrender|\bfaith\b|humility|humble|tr[iu]?nad[ -]?api|\brendi|entrega|humildad|\bfe\b/, words: "saranagati OR sraddha OR humility", songs: /dainya|humility|surrender|self-(?:submission|dedication)|atma-nivedan|goptrtve|saranagati/, book: /^saranagati$/ }),
  theme("sadhusanga", "abhidheya", ["14"], [], { says: /sadhu[ -]?sang|sat[ -]?sang|(?:good|devotee|saintly|bad|of) association|association (?:of|with)|asat[ -]?sang|compania de los/, words: '"sadhu sanga" OR "association of devotees"' }),
  theme("obstacles", "abhidheya", ["12"], [], { says: /anartha|obstacle|impediment|\blust\b|sense (?:gratification|control|enjoyment)|controlling the (?:mind|senses)|n[ria]+simha|narasimha|deceit|kuti[ -]?nati|\benem(?:y|ies)|demon|obstaculo|lujuria/, not: /n[ria]+simha ?(?:das|maharaj|swami|vallabha|mehta)/, words: "anartha OR obstacles OR nrsimha", songs: /unfavou?rable|varjan|nrsimha/ }),
  theme("kinds", "abhidheya", ["15"], [], { says: /raganuga|ragatmika|rupanuga|vaidhi|raga[ -]?(?:marga|bhakti)|spontaneous (?:devotion|bhakti)|sh?uddha[ -]?bhakti|pure (?:bhakti|devotion)|types of (?:bhakti|devotion)|uttama[ -]?bhakti|anyabhilasita|bhakti pura/, words: 'raganuga OR rupanuga OR "suddha bhakti" OR vaidhi', songs: /rupanug/ }),
  theme("sadhana", "abhidheya", ["16"], [13], { says: /sadhana|deity worship|arch?ana?\b|ekadasi|k[ae]rtt?ika?\b|kartik|tulasi|tulsi|prasad(?:a|am)?\b|yukta[ -]?vairagya|renunciation|nine (?:limbs|processes|kinds)|navadha|navavidha|sixty[ -]?four|regulative|smarana|remember(?:ing|ance)|madhurya[ -]?kad|stages of bhakti/, not: /k[ae]rtt?ika? (?:19|20)\d\d|prasad (?!distribution)[a-z]|tulasi das|lalita prasad|remembering srila/, words: '"sadhana bhakti" OR ekadasi OR tulasi OR prasada', songs: /arati|aroti|aratrika|tulasi|ekadasi|prasad|sadhaka|bhoga/ }),
  theme("sravana", "abhidheya", ["17"], [], { says: /sh?ravana|hari[ -]?katha|(?:process|importance|power|glories) of hearing|hearing (?:and chanting|from|about|hari|krsna)|kirtaniya|sankirtan|preaching|predica/, words: '"hari katha" OR sankirtana OR hearing OR preaching', songs: /hari-katha|nagara?[ -]|sankirtan/ }),
  theme("nama", "abhidheya", ["18"], [17], { says: /holy name|harinam|hari[ -]?nama|nama[ -]?(?:tattva|aparadha|abhasa|bhajan|sankirtan|mahima)|namabhasa|namaparadha|hare (?:krsna|krishna) (?:maha[ -]?)?mantra|maha[ -]?mantra|chant(?:ing)?\b|offen[cs]es?\b|sh?iks[h]?astak|santo nombre|\bjapa\b/, not: /enchant|chanting (?:cc|dik?sh?a|sb)|initiation|vyakaran/, words: '"holy name" OR harinama OR namaparadha OR "santo nombre"', songs: /nama\b(?!.*(?:sata|vimsottara))|\bnam\b|namastaka|siksastaka|aruno?daya|nam-/, book: /^sri namastaka$/ }),

  theme("prema", "prayojana", ["20", "21"], [18], { says: /prayojana|\bprem(?:a)?(?:[ -]?(?:bhakti|dharma|tattva|pradip|vivarta))?\b|bhava[ -]?bhakti|\bbhava\b|love of (?:god(?:head)?|krsna|krishna)|divine love|ultimate goal|sadhya|ecsta(?:sy|tic)|amor (?:a|por|de) (?:dios|krsna|krishna)|amor puro/, not: /\bprem (?:pr|das|lata)|prema (?:das|devi)|prema? ?sarovar|bhava tara?nga/, words: 'prayojana OR prema OR "bhava bhakti"', songs: /siddhi-lalasa|perfection|fulfilment|ecstas|prayojana/ }),
  theme("rasa", "prayojana", ["19"], [9], { says: /\brasa(?:[ -]?(?:tattva|lila|panch?adhyaya|yatra|purnima|raja|dance))?\b|rasika|madhurya|parakiya|svakiya|(?:sakhya|vatsalya|dasya|santa|madhura)[ -]?(?:rasa|bhava)|mellow|transcendental loving/, not: /ratha|madhurya[ -]?kad/, words: '"rasa tattva" OR rasa OR parakiya OR madhurya', songs: /rasa-kirtana|lila-kirtana|gita-govinda|pastimes(?!.*rathayatra)|jhulana/ }),
  theme("separation", "prayojana", ["22A", "22B"], [], { says: /separation|viraha(?! prakas)|vipralambh|sambhoga|bhramara[ -]?git|gopi[ -]?git|uddhava|m[ei]eting (?:at|of|in) kuru|kuruksetra (?:meeting|pastime)|separacion/, words: "separation OR vipralambha OR sambhoga OR viraha", songs: /separat|viraha|vipralambh/ }),
  theme("radha", "prayojana", ["23"], [], { says: /radha[ -]?(?:tattva|astami|ashtami|kund|'s)|radhash?tami|radharani|srimati radh|radhika(?!.*(?:das|raman))|vrsabhanu|glories of (?:sri(?:mati)? )?radha/, not: /k[ae]rtt?ika? (?:19|20)\d\d/, words: '"radha tattva" OR radhastami OR radharani', songs: /radha(?!.*(?:krsna|govinda|kunda))|radhastaka/ }),
  theme("dasya", "prayojana", ["24"], [], { says: /radha[ -]?dasya|manjari|palya[ -]?dasi|maidservant|unnatojjvala|unnata[ -]?ujjvala|rupa manjari|vilapa[ -]?kusum|siddha[ -]?deha/, words: '"radha dasyam" OR manjari OR "palya dasi"', songs: /manjar|sakhi|siddha-dehena|siddhi-lalasa|svabhista/ }),

  theme("pramana", "more", ["25"], [19], { says: /pramana|(?:vedic|scriptural|sastric) (?:evidence|authority|knowledge)|authority|sh?abda[ -]?brahma|(?:descending|ascending) (?:process|path)|\bvedas?\b(?! ?base)|\bvedanta(?!.*(?:das|swami|svami|maharaj))/, words: "pramana OR vedanta OR sabda" }),
  theme("dhama", "more", ["26/14"], [], { says: /\bdhama(?:[ -]?(?:tattva|mahatmya|parikrama))?\b|parikrama|(?:glories|holy (?:land|places)|land) of (?:sri )?(?:vrndavan|vrindavan|navadvip|vraja|mayapur|govardhan)|govardhana?[ -]?(?:puja|lila|parikrama|mahatmya|glories|hill)|(?:vrndavana?|vrindavana?|navadvipa?|vraja)[ -]?(?:mahatmya|mahimamrta|dhama)|holy (?:dham|place|land)|tierra santa/, words: '"dhama tattva" OR "holy dhama" OR parikrama OR govardhana', songs: /dham|vrndavan|govardhan|mathura|parikrama|abode/ }),
  theme("others", "more", ["26", "27"], [], { words: 'mayavada OR "maha prasada" OR "venu gita"' }),
];
export type ThemeKey = (typeof ALL)[number]["key"];
export const THEMES: Theme[] = ALL;

// ------------------------------------------------------------------ the verses

/** a chapter of one of the two books, or some of its sections, that are of a theme */
export interface Piece {
  set: VerseSet;
  part: SetPart;
  sections: SetSection[];
}
/** The chapters of a theme. A section that is said by itself («26/14») is not of the theme that has its whole chapter. */
export function piecesOf(theme: Theme, sets: VerseSet[]): Piece[] {
  const [slok, kan] = sets.filter((s) => !s.songs);
  const apart = new Set(THEMES.filter((x) => x !== theme).flatMap((x) => x.slok.filter((c) => c.includes("/"))));
  const out: Piece[] = [];
  const add = (set: VerseSet | undefined, n: string, section?: string) => {
    const part = set?.parts.find((p) => numbered(p.name).n === n);
    if (!set || !part) return;
    const sections = part.sections.filter((s) => (section ? numbered(s.name).n === section : set !== slok || !apart.has(`${n}/${numbered(s.name).n}`)));
    const last = out[out.length - 1];
    if (last?.part === part) last.sections.push(...sections);
    else if (sections.length) out.push({ set, part, sections });
  };
  for (const c of theme.slok) add(slok, ...(c.split("/") as [string, string?]));
  for (const c of theme.kan) add(kan, String(c));
  return out;
}
export const versesIn = (pieces: Piece[]) => pieces.reduce((n, p) => n + p.sections.reduce((k, s) => k + s.verses, 0), 0);

/** a place of a theme: a section of one of its books, or one of the topics in it (the first one is 0) */
export interface Spot {
  doc: number;
  ordinal: number;
  topic?: number;
}
export const spotKey = (s: Spot) => `${s.doc}:${s.ordinal}${s.topic === undefined ? "" : `:${s.topic}`}`;

/** a line of the index of a theme, and what the box of the first page looks among */
export interface Topic {
  theme: ThemeKey;
  spot: Spot;
  /** its number in the book, or "" */
  n: string;
  name: string;
  verses: number;
  /** those that it has inside */
  inside: Topic[];
}
/** The index of a piece: its sections with their topics or, of a chapter that is not divided, its topics. */
export function indexOf(theme: ThemeKey, piece: Piece, topics: Topics[]): Topic[] {
  const own = (s: SetSection): Topic[] => {
    const all = topics.find((x) => x.doc === piece.set.doc && x.ordinal === s.ordinal)?.titles.filter(([name]) => name) ?? [];
    // (a title without verses, over other titles, is not a place to go to)
    return all.map(([name, verses], topic) => ({ theme, spot: { doc: piece.set.doc, ordinal: s.ordinal, topic }, n: "", name: name.replace(/\s*:$/, ""), verses, inside: [] })).filter((x) => x.verses > 0);
  };
  if (piece.sections.length === 1 && !numbered(piece.sections[0].name).n) return own(piece.sections[0]);
  return piece.sections.flatMap((s) => {
    const { n, name } = numbered(s.name);
    return name ? [{ theme, spot: { doc: piece.set.doc, ordinal: s.ordinal }, n, name, verses: s.verses, inside: own(s) }] : own(s);
  });
}

/** The topics that have all the words typed (the beginning of each is enough), the ones that begin so before the others. */
export function findTopics(all: Topic[], typed: string): Topic[] {
  const words = foldName(typed.replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")).split(" ").filter(Boolean);
  if (!words.length) return [];
  const out: { x: Topic; at: number }[] = [];
  for (const x of all.flatMap((y) => [y, ...y.inside])) {
    const hay = ` ${foldName(x.name.replace(/[^\p{L}\p{M}\p{N}]+/gu, " "))}`;
    if (words.every((w) => hay.includes(` ${w}`))) out.push({ x, at: hay.indexOf(` ${words[0]}`) });
  }
  return out.sort((a, b) => Number(a.at > 0) - Number(b.at > 0) || a.x.name.length - b.x.name.length).map((y) => y.x);
}

/** The verses that a reference is of, as the names of the lectures say them (catalog.ts): «SB 10.21.1-3» → the three of them. */
export function versesOf(said: string): string[] {
  const out: string[] = [];
  for (const piece of said.split(/[;,()]|\band\b|&/)) {
    const { verse } = booksIn(piece);
    if (!verse) continue;
    out.push(verse);
    const m = /(\d+)\s*[-–]\s*(\d+)\D*$/.exec(piece), from = +verse.slice(verse.lastIndexOf(".") + 1);
    if (m && +m[1] === from) for (let n = from + 1; n <= Math.min(+m[2], from + 60); n++) out.push(`${verse.slice(0, verse.lastIndexOf("."))}.${n}`);
  }
  return out;
}
/** the verses of a theme, by their references */
export const refsIn = (items: SetItem[]): Set<string> => new Set(items.flatMap((i) => (i.kind === "verse" ? versesOf(`${i.label}; ${i.refs ?? ""}`) : [])));

// ------------------------------------------------------------------ the rest of the library

/** whether a name speaks of the theme */
export const speaksOf = (theme: Theme, title: string): boolean => {
  const s = bare(title).replace(/[_’‘]/g, (c) => (c === "_" ? " " : "'"));
  // (the numbers of a magazine, «The Harmonist, Kārtika 2005», are not about it)
  return !!theme.says?.test(s) && !theme.not?.test(s) && !s.includes("harmonist");
};

/** a text that quotes some of its verses: how many, where most of them are, and how much it is about them */
export interface Quotes {
  verses: number;
  at: number;
  score: number;
}
export type Found = Match & { /** how many of the verses of the theme it quotes */ quotes?: number };
/** of the texts that are here only for quoting its verses, those that are more about them */
const QUOTING = 60;
export const FOUND = ["document", "book", "audio", "video"] as const satisfies Kind[];

/** What there is of a theme besides its verses: first what says it in its name (the ones that quote more of its verses before),
 *  then what is on one of its verses, and then the texts that quote several of them. */
export function aboutTheme(theme: Theme, items: Item[], refs: Set<string>, quoted: Map<number, Quotes>): Record<(typeof FOUND)[number], Found[]> {
  const out = { document: [], book: [], audio: [], video: [] } as Record<(typeof FOUND)[number], (Found & { rank: number; score: number })[]>;
  const most = [...quoted.values()].sort((a, b) => b.score - a.score)[QUOTING]?.score ?? 0;
  for (const item of items) {
    // (the songs have their own list, and the text of a record is not about something else)
    if (item.kind === "person" || item.kind === "place" || item.type === "song" || item.type === "life") continue;
    const q = "doc" in item.open ? quoted.get(item.open.doc) : undefined;
    const named = speaksOf(theme, item.title);
    const rank = named ? 0 : item.verse && refs.has(item.verse) ? 1 : q && q.score > most ? 2 : 3;
    if (rank === 3) continue;
    out[item.kind].push({ item, named, rank, score: q?.score ?? 0, quotes: q?.verses, inText: rank === 2 ? { at: q!.at, times: q!.verses, score: 0 } : undefined });
  }
  const names = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
  for (const k of FOUND) out[k].sort((a, b) => a.rank - b.rank || b.score - a.score || names.compare(a.item.verse, b.item.verse) || names.compare(a.item.title, b.item.title));
  return out;
}

/** The songs of a theme, by their keys: those of the parts of the song books that are of it, and those that are called so. */
export function songsOf(theme: Theme, sets: VerseSet[], all: AllSongs): Set<string> {
  const out = new Set<string>();
  if (!theme.songs && !theme.says) return out;
  for (const set of sets) {
    if (!set.songs) continue;
    const whole = !!theme.book?.test(bare(set.title));
    for (const part of set.parts) for (const s of part.sections) {
      // (a book that is one part is called as the book: it says nothing of the song)
      const where = set.parts.length > 1 ? bare(`${part.name} / ${s.group}`) : "";
      if (whole || (where && theme.songs?.test(where)) || speaksOf(theme, s.name)) out.add(all.keyAt(placeOf(set, part, s)));
    }
  }
  out.delete("");
  return out;
}
