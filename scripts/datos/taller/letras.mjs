// Puts right the letters that Tesseract misreads («Kuntiī», «mūūrtayaḥ», «kyṣṇa», «svarūparh»), by the words of the library itself
// (vocabulario.mjs: how many times each one is written so). A word that is known stays: «Hari» and «Kali» are not «Haṁ» and «Kaḥ»,
// as the corrector of December made them.
import fs from "node:fs";
import path from "node:path";
import { HOME } from "./cambia.mjs";

export const fold = (w) => w.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").toLowerCase();
const TURK = { ä: "ā", ï: "ī", ü: "ū", ņ: "ṇ", ş: "ṣ", ţ: "ṭ", ț: "ṭ", ḑ: "ḍ", ã: "ā", ă: "ā", ĩ: "ī", ĭ: "ī", ŭ: "ū", ũ: "ū", ı: "i", ŋ: "ṅ", ň: "ñ", ń: "ñ", š: "ś", ș: "ṣ", ṃ: "ṁ", â: "ā", î: "ī", û: "ū", ŗ: "ṛ", ř: "ṛ", ļ: "ḷ", ḫ: "ḥ", ẖ: "ḥ", ẓ: "ṣ", ż: "ṣ" };
const turk = (w) => w.replace(/./gu, (c) => TURK[c] ?? c);
// one vowel read twice, the plain one and the long one; one dotted letter and its plain one
const twice = (w) => w.replace(/aā|āa|āā/g, "ā").replace(/iī|īi|īī/g, "ī").replace(/uū|ūu|ūū/g, "ū").replace(/nṇ|ṇn/g, "ṇ").replace(/sṣ|ṣs/g, "ṣ").replace(/tṭ|ṭt/g, "ṭ").replace(/dḍ|ḍd/g, "ḍ").replace(/rṛ|ṛr/g, "ṛ").replace(/hḥ|ḥh/g, "ḥ").replace(/mṁ|ṁm/g, "ṁ").replace(/([a-z])\1\1+/g, "$1$1");
const SWAPS = [[/(?:ri+|rh|rn|rṁ|rm|rin|m1)$/, "ṁ"], [/(?:rh|rn|rin)(?=[^aeiouāīūṛ])/, "ṁ"], [/(?:li|lı|h1|ḥ1|l)$/, "ḥ"], [/y(?=ṣ|ṭ|t|d|p|g)/, "ṛ"], [/(?<=[kgvsśdmhpbn])[tf](?=[ṣṇṭ])/, "ṛ"], [/ū(?=g|k|gh)/, "ṅ"], [/u(?=[gk]a)/, "ṅ"], [/0/g, "o"], [/1/g, "l"], [/^i(?=[aeou])/, "l"], [/cl/, "d"], [/ii/, "ṇ"], [/vv/, "w"]];

export function corrector(words = JSON.parse(fs.readFileSync(path.join(HOME, "vocabulario.json"), "utf8"))) {
  const has = new Map(Object.entries(words)), forms = new Map();
  for (const [w, n] of has) { const f = fold(w); let l = forms.get(f); if (!l) forms.set(f, (l = [])); l.push([w, n]); }
  const memo = new Map();
  const find = (low) => {
    let best = low, top = has.has(low) ? Math.log10(has.get(low) + 1) : -1;
    const known = top > 0.4;
    const see = (w, cost) => { for (const [f, n] of forms.get(fold(w)) ?? []) { const s = Math.log10(n + 1) - cost - (f === w ? 0 : 0.15) - (/[ṁḥ]$/.test(w) && f.at(-1) !== w.at(-1) ? 0.5 : 0); if (s > top) (top = s), (best = f); } };
    const t = turk(low), d = twice(t);
    // the model that reads IAST rarely loses a sign: a word that is known stays, unless it is nearly always written otherwise
    see(t, known ? 1.4 : t === low ? 0.65 : 0.2);
    if (d !== t) see(d, known ? 1.4 : 0.4);
    if (!known) for (const [r, to] of SWAPS) if (r.test(d)) { const x = d.replace(r, to); see(x, 1.3); }
    return top > 0 ? best : d !== low ? d : low;
  };
  const shape = (o, w) => (o.length > 1 && o === o.toUpperCase() && o !== o.toLowerCase() ? w.toUpperCase() : /^\p{Lu}/u.test(o) ? w[0].toUpperCase() + w.slice(1) : w);
  let changed = 0;
  const word = (w) => {
    if (w.length < 3 && !/[^a-zāīūṛṣṇṭḍḥṁśñṅ]/i.test(w)) return w;
    const low = w.toLowerCase();
    let r = memo.get(low);
    if (r === undefined) memo.set(low, (r = find(low)));
    const s = r === low ? w : shape(w, r);
    if (s !== w) changed++;
    return s;
  };
  return {
    has: (w) => has.get(w.toLowerCase()) ?? 0,
    fix: (t) => { changed = 0; const text = t.normalize("NFC").replace(/r̥̄/g, "ṝ").replace(/r̥/g, "ṛ").replace(/R̥/g, "Ṛ").replace(/l̥/g, "ḷ").replace(/ṉ/g, "n").replace(/ḻ/g, "l").replace(/ṟ/g, "r").replace(/ẏ/g, "y").replace(/[\p{L}\p{M}](?:[\p{L}\p{M}]|[01](?=\p{L}|$))*/gu, word); return { text, changed }; },
  };
}
