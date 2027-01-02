// The printed issues of Rays of The Harmonist, which the app had by pages or under broken titles, divided by their articles (rays-indice.txt), with the
// pages of the PDF. The text is the one that the app has: only its divisions change, and the lines at the foot of the pages go.   (1-1-2027)
//   node rays-parte.mjs <biodata.db> <out folder> [--ids=6041,…] [--ver]      --ver: how each article begins, and how the one before it ends
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { columns, paragraphs } from "./descifra.mjs";
import { shape } from "./forma.mjs";
import { corrector } from "./letras.mjs";

const [file, out] = process.argv.slice(2), o = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3), SEE = process.argv.includes("--ver");
const ids = o("ids")?.split(",").map(Number), TALLER = "O:/Gaudiya Vaisnavas DB/Taller de libros", LIB = "O:/Gaudiya Vaisnavas DB/Biblioteca/Whisper Library/Rays of The Harmonist Team";
const fold = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** the words of a text that are read alike in any reading, with the place where each begins */
function words(s) {
  const l = [];
  for (const m of s.matchAll(/[\p{L}\p{M}]+/gu)) { const w = fold(m[0]); if (/^[a-z]{3,}$/.test(w)) l.push([w, m.index]); }
  return l;
}
export function rays(text = fs.readFileSync(new URL("rays-indice.txt", import.meta.url), "utf8")) {
  return text.split(/^## /m).slice(1).map((b) => {
    const [head, ...l] = b.split(/\r?\n/), [id, no, when, date, about = ""] = head.split("|").map((x) => x.trim());
    return { id: +id, title: [`Rays of The Harmonist ${no}`, when, about].filter(Boolean).join(" · "), date, articles: l.reduce((a, x) => {
      // «24^ Title»: it begins at the head of its page, though the title is lower down; «> was => is»: a slip of the reading in the article above
      const m = /^(\d+)(\^?) (.+?)(?: \| (.+))?$/.exec(x.trim()), fix = /^> (.+?) =>(?: (.*))?$/.exec(x.trim());
      if (fix) (a.at(-1).fix ??= []).push([fix[1], (fix[2] ?? "").replaceAll("¶", "\n\n")]); else if (m) a.push({ page: +m[1], top: !!m[2], title: m[3], at: m[4] });
      return a;
    }, []) };
  });
}
/** the text of each page of its PDF, only to know where the pages begin */
function pagesOf(id, pdf, n) {
  const dir = path.join(TALLER, "paginas", String(id));
  if (fs.existsSync(dir)) return Array.from({ length: n }, (_, k) => { const f = path.join(dir, `${String(k + 1).padStart(5, "0")}.json`); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")).words.map((w) => w[4]).join(" ") : ""; });
  return execFileSync("pdftotext", ["-enc", "UTF-8", pdf, "-"], { encoding: "utf8", maxBuffer: 1e9 }).split("\f").slice(0, n);
}
const FOOT = /^\W*\d*\W*(?:k[aā]rt+ika|summer|winter|gaura-p[uū]r\S+) 20\d\d\W*\d*\W*$|^\W*(?:\d{1,3}\W*)?r ?a ?y ?s ?o ?f ?t ?h ?e ?h ?a ?r ?m ?o ?n ?i ?s ?t\W*(?:v ?o ?l ?\.? ?[ivx]+\W*n ?o ?\.? ?[ivx]+)?\W*(?:\d{1,3})?\W*$|^\W*(?:summer|winter) 200\d\W*\d*\W*$/i;
/** without the line at the top or at the foot of a scanned page, which was read with the text: «12 Rays of The Harmonist Vol. 1 No. 2 Second Ray #8 Vaiṣṇava Songs» */
const unhead = (l) => l.replace(/^(?:[^\p{L}\d]*[\p{L}\d|]{1,3}[^\p{L}\d]+)?R[aā]y\S{0,2} \S{1,2} The Har\S+:? Vol\S*:? ?\S{1,2}:? (?:No|Na)\S*(?: ?\S{1,2}(?= |$))?\s*/iu, "").replace(/^(?:[^\p{L}\d]*[\p{L}\d|]{1,3}[^\p{L}\d]+)?(?:First|Second|Sētrná|Third|Fourth|Fifth|Sixth|Sirth|second) (?:KR)?R?[aā]y(?!\p{L})[^\p{L}]*(?:(?!Śr)\S{1,3} )?(?:Editorial|Publications|Forum|Guru-Paramparā|Guru-tattva|The Mission|His Writings|The Six Gosvām\S*|Govardhana|Parikramā|Va[iī]\S{2,7}[as]{1,3}(?: Songs| Forum| Personalities)?|\S{2,3} \S{2,3} (?:Gaura-Ni\S+|R\S+-K\S+))?[^\p{L}\d]*/iu, "");
/** where each page begins in the text: the first of its groups of three words that are only once in it, and near the others of the page */
function starts(all, pages) {
  const W = words(all), at = new Map();
  for (let i = 0; i + 2 < W.length; i++) { const k = `${W[i][0]} ${W[i + 1][0]} ${W[i + 2][0]}`; at.set(k, at.has(k) ? -1 : W[i][1]); }
  return pages.map((t) => {
    const w = words(t), hit = [];
    for (let i = 0; i + 2 < w.length; i++) { const p = at.get(`${w[i][0]} ${w[i + 1][0]} ${w[i + 2][0]}`); if (p >= 0) hit.push(p); }
    if (hit.length < 4) return null;
    hit.sort((a, b) => a - b);
    const mid = hit[hit.length >> 1];
    let a = hit.length >> 1, b = a;
    while (a > 0 && hit[a] - hit[a - 1] < 900) a--;
    while (b < hit.length - 1 && hit[b + 1] - hit[b] < 900) b++;
    return { from: hit[a], to: hit[b], mid, n: b - a + 1 };
  });
}
/** The quotes, the apostrophes and the dashes that the text of the app lost («ones duty», «thisAre»), from a reading of the PDF whose capitals cannot
 *  be trusted (rays/mal/<id>.json): word by word, where three in a row are the same. */
function lend(text, pages) {
  const low = (w) => fold(w).replace(/[^a-z]/g, ""), B = pages.flatMap((p) => p.words.map((w) => w[4])).map((w) => [w, low(w)]).filter((w) => w[1]), A = [...text.matchAll(/\S+/g)].map((m) => [m[0], low(m[0]), m.index]).filter((w) => w[1]);
  const at = new Map(), to = new Map(); let n = 0;
  for (let j = 0; j + 2 < B.length; j++) { const k = B[j][1] + " " + B[j + 1][1] + " " + B[j + 2][1]; at.set(k, at.has(k) ? -1 : j); }
  for (let i = 0; i + 2 < A.length; i++) { const j = at.get(A[i][1] + " " + A[i + 1][1] + " " + A[i + 2][1]); if (j >= 0) for (const d of [0, 1, 2]) to.set(i + d, j + d); }
  let out = "", last = 0;
  A.forEach(([w, , p], i) => {
    const j = to.get(i); let is = w;
    if (j !== undefined && /[“”‘’—–]/.test(B[j][0]) && !/[“”‘’—–]/.test(w)) {
      // (the letters are those of the app, and only the signs are borrowed)
      const L = [...w.normalize("NFC")], R = [...B[j][0].normalize("NFC")]; let k = 0, x = "";
      for (const c of R) if (/[\p{L}\p{M}\p{N}]/u.test(c)) { while (k < L.length && !/[\p{L}\p{M}\p{N}]/u.test(L[k])) k++; x += L[k++] ?? ""; } else if (/[“”‘’—–]/.test(c)) x += c; else if (L[k] === c) { x += c; k++; } else if (!/[;:?<>=\\_&2]/.test(c)) x += c;
      x = x.replace(/(?<=[\p{L}\p{M}])“(?=\p{L})/gu, " “").replace(/(?<=[.,!?])“$/u, "”").replace(/“$/u, (/[.,;:!?)]+$/.exec(w)?.[0] ?? "") + "”");
      if (low(x) === low(w)) (is = x), n++;
    }
    out += text.slice(last, p) + is; last = p + w.length;
  });
  console.log(`   ${n} palabras con sus comillas o guiones`);
  return out + text.slice(last);
}
/** how alike two titles are: the pairs of letters that are in both */
function like(a, b) {
  const two = (s) => { const t = fold(s).replace(/[^a-z]/g, ""), m = new Map(); for (let i = 0; i + 1 < t.length; i++) m.set(t.slice(i, i + 2), (m.get(t.slice(i, i + 2)) ?? 0) + 1); return m; };
  const A = two(a), B = two(b); let n = 0, x = 0, y = 0;
  for (const v of A.values()) x += v; for (const v of B.values()) y += v;
  for (const [k, v] of A) n += Math.min(v, B.get(k) ?? 0);
  return 2 * n / Math.max(1, x + y);
}

// ---- the issues whose PDF has real letters (rays-lee.mjs): by pages, and by the place of the title in its page

const NAMES = ["oṁ viṣṇupāda aṣṭottara-śata", "oṁ viṣṇupāda aṣṭottara-śata Śrī", "Śrī Śrīmad Bhaktivedānta Nārāyaṇa Gosvāmī Mahārāja", "Śrī Śrīmad Bhaktivedānta Nārāyaṇa Mahārāja", "Śrī Śrīmad Bhaktivedānta Vāmana Gosvāmī Mahārāja", "Śrī Śrīmad Bhaktivedānta Vāmana Mahārāja", "Śrī Śrīmad Bhaktivedānta Trivikrama Gosvāmī Mahārāja", "Śrī Śrīmad Bhaktivedānta Trivikrama Mahārāja", "Śrī Śrīmad Bhaktivedānta Svāmī Mahārāja", "Śrī Śrīmad Bhakti Prajñāna Keśava Gosvāmī Mahārāja", "Śrī Śrīmad Bhakti Rakṣaka Śrīdhara Gosvāmī Mahārāja", "Śrī Śrīmad Bhakti Pramoda Purī Gosvāmī Mahārāja", "Śrī Śrīmad Bhakti Kumuda Santa Gosvāmī Mahārāja",
  "Śrī Śrīmad Bhakti Dayita Mādhava Gosvāmī Mahārāja", "Śrī Śrīmad Bhakti Śrīrūpa Siddhāntī Gosvāmī Mahārāja", "Śrī Śrīmad Bhaktisiddhānta Sarasvatī Ṭhākura Prabhupāda", "Śrīla Bhaktisiddhānta Sarasvatī Ṭhākura Prabhupāda", "Śrīla Bhaktisiddhānta Sarasvatī Ṭhākura", "Śrīla Saccidānanda Bhaktivinoda Ṭhākura", "Śrīla Bhaktivinoda Ṭhākura", "Śrīla Viśvanātha Cakravartī Ṭhākura", "Śrīla Raghunātha dāsa Gosvāmī", "Śrīla Rūpa Gosvāmī", "Śrīla Prabodhānanda Sarasvatī", "Śrī Bilvamaṅgala Ṭhākura", "the disciples of Śrīla Bhaktisiddhānta Sarasvatī Ṭhākura Prabhupāda"];
const bare = (s) => fold(s).replace(/[^a-z]/g, "");
/** a name written in the letters of a title, which lose their signs: «Sri Srimad Bhaktivedanta Narayan.a» */
const named = (s) => { const b = bare(s), by = /^by/.test(b) && !NAMES.some((n) => bare(n) === b), n = NAMES.find((x) => bare(x) === (by ? b.slice(2) : b)); return n ? (by ? "by " : "") + n : s; };
/** letters that stayed with the signs of the old fonts of the Gauḍīya presses («Kåñëa»), with the slips that they give («Iré», of «Çré») */
const BAL = { ä: "ā", Ä: "Ā", å: "ṛ", Å: "Ṛ", é: "ī", É: "Ī", ü: "ū", Ü: "Ū", ì: "ṅ", Ì: "Ṅ", ï: "ñ", Ï: "Ñ", ö: "ṭ", Ö: "Ṭ", ò: "ḍ", Ò: "Ḍ", ë: "ṇ", Ë: "Ṇ", ç: "ś", Ç: "Ś", ñ: "ṣ", Ñ: "Ṣ", à: "ṁ", À: "Ṁ", ù: "ḥ", Ù: "Ḥ" };
const FREN = /^(?:caf[eé]|clich[eé]|proté?g[eé]e?|fianc[eé]e?|na[iï]ve|façade|r[eé]sum[eé]|blas[eé]|d[eé]cor|voilà|élite|expos[eé])s?$/i;
const balaram = (s) => s.replace(/[\p{L}\p{M}]+/gu, (w) => (FREN.test(w) || !/[äåéüìïöòëçñàùÄÅÉÜÌÏÖÒËÇÑÀÙ]/.test(w) ? w : w.replace(/ñ(?=[cj])|(?<=j)ñ/g, "\u0001").replace(/^I(?=ré)/, "Ś").replace(/[äåéüìïöòëçñàùÄÅÉÜÌÏÖÒËÇÑÀÙ]/g, (c) => BAL[c]).replace(/\u0001/g, "ñ")))
  .replace(/\bIr(?=ī(?:la|mad|mān|pād|mat|\b))/gu, "Śr").replace(/(?<![\p{L}])(?:Ira (?=Kṛṣṇa|Kāñṇa)|Āra (?=\p{Lu}))/gu, "Śrī ").replace(/(?<![\p{L}])Āra(?=pāda)|Śrīī(?!\p{L})/gu, "Śrī").replace(/(?<![\p{L}])S(?=\p{Lu}\p{Ll}{2})|(?<![\p{L}])p(?=uddo )/gu, "“").replace(/Kāṣṇa|Kāñṇa|Krsna|Kṛsṇa|Kāṣṇa/g, "Kṛṣṇa").replace(/kāṣṇa|kāñṇa|kṛsṇa/g, "kṛṣṇa").replace(/KĀÑṆA|KĀṢṆA/g, "KṚṢṆA");
/** the part of the pairs of letters of a that are in b */
function inside(a, b) {
  const two = (s) => { const t = bare(s), m = new Map(); for (let i = 0; i + 1 < t.length; i++) m.set(t.slice(i, i + 2), (m.get(t.slice(i, i + 2)) ?? 0) + 1); return m; };
  const A = two(a), B = two(b); let n = 0, x = 0;
  for (const [k, v] of A) (x += v), (n += Math.min(v, B.get(k) ?? 0));
  return x ? n / x : 0;
}
const linesOf = (p) => { const m = new Map(); for (const w of p.words) m.get(w[6])?.push(w) ?? m.set(w[6], [w]); return [...m.values()].map((w) => ({ w, line: w[0][6], text: w.map((x) => x[4]).join(" "), h: Math.max(...w.map((x) => x[3])), y: w[0][1] })); };
const JUNK = /^(?:photos? ?(?:©|by|courtesy)|©|\(?©|Continued on page|R ?A ?Y ?S ?O ?F|Centennial Year\W*$|(?:summer|winter) 200\d)/i;
/** the article k of an issue: where its title is in its page, if there is text before it */
function places(r, pages, notes) {
  return r.articles.map((a) => {
    const L = linesOf(pages[a.page - 1]), text = a.at ?? a.title;
    let best = { s: a.at ? 0.5 : 0.58 };
    const hs = L.filter((l) => l.text.length > 30).map((l) => l.h).sort((x, y) => x - y), plain = (hs[hs.length >> 1] ?? 7.5) * 1.12;
    for (let i = 0; i < L.length; i++) for (let m = 1; m < 5 && i + m <= L.length; m++) {
      const t = L.slice(i, i + m).map((l) => l.text).join(" ");
      if (t.length > text.length * 2.2 + 12) break;
      const s = a.at ? (bare(t).startsWith(bare(a.at).slice(0, 40)) ? 1 - m / 100 : 0) : like(text, t);
      // (a line of the text that says almost the same is not the title)
      if (!a.at && s < 0.85 && L.slice(i, i + m).every((l) => l.h <= plain) && t !== t.toUpperCase()) continue;
      if (s > best.s) best = { s, i, m };
    }
    const before = best.m ? L.slice(0, best.i).filter((l) => l.text.length > 24).length : 0;
    if (!best.m) notes.push(`${a.page} «${a.title}»: no veo el título`);
    // (above everything that was read before it: the title of the page, at one side of its head)
    const first = best.m && L.slice(0, best.i).every((l) => l.y > L[best.i].y - 6 || l.text.length < 25);
    return { ...a, from: before > 3 && !first && !a.top ? L[best.i].line : null, skip: new Set(best.m && !a.at ? L.slice(best.i, best.i + best.m).filter((l) => !a.top || l.h > plain).map((l) => l.line) : []), before };
  });
}
/** No. 26 has a letter whose signs are 29 places lower («0ahārāMa» is Mahārāja, «%haNWLvLQRGa» Bhaktivinoda), and only some were recognised by their shape. */
const WHOLE = { "Nṛṣṇa-nāPa": "kṛṣṇa-nāma", "%haNWLvLQRGa": "Bhaktivinoda", "̋hāNXUa": "Ṭhākura", "ĜUaOa": "Śrīla", "&RQWULEXWLRQ": "Contribution", RI: "of", "0O51I1G": "Morning", S3EECH: "Speech", EVE1I1G: "Evening",
  "aWĝrīOa%haNWLYLnRdaΝhāNXra¶s6aPādhL": "at Śrīla Bhaktivinoda Ṭhākura’s Samādhi", "6Yānanda-sXNhada-NXxMa±GRdrXPa": "Svānanda-sukhada-kuñja, Godruma", "sādhaNa-MīYa¶s": "sādhaka-jīva’s", EhaMana: "bhajana", "WṛṇādaSLsXnīFHna": "tṛṇād api sunīcena",
  "JīYa-dayā": "jīva-dayā", "NanLṣṭha": "kaniṣṭha", "YaLṣṇaYa-": "vaiṣṇava-", "śXddha": "śuddha", ">absolutely": "[absolutely", "pure@": "pure]", "ESiddhi-lālaSāF": "“Siddhi-lālasā”", inRuence: "influence", reMect: "reflect", "Mxāna": "jñāna", "3raMxāna": "Prajñāna", saiṣṇava: "Vaiṣṇava", "1adadvīpa-dhāma": "Navadvīpa-dhāma", "ŚrīlaSaccidhnanda": "Śrīla Saccidānanda", "BhaktivinodaTH.hkura": "Bhaktivinoda Ṭhākura", ConMugal: "Conjugal", "mahāManas": "mahājanas" };
const MORE = [[/^\S*%haNW\S*PādhL/u, "at Śrīla Bhaktivinoda Ṭhākura’s Samādhi,"], [/^6Y\S*GRdr\S*/u, "Svānanda-sukhada-kuñja, Godruma"], [/^aW\S*DHY\S*/u, "at Śrī Devānanda Gauḍīya Maṭha, Navadvīpa"], [/^Wṛ\S*FHna/u, "tṛṇād api sunīcena"], [/^Ey(?=\p{Lu})/u, "by "], [/^\(?PāWsar\S*/u, "(mātsarya)"], [/^S\S*yaM\S*Ya/u, "prāya-jīva"], [/^doesN/u, "doesn"], [/^±$/u, "–"], [/^(Vienn|Austri)A/u, "$1a"], [/^wAles/u, "Wales"]];
const shifted = (s) => MORE.reduce((x, [a, b]) => x.replace(a, b), s).replace(/[^\s“”(\[]+/gu, (w) => {
  const m = /^(.*?)([.,;:!?’”)]*)$/u.exec(w); if (WHOLE[m[1]]) return WHOLE[m[1]] + m[2];
  return w.replace(/۞/g, "ty").replace(/۹/g, "ḥ").replace(/Ɵ/g, "ti").replace(/Į/g, "fi").replace(/(?<=[iI])’(?=erent|er|icult|ic)/gu, "ff").replace(/(?<=\p{Ll})Ṭ/gu, "ṭ")
    .replace(/(?<=\p{L})3(?=[jc])/gu, "ñ").replace(/(?<!\d)0(?=\p{Ll})/gu, "M").replace(/(?<!\d)1(?=\p{Ll}(?!h\b))/gu, "N").replace(/(?<!\d)3(?=\p{Ll})/gu, "P").replace(/(?<!\d)5(?=\p{Ll})/gu, "R").replace(/^8(?=r)/u, "U").replace(/^,(?=\p{Ll}|’)/u, "H").replace(/^3(?=\p{Lu})/u, "“")
    .replace(/(?<=\p{Ll}-?)M(?=\p{Ll})|^M(?=īv)/gu, "j").replace(/(?<=\p{Ll}-?)O(?=\p{Ll})/gu, "l").replace(/(?<=\p{Ll})T(?=u)|^T(?=ual)/gu, "q");
});
/** small capitals, read as capitals here and there: «ExcEllEncE», «quESTION», «darŚana», «MAHāPRABHu» */
const evenly = (s, has) => s.replace(/(?<![\p{L}\p{M}])[SŠNÉ]Ś(?=r)/gu, "Ś").replace(/(?<![\p{L}\p{M}])i(?=The(?!\p{L}))/gu, "‘").replace(/(?<![\p{L}\p{M}])(Rādhā|Śrīmad)(?=Dāmodara|Mādhava|Kṛṣṇa|Bhāgavatam)/gu, "$1-").replace(/(?<=\p{Ll}\p{M}*)(?=(?:Śrī(?:la|mad|pāda)?|Ṭhākura|Prabhupāda)(?!\p{L}))/gu, " ")
  .replace(/(?<![\p{L}\p{M}.@/-])[\p{L}\p{M}]{3,}(?![\p{M}.]\p{L}|@)/gu, (w) => {
  const up = (w.match(/\p{Lu}/gu) ?? []).length, low = (w.match(/\p{Ll}/gu) ?? []).length;
  if (!up || !low || /^\p{Lu}[\p{Ll}\p{M}]+$/u.test(w)) return w;
  if (up > 2 && w.replace(/[āīūṛṝḷṅñṭḍṇśṣṁḥu]/gu, "").toUpperCase() === w.replace(/[āīūṛṝḷṅñṭḍṇśṣṁḥu]/gu, "")) return w.toUpperCase();
  if (/^\p{L}\p{Ll}*[ĀĪŪṚṄÑṬḌṆŚṢṀḤ][\p{Ll}]*$/u.test(w)) return w[0] + w.slice(1).toLowerCase();
  return has(w.toLowerCase()) > 20 ? (/^\p{Lu}/u.test(w) ? w[0] : w[0].toLowerCase()) + w.slice(1).toLowerCase() : w;
});
const SMALL = new Set("the of and is to in that for from by our this with a must we be it are as on not which his all at or if he was were".split(" "));
/** «Theeternalformofthe ācāryadevaiscomposedof»: a letter whose spaces are too narrow. A word is divided only into known words, with one of the small ones among them. */
function unstick(s, has) {
  const many = (s.match(/[\p{L}\p{M}]{16,}/gu) ?? []).some((w) => cutUp(w, has));
  return many ? s.replace(/[\p{L}\p{M}]{5,}/gu, (w) => cutUp(w, has)?.join(" ") ?? w) : s;
}
function cutUp(w, has) {
  if (has(w.toLowerCase()) > 3) return null;
  const c = [...w], best = [{ s: 0, p: [] }];
  for (let i = 1; i <= c.length; i++) for (let k = Math.max(0, i - 18); k < i; k++) {
    const x = c.slice(k, i).join(""), n = x.length === 1 && !/^[aAI]$/.test(x) ? 0 : x.length === 2 && !SMALL.has(x.toLowerCase()) ? 0 : has(x.toLowerCase());
    if (!best[k] || n < 20) continue;
    const s = best[k].s + Math.log10(n) - 7.5; if (!best[i] || s > best[i].s) best[i] = { s, p: [...best[k].p, x] };
  }
  const p = best[c.length]?.p;
  return p && p.length > 1 && p.some((x) => SMALL.has(x.toLowerCase())) ? p : null;
}
/** Two columns that were read as one line («…the prominent. Why?»): the space between them is always wider than the one of the words, and it is in
 *  the same place in several lines. The page is then put in order again, a column after another. */
function unmix(p) {
  const L = linesOf(p), wide = [], begins = L.map((l) => l.w[0][0]);
  for (const l of L) if (!/h ?a ?r ?m ?o ?n ?i ?s ?t/i.test(l.text) || l.text.length > 70) for (let i = 1; i < l.w.length; i++) { const gap = l.w[i][0] - l.w[i - 1][0] - l.w[i - 1][2]; if (gap > Math.max(9.5, l.h * 1.25)) wide.push({ l, i, x: l.w[i][0] }); }
  const near = (x) => wide.filter((g) => Math.abs(g.x - x) < 2).length, cut = wide.filter((g) => near(g.x) >= 3 || (near(g.x) + begins.filter((b) => Math.abs(b - g.x) < 2).length >= 5));
  if (!cut.length) return p;
  const pieces = L.flatMap((l) => { const at = cut.filter((g) => g.l === l).map((g) => g.i).sort((a, b) => a - b), out = []; let a = 0; for (const i of [...at, l.w.length]) (out.push(l.w.slice(a, i)), (a = i)); return out; });
  const mid = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
  const lines = pieces.map((w) => { const h = mid(w.map((x) => x[3])), s = h / 0.72; return { l: [], words: w, s, y: mid(w.map((x) => x[1])) + h, x0: w[0][0], x1: Math.max(...w.map((x) => x[0] + x[2])), text: w.map((x) => x[4]).join(" ") }; });
  // (and one line that was read in two pieces)
  lines.sort((a, b) => a.y - b.y || a.x0 - b.x0);
  for (let i = lines.length - 1; i > 0; i--) for (let k = i - 1; k >= 0 && lines[i].y - lines[k].y < 1.5; k--) { const a = lines[k], b = lines[i]; if (b.x0 > a.x1 - 1 && b.x0 - a.x1 < 9 && Math.abs(a.s - b.s) < 1.5) { a.words = [...a.words, ...b.words]; a.x1 = b.x1; a.text += " " + b.text; lines.splice(i, 1); break; } }
  const words = []; let n = 0;
  paragraphs(columns(lines, p.size)).forEach((q, par) => q.forEach((l) => { for (const w of l.words) words.push([...w.slice(0, 6), n, par]); n++; }));
  mixed.push(`${p.page} (${cut.length})`);
  return { ...p, words };
}
const mixed = [];
function byPages(r, pages, has, n) {
  if (r.id === 6041) pages = pages.map((p) => ({ ...p, words: p.words.map((w) => [...w.slice(0, 4), shifted(w[4]), ...w.slice(5)]) }));
  pages = pages.map(unmix);
  const notes = [], letters = [], at = places(r, pages, notes), body = 0.72 * 10, out = [];
  const main = at.filter((a) => !a.title.startsWith("+ "));
  const text = (a, next) => {
    const last = next ? (next.from !== null ? next.page : next.page - 1) : n, take = [];
    for (let p = a.page; p <= Math.max(last, a.page); p++) {
      const P = pages[p - 1], drop = new Set(p === a.page ? a.skip : []);
      // (a title in two places, or over two pages: its big letters)
      if (p <= a.page + 1) for (const l of linesOf(P)) if (l.h > body * 1.5 && inside(l.text, a.title) > 0.6) drop.add(l.line);
      const order = [...new Set(P.words.map((w) => w[6]))], from = p === a.page && a.from !== null ? order.indexOf(a.from) : 0, to = next && p === next.page && next.from !== null ? order.indexOf(next.from) : 1e9;
      take.push({ ...P, words: P.words.filter((w) => { const i = order.indexOf(w[6]); return i >= from && i < to && !drop.has(w[6]); }) });
    }
    const s = shape(take, has, { exact: true });
    let ps = s.sections.map((x) => ({ heading: balaram(x.heading), text: balaram(x.text) })).flatMap((x) => [...(x.heading && !/^pp?\. |^…$/.test(x.heading) && !x.text.startsWith("## ") ? [`## ${x.heading}`] : []), ...x.text.split(/\n\n+/)]);
    ps = ps.filter((x) => x.trim() && !FOOT.test(x) && !(JUNK.test(x.replace(/^[#>* ]+/, "")) && x.length < 90) && bare(x) !== bare(a.title) && !(x.length < 70 && x === x.toUpperCase() && (x.match(/\p{L}{3,}/gu) ?? []).filter((w) => !has(w.toLowerCase())).length > 1)).map((x) => (/^#+ /.test(x) ? (x.length > 110 ? "> " + x.replace(/^#+ /, "") : "## " + named(x.replace(/^#+ /, ""))) : x.length < 90 ? named(x) : x));
    // («Ioffer my obeisances»: the big letter was a word)
    ps = ps.map((x, i) => (i < 6 ? x.replace(/^([“"‘]?)([IOA])(\p{Ll}{2,})/u, (m, q, a, b) => (has(b) > 3 && has((a + b).toLowerCase()) * 20 < has(b) ? `${q}${a} ${b}` : m)) : x));
    // («ctctc tctct»: the letters of an ornament)
    ps = ps.map((x) => unstick(x, has).replace(/(?<![\p{L}])[ct]{4,}(?![\p{L}]) ?/gu, "")).filter((x) => x.trim());
    // («nswer: Only an…», «uestion 1»: the big letter is a drawing, or was not read)
    ps = ps.map((x) => x.replace(/^(["“‘]?)(\p{Ll}{3,})(?![\p{L}\p{M}-])/u, (m, q, w) => {
      if (has(w) > 3) return m;
      const c = [..."ABCDEFGHIJKLMNOPQRSTUVWYZ"].map((l) => [l, has((l + w).toLowerCase())]).filter((z) => z[1] > 60).sort((a, b) => b[1] - a[1]);
      if (!c.length || (c[1] && c[1][1] * 8 > c[0][1])) return m;
      letters.push(c[0][0] + w); return q + c[0][0] + w;
    }));
    // (the name of who wrote it is not the title of a part)
    ps = ps.map((x, i) => (i < 4 && /^## (?:by |Śrī Śrīmad |Śrīla [^–]+(?:Ṭhākura|Gosvāmī|Prabhupāda)$|Excerpts? |Translated|Appearing|Published|Compiled|A lecture|\()/i.test(x) ? x.slice(3) : x));
    // («On the 30 of November», with its «th» in small letters on a line of its own)
    for (let i = ps.length - 1; i >= 0; i--) if (/^(?:## )?(?:th|st|nd|rd)(?: (?:th|st|nd|rd))*$/.test(ps[i])) {
      const all = ps[i].replace("## ", "").split(" ");
      for (const th of all) for (const k of [i + 1, i - 1, i + 2]) { const x = ps[k]?.replace(new RegExp(`\\b(\\d*${{ st: "1", nd: "2", rd: "3", th: "(?:[04-9]|1[1-3])" }[th]})(?= (?:of|day|century|anniversary|[A-Z]\\p{Ll}+)\\b)`, "u"), `$1${th}`); if (x && x !== ps[k]) { ps[k] = x; break; } }
      ps.splice(i, 1);
    }
    for (const [was, is] of a.fix ?? []) { const k = ps.findIndex((x) => x.includes(was)); if (k < 0) notes.push(`${a.page} «${a.title}»: no dice «${was}»`); else if (!(ps[k] = ps[k].replace(was, () => is).trim())) ps.splice(k, 1); }
    return { ps, last: Math.max(last, a.page) };
  };
  if (main[0].page > 1) out.push({ heading: main[0].page > 2 ? `Contents (pp. 1–${main[0].page - 1})` : "Cover (p. 1)", text: `**${r.title}**\n\n` + main.map((a) => `- ${a.title}`).join("\n") });
  const order = at; // (the pieces «+ Title | first words» at the end of an issue go to their article)
  order.forEach((a, k) => {
    const more = a.title.startsWith("+ "), { ps, last } = text(more ? { ...a, title: a.title.slice(2) } : a, order[k + 1]);
    // («The Harmonist’s Humble Voice», «Supreme Harmony...», before the piece that goes on: the title of the next one)
    while (/^(?:%|Continued from page.*)$/i.test(ps.at(-1) ?? "")) ps.pop();
    const goes = order[k + 1]?.title.startsWith("+ ") ? bare(order[k + 1].title.slice(2)) : null, tail = bare(ps.at(-1) ?? "");
    if (goes && ps.length > 1 && ps.at(-1).length < 80 && tail && goes.slice(0, 6) === tail.slice(0, 6) && inside(ps.at(-1), order[k + 1].title) > 0.75) ps.pop();
    if (more) { const s = out.find((x) => x.name === a.title.slice(2)); if (!s) return notes.push(`${a.page} «${a.title}»: no hay ese artículo`); s.text = s.text.replace(/\s*Continued on page \d+\.?\s*$/i, "") + (/[\p{L},;-]$/u.test(s.text) && /^\p{Ll}/u.test(ps[0] ?? "") ? " " : "\n\n") + ps.filter((x) => !/^Continued from page/i.test(x)).join("\n\n"); return; }
    out.push({ name: a.title, heading: `${a.title} (${last > a.page ? `pp. ${a.page}–${last}` : `p. ${a.page}`})`, text: ps.join("\n\n").trim() || "*(Pictures.)*" });
    if (SEE) console.log(`\n[${a.page}] ${a.title}${a.from !== null ? " (a media página)" : ""}\n   …\n   → x\n   = ${ps.slice(0, 6).join(" ⏎ ").slice(0, 230).replace(/\n/g, " / ")}  …  ${(ps.at(-1) ?? "").slice(-70).replace(/\n/g, " / ")}`);
  });
  if (mixed.length) notes.push(`columnas separadas: ${mixed.splice(0).join(", ")}`);
  if (letters.length) notes.push(`letras grandes puestas: ${letters.join(", ")}`);
  return { sections: out.map(({ heading, text }) => ({ heading, text })), notes };
}

if (file) {
  const { has } = corrector();
  const db = new DatabaseSync(file, { readOnly: true, timeout: 30000 }), J = JSON.parse(fs.readFileSync(path.join(os.tmpdir(), "rpdf.json"), "utf8"));
  if (!SEE) fs.mkdirSync(out, { recursive: true });
  for (const r of rays()) {
    if (ids && !ids.includes(r.id)) continue;
    const doc = db.prepare("SELECT source, dir, collection FROM docs WHERE id = ?").get(r.id), old = db.prepare("SELECT heading, text FROM sections WHERE doc_id = ? ORDER BY ordinal").all(r.id);
    const pdf = J[r.id].f, n = J[r.id].n, notes = [];
    let sections;
    const own = path.join(TALLER, "harmonist/rays", `${r.id}.json`), size = (l) => l.reduce((a, s) => a + s.text.length, 0);
    if (r.articles.length && fs.existsSync(own)) {
      const x = byPages(r, JSON.parse(fs.readFileSync(own, "utf8")).pages, has, n);
      sections = x.sections;
      console.log(`${r.id} ${r.title}: ${sections.length} partes, ${size(old)} → ${size(sections)} letras${x.notes.length ? "\n  ! " + x.notes.join("\n  ! ") : ""}`);
    } else if (!r.articles.length) sections = old.map((s) => ({ heading: s.heading, text: s.text }));
    else {
      // (the text in one piece; the headings are kept inside it)
      const bad = path.join(TALLER, "harmonist/rays/mal", `${r.id}.json`), signs = (t) => (fs.existsSync(bad) ? lend(t, JSON.parse(fs.readFileSync(bad, "utf8")).pages) : t);
      const all = signs(old.map((s) => (s.heading && !/^pp?\. |^…$|^l5 Vol/.test(s.heading) && !fold(s.text.slice(0, 400)).includes(fold(s.heading).slice(0, 30)) ? `## ${s.heading.replace(/ \(\d+\)$/, "")}\n\n` : "") + s.text.trim()).join("\n\n")
        .split(/\n/).filter((l) => !FOOT.test(l) && !/^Here you can insert info/.test(l)).map(unhead).join("\n").replace(/\n{3,}/g, "\n\n"));
      const P = starts(all, pagesOf(r.id, pdf, n)), cuts = [];
      const para = (p) => { const k = all.lastIndexOf("\n\n", p); return k < 0 ? 0 : k + 2; };
      r.articles.forEach((a, k) => {
        let p = a.page - 1;
        while (p < n && !P[p]) p++;
        if (p >= n) return notes.push(`${a.page} «${a.title}»: la página no tiene letras`);
        let c;
        if (a.at) {
          const from = Math.max(0, P[p].from - 3000), i = all.indexOf(a.at, from);
          if (i < 0) return notes.push(`${a.page} «${a.title}»: no dice «${a.at}»`);
          c = para(i);
        } else {
          // (its title, in the page: two or three short paragraphs, or the first words of a long one)
          const lo = Math.max(cuts.at(-1)?.c ?? 0, P[p].from - 700), hi = Math.min(P[p].to, P[p].from + 9000);
          let best = { s: 0.66 };
          const ps = []; for (let i = para(lo); i < hi && i >= 0; ) { const e = all.indexOf("\n\n", i); ps.push([i, all.slice(i, e < 0 ? all.length : e)]); if (e < 0) break; i = e + 2; }
          ps.forEach(([i, x], k) => {
            for (let m = 1; m < 4 && k + m <= ps.length; m++) { const t = ps.slice(k, k + m).map((q) => q[1]).join(" "); if (t.length > a.title.length * 2 + 20) break; const s = like(a.title, t); if (s > best.s) best = { s, i, k }; }
            if (x.length > a.title.length * 1.5) { const s = like(a.title, x.slice(0, a.title.length + 2)) * 0.97; if (s > best.s) best = { s, i, k }; }
          });
          const text = best.k === undefined ? 0 : ps.slice(0, best.k).filter((q) => q[0] >= P[p].from - 20).reduce((n, q) => n + q[1].length, 0);
          if (best.k !== undefined && text > 250) c = best.i;
          else {
            if (best.k === undefined) notes.push(`${a.page} «${a.title}»: no veo el título`);
            // (everything between the last words of the page before and the first of this one is its title and its author)
            let b = p - 1; while (b >= 0 && !P[b]) b--;
            c = para(P[p].from);
            const end = b >= 0 && P[b].to < c ? P[b].to : -1;
            if (end >= 0) { const k = all.indexOf("\n\n", end); if (k >= 0 && k + 2 < c && c - k < 1200) c = k + 2; }
          }
        }
        if (cuts.length && c <= cuts.at(-1).c) notes.push(`${a.page} «${a.title}»: cae antes que la anterior`);
        cuts.push({ ...a, c });
      });
      cuts.sort((a, b) => a.c - b.c);
      sections = [];
      const before = all.slice(0, cuts[0].c).trim();
      if (before) sections.push({ heading: cuts[0].page > 2 ? `Contents (pp. 1–${cuts[0].page - 1})` : "Cover (p. 1)", text: `**${r.title}**\n\n` + r.articles.map((a) => `- ${a.title}`).join("\n") });
      cuts.forEach((a, k) => {
        const next = cuts[k + 1], to = next ? Math.max(a.page, next.at ? next.page : next.page - 1) : n;
        let ps = all.slice(a.c, next?.c ?? all.length).trim().split(/\n\n+/);
        // (the title, which is already the heading, as it was read: one line or two)
        const was = ps.slice(0, 4).map((x) => x.slice(0, 70));
        let best = { s: 0.6 };
        for (let i = 0; i < Math.min(ps.length, 4); i++) for (const m of [1, 2, 3]) {
          const t = ps.slice(i, i + m); if (t.length < m || t.some((x) => x.length > 160)) continue;
          const s = like(a.title, t.join(" ").replace(/^#+ |\*\*|^> /g, ""));
          if (s > best.s) best = { s, i, m };
        }
        if (best.m) ps.splice(best.i, best.m);
        else for (let i = 0; i < Math.min(3, ps.length); i++) {
          const x = ps[i], w = x.split(" "); let top = { s: 0.72 };
          for (let m = 1; m < w.length && m < 24; m++) { const s = like(a.title, w.slice(0, m).join(" ")); if (s >= top.s) top = { s, m }; }
          if (top.m) { ps[i] = w.slice(top.m).join(" ").replace(/^[\s:.·–—-]+/, ""); if (!ps[i]) ps.splice(i, 1); break; }
        }
        ps = ps.map((x, i) => (i < 4 ? x.replace(/^(by (?:Śrī Śrīmad|Śrīla|Śrīpāda?) [^.,]{8,60}?(?:Mahārāja|Ṭhākura|Gosvāmī|Prabhupāda)) (?=\p{Lu}|“)/iu, "$1\n\n").replace(/^((?:by [^\n]+\n\n)?["“‘]?)([B-HJ-Z]|Ś|Ā|I(?=t\b|n\b|f\b|s\b)) (\p{Ll}+)/u, "$1$2$3") : x)).join("\n\n").split("\n\n");
        for (const [was, is] of a.fix ?? []) { const k = ps.findIndex((x) => x.includes(was)); if (k < 0) notes.push(`${a.page} «${a.title}»: no dice «${was}»`); else if (!(ps[k] = ps[k].replace(was, () => is).trim())) ps.splice(k, 1); }
        // (a sentence of the article in big letters is not the title of a part)
        ps = ps.map((x) => (/^#+ /.test(x) && x.length > 110 ? "> " + x.replace(/^#+ /, "") : x));
        sections.push({ heading: `${a.title} (${to > a.page ? `pp. ${a.page}–${to}` : `p. ${a.page}`})`, text: ps.join("\n\n").trim() || "*(Pictures.)*" });
        if (SEE) console.log(`\n[${a.page}] ${a.title}\n   …${all.slice(Math.max(0, a.c - 110), a.c).replace(/\n+/g, " ⏎ ")}\n   → ${was.join(" ⏎ ")}\n   = ${ps.join(" ⏎ ").slice(0, 170).replace(/\n/g, " / ")}`);
      });
      console.log(`${r.id} ${r.title}: ${sections.length} partes, ${size(old)} → ${size(sections)} letras${notes.length ? "\n  ! " + notes.join("\n  ! ") : ""}`);
    }
    sections = sections.map((x) => ({ heading: x.heading, text: evenly(x.text, has) }));
    if (!SEE) fs.writeFileSync(path.join(out, `r-${r.id}.json`), JSON.stringify({ id: r.id, title: r.title, date: r.date, dir: doc.dir, collection: doc.collection, source: doc.source, pdf, sections }));
  }
}
