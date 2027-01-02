// Two slips of the reading, put right word by word (out of pone.mjs, 01-01-2027: repasa.mjs uses them too, on the text that is in the app).
import { corrector } from "./letras.mjs";
const c = corrector(), SIGN = /[āīūṛṝḷṇṣśṭḍḥṁṅñ]/i;

// a slanted «p» with a tall stem, read as «b» («bādāmbuja», «kṛbā», «paraṁbparā»), in the books of one press. A word that is none, and is one with
// its «p» back (and only one), is that one   (30-12-2026: 144 words in these nine, seen one by one; in the others «b» is «b»: «basted»)
export const TALL_P = new Set([6520, 6726, 6727, 6728, 6729, 6730, 6731, 6759, 6911]);
// the same slip in other books, in few words: there, only a word with its Sanskrit signs (01-01-2027: 330 seen one by one; what is a word with
// its «b», or may be one, stays)
export const SOME_P = new Set([6305, 6306, 6308, 6501, 6515, 6516, 6517, 6518, 6524, 6532, 6539, 6541, 6570, 6653, 6654, 6736, 6737, 6744, 6745, 6775, 6779, 6935, 6947, 6960, 6969, 6970, 6976, 6998, 6999]);
const STAYS = /^(?:ballavaiḥ|baṭunā|pbāda|saṁpbat|bhaḍa|mahāb|anuṣṭub|bapuḥ|sarbaḥ|bramā|bāsaka|barakāra)$/i;
export const withP = (text, signed) => text.replace(/[\p{L}\p{M}]{4,}/gu, (w) => {
  if (signed && (w.length < 5 || !/[āīūṛṝḷṇṣśṭḍḥṁṅ]/i.test(w) || STAYS.test(w))) return w;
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
export const SPANISH = new Set([6522, 6540, 6576, 6619, 6911, 6915, 6916, 7004, 7006]);
export const acute = (text, spanish) => text.replace(/[\p{L}\p{M}]*[áíú][\p{L}\p{M}]*/giu, (w) => {
  if (c.has(w)) return w;
  const to = w.replace(/[áíú]/gi, (x) => LONG[x]).replace(/([āīū])\1+/giu, "$1"), sanskrit = w.length > 3 && SIGN.test(w.replace(/ñ/gi, ""));
  if (spanish) {
    const es = w.replace(/[aāá]*(?:āá|áā)[aāá]*/gi, "á").replace(/[iīí]*(?:īí|íī)[iīí]*/gi, "í").replace(/[uūú]*(?:ūú|úū)[uūú]*/gi, "ú"), first = /^\p{Lu}/u.test(w) ? es[0].toUpperCase() + es.slice(1) : es;
    if (c.has(first) > c.has(to) || (!c.has(to) && !/[ṛṝḷṇṣśṭḍḥṁṅ]/i.test(w))) return first;
  }
  // («Gopaála»: the long letter read as the short one and the one with its accent; only if that gives a word)
  const one = to.replace(/a+ā[aā]*|ā+a[aā]*/g, "ā").replace(/i+ī[iī]*|ī+i[iī]*/g, "ī").replace(/u+ū[uū]*|ū+u[uū]*/g, "ū");
  if (!spanish && one !== to && !c.has(to) && c.has(one) > 2) { if (process.argv.includes("--ver")) console.log("  ", w, "→", one); return one; }
  if (!sanskrit && !(w.length > 3 && c.has(to) > 0)) return w;
  if (process.argv.includes("--ver")) console.log("  ", w, "→", to);
  return to;
});
