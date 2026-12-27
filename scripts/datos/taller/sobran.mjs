// The letters that the model sees where there are none: «gġreat», «kinġgdom», «kinśdom» (its «g» of old type), and, in a book printed
// with hardly any sign, «ṭo», «iṣ», «dispoṣed». Each word, by what the library knows; one that is known stays.   (27-12-2026)
import { fold } from "./letras.mjs";

// printed with no signs but «á» and «â»: the Mahābhārata of Ganguli and Roy, in twelve volumes
export const BARE = new Set([6029, 6030, 6031, 6032, 6033, 6034, 6035, 6036, 6037, 6038, 6039, 6040]);
const SIGNS = /[\p{L}\p{M}]*[āīūṛṝḷḹṇṣśṭḍḥṁṅñġ][\p{L}\p{M}]*/giu;

export function cleaner(c, bare = false) {
  const memo = new Map(), tally = new Map();
  const like = (o, w) => ((o = o.replace(/^ġ(?=\p{L})/iu, "")), o.length > 1 && o === o.toUpperCase() ? w.toUpperCase() : /^\p{Lu}/u.test(o) && w ? w[0].toUpperCase() + w.slice(1) : w);
  const pick = (low) => {
    const g = low.includes("ġ"), now = g ? 0 : c.has(low);
    const try_ = g ? [low.replace(/gġ|ġg|ġś|śġ/g, "g").replace(/ġ/g, "g"), low.replace(/[gġś]*ġ[gġś]*/g, "g"), ...["ṅ", "ś", ""].map((x) => low.replace(/ġ/g, x))] : [];
    if (bare) try_.push(...(g ? try_.slice(0, 1) : [low]).flatMap((w) => [fold(w), fold(w.replace(/ś/g, "g")), fold(w.replace(/[śṣ]/g, "g")), fold(w.replace(/ś/g, ""))]));
    let best = low, top = now;
    for (const w of try_) { const n = c.has(w); if (w.length && n > top && (g || (n >= 20 && n > now * 40))) (best = w), (top = n); }
    // that letter is in no word of these books; «Rakṣhasa» has the «h» already
    if (g && best === low) return bare || /gġ|ġg/.test(low) ? try_[0] : low;
    return bare && /[ṣś]h/.test(best) ? fold(best) : best;
  };
  const text = (s) => s.replace(SIGNS, (w) => {
    const low = w.toLowerCase(); let r = memo.get(low);
    if (r === undefined) memo.set(low, (r = pick(low)));
    if (r === low) return w;
    tally.set(`${w} → ${like(w, r)}`, (tally.get(`${w} → ${like(w, r)}`) ?? 0) + 1);
    return like(w, r);
  });
  return { text, tally };
}
