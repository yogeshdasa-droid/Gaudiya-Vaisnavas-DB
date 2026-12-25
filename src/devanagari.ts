// A Sanskrit verse in its own letters, written from its transliteration (Whisper, 25-12-2026: the page of a verse «like the
// Vedabase»). Only for Sanskrit: the Bengali of the songs and of the Caitanya-caritāmṛta is written with others.

const VOWELS: Record<string, [string, string]> = {
  a: ["अ", ""], ā: ["आ", "ा"], i: ["इ", "ि"], ī: ["ई", "ी"], u: ["उ", "ु"], ū: ["ऊ", "ू"], ṛ: ["ऋ", "ृ"], ṝ: ["ॠ", "ॄ"], ḷ: ["ऌ", "ॢ"], e: ["ए", "े"], ai: ["ऐ", "ै"], o: ["ओ", "ो"], au: ["औ", "ौ"],
};
const CONSONANTS: Record<string, string> = {
  kh: "ख", gh: "घ", ch: "छ", jh: "झ", ṭh: "ठ", ḍh: "ढ", th: "थ", dh: "ध", ph: "फ", bh: "भ",
  k: "क", g: "ग", ṅ: "ङ", c: "च", j: "ज", ñ: "ञ", ṭ: "ट", ḍ: "ड", ṇ: "ण", t: "त", d: "द", n: "न", p: "प", b: "ब", m: "म", y: "य", r: "र", l: "ल", v: "व", ś: "श", ṣ: "ष", s: "स", h: "ह", ḻ: "ळ",
};
const SIGNS: Record<string, string> = { ṁ: "ं", ṃ: "ं", ḥ: "ः", "m̐": "ँ" };
const VIRAMA = "्";
const DIGITS = "०१२३४५६७८९";

