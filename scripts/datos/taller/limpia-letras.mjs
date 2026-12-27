// The books deciphered from their own letters (descifra.mjs), ready to go into the app: without the lines in Bengali or Devanāgarī whose font
// cannot be written («fAE RaTI A, SA TI g&AA3⁄4 |»), and with the covers and the loose titles joined to what follows.   (27-12-2026)
//   node limpia-letras.mjs <folder of the deciphered> <folder to write in> [id,id]      it says what it takes out, for looking at it
import fs from "node:fs";
import { corrector } from "./letras.mjs";

const c = corrector(), [from, to, ids] = process.argv.slice(2);
if (!to) throw new Error("node limpia-letras.mjs <carpeta> <carpeta nueva> [ficha,ficha]");
fs.mkdirSync(to, { recursive: true });
const WEIRD = /[¢£¤¥¦§©®¬°±²³´µ¶·¸¹º»¼½¾¿÷×†‡•¡⁄⁰-⁹₀-₉|{}~^\\<>@#$%*_=ªæœøßþðƒ‰™€≈≠≤≥∂∑√∫∞ÆŒØÞ‹›„‚«¨¯]/u, SIGN = /[āīūṛṝḷṇṣśṭḍḥṁṅñâêîôûáéíóú]/i;
/** 2: a word that is no word (signs in the middle, capitals out of place); 1: capitals of nothing; 0: a word; null: nothing that says */
const junk = (t) => {
  if (/https?:|www\.|@\w+\.\w|\.(?:com|org|net)\b/i.test(t)) return 0;
  const w = t.replace(/^[#*_«»“”"'‘’(\[¿¡.,;:!?|–—-]+|[*_«»“”"'‘’)\].,;:!?|–—-]+$/g, "");
  if (!w || /^\[?[\d.,:–/-]+\)?$/.test(w)) return null;
  if (WEIRD.test(w)) return 2;
  const parts = w.split(/[-–—/'’.,:;()\[\]“”"‘…]+/).map((x) => x.replace(/[^\p{L}\p{M}]/gu, "")).filter(Boolean).map((l) => {
    const known = c.has(l.toLowerCase()) > 2;
    if (/\p{Ll}\p{Lu}/u.test(l)) return (known && l.length > 3) || /^(?:Mc|Mac|De|La)\p{Lu}\p{Ll}+$/u.test(l) ? 0 : 2;
    if (/^\p{Lu}{2,}$/u.test(l)) return (known && l.length > 2) || SIGN.test(l) || /^[ivxlcdm]+$/i.test(l) ? 0 : 1;
    return l.length < 3 ? null : 0;
  }).filter((x) => x !== null);
  return parts.length ? Math.max(...parts) : null;
};
/** a line without its letters of nothing; "" if it was all of them */
export function line(whole) {
  // («I8I bhāla khāoyā»: the number of the verse, in Bengali, before the verse in our letters)
  const s = whole.replace(/^(?:\S{1,8}\s){0,3}?[IA][\dtSNJE¿²⁰⁹]{1,3}[IA]\s+(?=[“"‘’']?\p{Ll})/u, "");
  const t = s.split(/\s+/).filter(Boolean), k = t.map(junk), strong = k.filter((x) => x === 2).length, bad = strong + k.filter((x) => x === 1).length, good = k.filter((x) => x === 0).length;
  if (!strong && !(bad > 2 && !good)) return s;
  if (!good || (bad > 1 && bad / (bad + good) > 0.55)) return "";
  // («fAE RaTI A, SA TI g&AA3⁄4 | nija śuddha-sādhana, āra …»: only its beginning, or only its end)
  let i, b = 0, g = 0, cut = 0;
  for (i = 0; i < t.length; i++) { if (k[i] > 0) b++, b > 1 && b / (b + g) > 0.65 && (cut = i + 1); else if (k[i] === 0) g++; if (g > b + 2) break; }
  if (cut) { while (cut < t.length && ((k[cut] === null && !/[a-zāīūṛ]{2}/.test(t[cut])) || /^[|IN\d¿²⁰⁹]+$/.test(t[cut]))) cut++; return line(t.slice(cut).join(" ")); }
  let end = t.length; b = g = 0;
  for (i = t.length - 1; i >= 0; i--) { if (k[i] > 0) b++, b > 1 && b / (b + g) > 0.65 && (end = i); else if (k[i] === 0) g++; if (g > b + 2) break; }
  return end < t.length ? t.slice(0, end).join(" ") : s;
}
/** «identifcadas», «fauta», «defende»: the letter that is one with the «f» in the font and does not come out */
const joined = (s) => s.replace(/[\p{L}\p{M}]*f[\p{L}\p{M}]+/gu, (w) => { const l = w.toLowerCase(); if (c.has(l) > 2) return w; for (const x of ["fi", "fl", "ffi", "ffl"]) { const n = w.replace(/f(?!.*f)/, x); if (c.has(n.toLowerCase()) > 2) return n; } return w; });
// what each font has of its own, seen in its pages: the opening «¡» and the apostrophe of the Veṇu-gītā; «a’» for «ā» in the Īśāvāsya
// The Clay Sanskrit Library: its marks come out beside their letter («Duāradarsāi naāma gr.dhro bruāte», «mitr’AaômaātyaAsuhr.d»); only in the lines in Sanskrit
const DOT = { t: "ṭ", d: "ḍ", n: "ṇ", r: "ṛ", s: "ṣ", h: "ḥ", m: "ṁ", l: "ḷ" };
const clay = (s) => s.split("\n").map((l) => ((l.match(/[aiu]ā|āi|āī|ás|aii|[tdnrs]\.[a-zāīū]|[a-zāīū.]A[a-z]|’A?[ao][ôi]/g) ?? []).length < 2 ? l : l.replace(/(?<=[\p{Ll}.’”])A(?=\p{Ll}|\s*$)/gu, "-").replace(/ás/g, "ś").replace(/a?āá/g, "ā").replace(/aii/g, "âi").replace(/aô|(?<=’-?)ai/g, "â").replace(/oô|(?<=’-?)oi/g, "ô").replace(/uô|(?<=’-?)ui/g, "û").replace(/aā/g, "ā").replace(/uā/g, "ū").replace(/ā[iī]/g, "ī")
  .replace(/([tdnrshml])\.(?=\p{Ll}|[.,;:!?)’-]|\s*$|\s\p{Ll})/gu, (_, x) => DOT[x]).replace(/n([ṅñ])/g, "$1"))).join("\n");
/** «diFFerence», «FIll» */
const ligature = (s) => s.replace(/(^|[.?!:‘“]\s*)?(\p{L}*F[FIL]\p{L}*)/gmu, (a, before, w) => (/\p{Ll}/u.test(w) && c.has(w.toLowerCase()) > 1 ? (before ?? "") + (before !== undefined && /^\p{Lu}/u.test(w) ? w[0] + w.slice(1).toLowerCase() : w.toLowerCase()) : a));
/** the word for word with a hyphen («haya-is kabhu nāhi-never»), with a dash, as in the other books: it is not taken for a verse */
const eng = new Map(); // (how many times each word is in the translations of the book)
const glossed = (all, b) => {
  const paras = all.split(/\n{2,}/);
  if (!eng.size) for (const p of b.sections.flatMap((s) => s.text.split(/\n{2,}/))) if ((p.match(/\b(?:the|of|and|to|is|in|he|his|by|with|that)\b/g) ?? []).length > 1 && (p.match(/\p{L}-\p{L}/gu) ?? []).length < 3 && !p.includes("[")) for (const w of p.toLowerCase().match(/[a-z]+/g) ?? []) eng.set(w, (eng.get(w) ?? 0) + 1);
  const isE = (w) => /^[A-Za-z]+$/.test(w) && (eng.get(w.toLowerCase()) ?? 0) > 1;
  return paras.map((p) => {
    if (/^:::/.test(p)) return p;
    const q = p.replace(/([\p{L}\p{M}’']+)- ?(\[?)([\p{L}’']+)(?!-)/gu, (a, x, o, y) => (isE(y) && !(isE(x) && !/[āīūṛṣṇṭḍḥṁṅñ]/.test(x)) || (o && isE(y)) ? `${x}—${o}${y}` : a));
    return (q.match(/—/g) ?? []).length > 1 ? q : p;
  }).join("\n\n");
};
const OWN = {
  6866: glossed, 6903: glossed,
  6842: (s) => clay(ligature(s)), 6917: (s) => clay(ligature(s)),
  6914: (s) => joined(s.replace(/(^|[\s—(“"«])m(?=\p{Lu})/gmu, "$1¡").replace(/¶/g, "’")),
  6858: (s) => s.replace(/jn[’'](?=a)/g, "jñ").replace(/([bcdghjklmnprstvy])[’']a/g, "$1ī").replace(/([tdnrsh])\.(?=[a-zāīū])/g, (_, x) => ({ t: "ṭ", d: "ḍ", n: "ṇ", r: "ṛ", s: "ṣ", h: "ḥ" })[x]).replace(/([aiu])[’'](?=\p{Ll})(?!(?:s|re|ll|ve|d|t|m)\b)/gu, (_, v) => ({ a: "ā", i: "ī", u: "ū" })[v]).replace(/[’'](Isa|isa)/g, (_, w) => (w[0] === "I" ? "Īśa" : "īśa")),
};
/** a title set in small capitals comes out as «PrapañcĀtĪta», «THe», «STOTRa»; and with the number of its note at the end («Love8») */
const N = { FIRST: "One", SECOND: "Two", THIRD: "Three", FOURTH: "Four", FIFTH: "Five", SIXTH: "Six", SEVENTH: "Seven" };
const title = (h) => h.replace(/(\p{L}{3})\d{1,2}(?=$| \()/u, "$1").replace(/^SUMMARY OF THE (\w+) CHAPTER/, (a, n) => (N[n] ? `Chapter ${N[n]}` : a)).replace(/[\p{L}\p{M}]{2,}/gu, (w) => {
  const up = (w.match(/\p{Lu}/gu) ?? []).length; if (!/\p{Lu}/u.test(w.slice(1)) || up === w.length || /^(?:Mc|Mac|De|La)\p{Lu}\p{Ll}+$/u.test(w)) return w;
  return up > w.length / 2 && w.length > 3 ? w.toUpperCase() : (/^\p{Lu}/u.test(w) ? w[0] : w[0].toLowerCase()) + w.slice(1).toLowerCase();
});
const size = (s) => s.text.length;
for (const f of fs.readdirSync(from).filter((f) => /^\d+\.json$/.test(f) && (!ids || ids.split(",").includes(f.slice(0, -5))))) {
  const b = JSON.parse(fs.readFileSync(`${from}/${f}`, "utf8")), out = [], gone = [];
  eng.clear();
  let carry = "";
  for (const s of b.sections) {
    const text = (OWN[b.id] ?? ((x) => x))(s.text, b).replace(/\u00ad\s?/g, "").split("\n").map((l) => { if (/^:::/.test(l) || !l.trim()) return l; const now = line(l); if (now !== l) gone.push(`${l.slice(0, 110)}  →  ${now.slice(0, 60)}`); return now; }).join("\n")
      .replace(/^::: verse\n(?:\s*\n)*:::$/gm, "").replace(/(?:^\[…\]\n*){2,}/gm, "[…]\n\n").replace(/\n{3,}/g, "\n\n").trim();
    const h = title(s.heading ?? "").replace(/^…(?: \(\d+\))?$/, "").trim(), bad = h && line(h) === "";
    const kept = bad ? "" : h, last = out.at(-1);
    // a cover, a title alone, a list of three words: with what comes next
    if (text.length < 160 && !/^(?:pp?\.|chapter|capítulo)/i.test(kept)) { if (!out.length) { carry += `${kept ? `**${kept}**\n\n` : ""}${text}\n\n`; continue; } if (text || kept) last.text += `\n\n${kept && !/\(\d+\)$/.test(kept) ? `**${kept}**\n\n` : ""}${text}`; continue; }
    if (!kept && last && size(last) + text.length < 21000) { last.text += `\n\n${text}`; continue; }
    out.push({ heading: kept || (out.length ? `${last.heading.replace(/ \(\d+\)$/, "")} (${+(last.heading.match(/ \((\d+)\)$/)?.[1] ?? 1) + 1})` : b.title.replace(/ · \d+$/, "").replace(/\.pdf\b/i, "").trim()), text: `${out.length ? "" : carry}${text}`.trim() });
  }
  if (!out.length) out.push({ heading: b.title, text: carry.trim() });
  for (const s of out) s.text = s.text.replace(/\n{3,}/g, "\n\n").trim();
  fs.writeFileSync(`${to}/${f}`, JSON.stringify({ ...b, sections: out.filter((s) => s.text) }, null, 1));
  const n = (x) => x.reduce((a, s) => a + size(s), 0);
  console.log(`#${b.id} «${b.title.slice(0, 50)}»: ${b.sections.length} → ${out.length} secciones, ${n(b.sections)} → ${n(out)} letras, ${gone.length} renglones`);
  if (process.argv.includes("--ver")) for (const x of gone.filter((_, i) => i % Math.ceil(gone.length / 12) === 0)) console.log("     " + x);
}