/** one way of writing each letter: one character for each, the diaeresis («aï» is not «ai») as two vowels apart */
const tidy = (s: string) =>
  s
    .normalize("NFC")
    .toLowerCase()
    .replace(/m̐|ṁ̐/g, "\u0001")
    .replace(/a([ïü])/g, (_m, c: string) => `a\u0002${c === "ï" ? "i" : "u"}`)
    .replace(/[‘’ʼ`´]/g, "'")
    .replace(/[‐‑–]/g, "-");

/** The words of a line; null if there is a letter that is not of Sanskrit («f», «w», a number) */
function write(line: string): string | null {
  const s = tidy(line);
  let out = "";
  let bare = false; // the last letter is a consonant without its vowel yet
  let final = ""; // …and which one it is
  let gap = false; // a space waits: a word that begins with a vowel joins the consonant before it («evam etat» = «एवमेतत्»)
  const close = () => {
    if (bare) out += VIRAMA;
    bare = false;
  };
  const space = (next: "vowel" | "consonant") => {
    // («pitroś cikīrṣayā» = «पित्रोश्चिकीर्षया»: also joined, but not «bhagavān kila»)
    const joined = bare && next === "consonant" && !"nmñṅṇkṭp".includes(final);
    if (gap && out && !joined) (close(), (out += " "));
    gap = false;
  };
  for (let i = 0; i < s.length; ) {
    const c = s[i];
    const two = s.slice(i, i + 2);
    if (/\s/.test(c)) ((gap = true), i++);
    else if (c === "-" || c === "\u0002") i++;
    else if (c === "'") {
      // («so 'pi», «kṛṣṇo 'yam»: joined to the word before)
      if (/[aāiīuūṛeo]/.test(s[i + 1] ?? "") || /[a-zāīūṛṅñṭḍṇśṣḥṁ]/.test(s[i + 1] ?? "")) ((gap = false), close(), (out += "ऽ"));
      i++;
    } else if (c === "\u0001" || SIGNS[c]) {
      if (bare) return null;
      out += c === "\u0001" ? SIGNS["m̐"] : SIGNS[c];
      i++;
    } else if (VOWELS[two] || (VOWELS[c] && !(c === "ḷ" && !bare))) {
      const v = VOWELS[two] ? two : c;
      if (bare) {
        // (the word before ends in this consonant)
        out += VOWELS[v][1];
        bare = gap = false;
      } else (space("vowel"), (out += VOWELS[v][0]));
      i += v.length;
    } else if (CONSONANTS[two] || CONSONANTS[c] || c === "ḷ") {
      const k = CONSONANTS[two] ? two : c;
      space("consonant");
      close();
      out += c === "ḷ" ? CONSONANTS["ḻ"] : CONSONANTS[k];
      bare = true;
      final = k;
      i += k.length;
    } else if (c === "ḹ") ((out += bare ? "ॣ" : "ल्ँ"), (bare = false), i++); // («asmiḹ loke»)
    else if (/[.,;:!?|/।॥"“”()[\]—*¹²³⁴⁵⁶⁷⁸⁹⁰]/.test(c)) i++;
    else return null;
  }
  close();
  return out;
}

/** «13» → «१३» */
export const inDigits = (n: number | string) => String(n).replace(/\d/g, (d) => DIGITS[Number(d)]);

/** A verse in devanāgarī, its lines as in the books: the four parts in two lines, «।» in the middle and «॥» at the end, with
 *  its number. Null if it cannot be written. */
export function devanagari(verse: string, number?: string): string[] | null {
  const lines = verse.split("\n").map((l) => l.trim()).filter(Boolean);
  // («śrī-śuka uvāca»: apart)
  const says: string[] = [];
  while (lines.length > 1 && /^[^\s]+(?:[\s-][^\s]+){0,2}[\s-](?:uvāca|ūcuḥ|ūcatuḥ)[:.]?$/iu.test(lines[0])) says.push(lines.shift()!);
  const halves: string[] = [];
  const pairs = lines.length % 2 === 0 && lines.length >= 4;
  for (let i = 0; i < lines.length; i += pairs ? 2 : 1) halves.push(pairs ? `${lines[i]} ${lines[i + 1]}`.replace(/-\s+/g, "-") : lines[i]);
  // (a compound that goes on in the next line)
  const written = [...says, ...halves].map((l) => write(l));
  if (written.some((l) => !l)) return null;
  const last = written.length - 1;
  return written.map((l, i) => (i < says.length ? l! : i === last ? `${l} ॥${number ? ` ${inDigits(number)} ॥` : ""}` : (i - says.length) % 2 === 0 || pairs ? `${l} ।` : `${l} ॥`));
}

// what only the Bengali of these books has: its verbs, its pronouns, the letters it drops
const BENGALI =
  /(?:^|[\s-])(?:āmi|tumi|āmāra?|āmāre|tomāra?|tomāre|mora|more|moke|tora|tāra|tāṅra|tāṅre|tāṅhāra?|tāhā(?:ra|te)?|yāra|yāṅra|yāhā(?:ra|te)?|kāra|kāhā(?:ra|te)?|inhā(?:ra)?|uṅhāra?|ihāra?|ei|sei|yei|kei|ebe|tabe|yabe|kabe|ethā|hethā|sethā|yethā|nāhi|nāi|nāṅi|haila|hailā|haile|haibe|haya|kahe|kahena|kahila|kaila|kailā|kare|karena|karila|karilā|karite|kariyā|dekhi|dekhiyā|śuni|śuniyā|āra|āche|āchena|bale|bolena|balena|diyā|laiyā|haiyā|giyā|āsiyā|saba|sabe|sabāra?|sabāre|kichu|kona|kemane|yemana|temana|vinā|binu|mājhe|sane|saṅge|lāgi|pāila|pāi|pāiyā|jāni|jānibe|gāya|gāna|dāsa|ṭhākura|ṭhākur|gosāñi|gosāi|prabhura?|prabhure|bhāi|rāi|mana|duḥkha|sukha|\p{L}+(?:ila|ilā|ilena|ibe|iba|iyā|ite|ilāma|enā|āila|āilā|āiyā))(?=$|[\s,.;:?!-])/giu;
// what only Sanskrit has: words that end in a consonant, and its cases and little words
const SANSKRIT = /[ḥṁṃmtnṅkdṇs](?=$|[\s,.;:!?’'|-])|(?:^|[\s-])(?:\p{L}+(?:āya|asya|syā|ebhyo|ābhyo|āṇi|āni|anti|ante|eṣu|oḥ)|namo|tasmai|yasmai|yasya|tasya|ca|api|iti|eva|hi|tu|vai|yadi|kiṁ|te|me)(?=$|[\s,.;:?!-])/giu;

/** A word of Sanskrit ends in «ḥ», never in «h»: a book badly read by the scanner, or an edition with no signs, writes «h». */
const NO_VISARGA = /([aāiīuūeo])h(?=$|[\s,.;:|!?’'-])/giu;
export const withVisarga = (verse: string): string => verse.normalize("NFC").replace(NO_VISARGA, "$1ḥ");

/** Whether a verse is written without its signs («krsnah» for «kṛṣṇaḥ»), so that its letters cannot be trusted. `scanned`: it is
 *  of a work whose only whole edition was badly scanned, with some of its signs. */
export function lacksSigns(verse: string, scanned = false): boolean {
  const s = verse.normalize("NFC");
  const signs = s.match(/[āīūṛṝḷṅñṭḍṇśṣṁṃḥ]/giu)?.length ?? 0;
  const syllables = s.match(/[aāiīuūṛṝḷeo]/giu)?.length ?? 1;
  if (!signs) return s.split(/\s+/).length >= 6;
  return signs / syllables < (scanned ? 0.3 : 0.25) && (scanned || s.search(NO_VISARGA) >= 0);
}

/** Whether a verse is in Sanskrit: by the endings of its words, against what only the Bengali of these books has. */
export function isSanskrit(verse: string): boolean {
  const s = verse.normalize("NFC");
  const words = s.split(/[\s,.;:!?|]+/).filter(Boolean).length;
  const own = s.match(SANSKRIT)?.length ?? 0;
  // («kari’», with the end of the word dropped)
  const bengali = (s.match(BENGALI)?.length ?? 0) + (s.match(/\p{L}['’](?=$|[\s,.;:!?])/gu)?.length ?? 0);
  return own >= 1 && own * 6 >= words && own > bengali * 2;
}
