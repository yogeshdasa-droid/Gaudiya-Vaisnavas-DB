// The words read in the pages (lee.mjs) → the text of the book with its shape, like the others of the app: «## title», «::: verse»,
// paragraphs whole again (also across pages), without the running titles nor the numbers of the pages.
import { fold } from "./letras.mjs";

const SIGN = /[āīūṛṝḷṇṣśṭḍḥṁṅñ]/i;
const ENGLISH = new Set("the of and to is in that he his was for with as by this are be not you they it we one all from who which have has him her their there my your when or at but if so on an will no can what do o oh i me she us our them de la el que los las en se por una un con para su es del lo al como más no si".split(" "));
const mid = (l) => [...l].sort((a, b) => a - b)[l.length >> 1] ?? 0;

/** «Text 3», «Translation»: they are above each verse, and are not the running title of the page. */
const LABEL = /^\W*(?:texts?|verses?|versos?|translation|traducci[oó]n|purport|significado|commentary|comentario|synonyms|anuv[aā]da)\b[\s\d.,–-]*\W*$/i;

// «Los pasatiempos de Nityānanda |99», «42| Śrī Nityānanda Caritāmṛta»: with the number of the page, twice is enough
const PAGED = /^\W*\d{1,4}\s*[|•]|(?:\s|[|•])\d{1,4}\W*$/u;

/** In the place of a paragraph in another script (devanāgarī, Bengali), that is not read: see its PDF. */
export const OTHER = "[…]";

/** The lines of a page: { x0, x1, y, h, text, sure, par }. */
export function lines(page) {
  const out = [];
  for (const [x, y, w, h, raw, sure, line, par] of page.words) {
    const text = dust(raw);
    if (!text) continue;
    const l = out.at(-1);
    if (l && l.n === line) { l.x1 = Math.max(l.x1, x + w); l.x0 = Math.min(l.x0, x); l.hs.push(h); l.text += " " + text; l.sures.push(sure); l.y = Math.min(l.y, y); }
    else out.push({ n: line, par, x0: x, x1: x + w, y, hs: [h], text, sures: [sure] });
  }
  return out.map((l) => ({ ...l, h: mid(l.hs), sure: l.sures.reduce((a, b) => a + b, 0) / l.sures.length }));
}
const words = (s) => s.match(/[\p{L}\p{M}]+/gu) ?? [];
const full = (s) => fold(words(s).join("")), key = (s) => full(s).slice(0, 9);
/** how alike two lines are, by their pairs of letters (0–1) */
function alike(a, b) {
  const two = (t) => { const m = new Map(); for (let i = 0; i + 1 < t.length; i++) { const k = t.slice(i, i + 2); m.set(k, (m.get(k) ?? 0) + 1); } return m; };
  const A = two(a), B = two(b); let n = 0;
  for (const [k, v] of A) n += Math.min(v, B.get(k) ?? 0);
  return (2 * n) / Math.max(1, a.length + b.length - 2);
}
// «Sūta said:», at the head of a page: it is no running title, though it is there many times
const SPEAKS = /(?:\b(?:said|says|replied|asked|spoke|answered|continued|dijo|dice|respondi[oó]|pregunt[oó]|contest[oó]|uv[aā]ca)\b[^\p{L}]*|:\W*)$/iu;
/** Marks that are no letters: dust of the paper read as «ʼ», «˚», a lone macron. */
const dust = (s) => s.replace(/(^|\s)[ʻʼ˚ˈ`´¨\u0300-\u036f]+(?=\s|$)/g, "$1").replace(/[˚\u02c8]/g, " ").replace(/ʻ/g, "‘").replace(/ʼ/g, "’").replace(/\s+/g, " ").trim();

// exact: the letters are the ones that were typed (descifra.mjs), so nothing is put right
// chapters: [{ page, title, at? }], the ones of the contents of the book, when its titles cannot be read (capitulos.mjs): the sections are they, and
// what looked like a title inside them is a line like any other. at: how its first line begins, if the page has the end of the one before
// heads: the running titles of the book, that are read each time in a different way
// title: (text, times) → the title as it is to be shown, or null if it is a line like any other (pone.mjs)
// by: "pages", even if it has titles: «pp. 1–6», as the books of the app that were read from a photo are
export function shape(pages, has, { exact = false, chapters, heads, title, by } = {}) {
  const P = pages.map((p) => ({ ...p, lines: lines(p) }));
  const body = mid(P.flatMap((p) => p.lines.filter((l) => l.text.length > 30).map((l) => l.h))) || 10;
  // what is repeated at the top and at the foot of the pages: the whole line, not only how it begins («Hare Krishna Mantra. This chanting will»)
  const seen = new Map(), edge = (p, l) => l.y < p.size[1] * 0.12 || l.y > p.size[1] * 0.9;
  for (const p of P) for (const [k, x] of new Map(p.lines.filter((l) => edge(p, l) && l.text.length < 90 && !LABEL.test(l.text)).map((l) => [key(l.text), full(l.text)]).reverse())) if (k.length > 3) (seen.get(k) ?? seen.set(k, []).get(k)).push(x);
  const times = new Map(), again = (s) => {
    if (LABEL.test(s) || SPEAKS.test(s)) return 0;
    const x = full(s);
    if (!times.has(x)) times.set(x, (seen.get(key(s)) ?? []).filter((y) => y === x || alike(x, y) > 0.7).length);
    return times.get(x);
  };
  const known = (t) => { const w = words(t).filter((x) => x.length > 2); return w.length ? w.filter((x) => has(x)).length / w.length : 0; };
  let good = 0, total = 0, dropped = 0;
  const blocks = []; // { kind, text, page }
  for (const p of P) {
    const wide = mid(p.lines.filter((l) => l.text.length > 40).map((l) => l.x1 - l.x0)) || p.size[0] * 0.7;
    const keep = p.lines.filter((l) => {
      if (l.text === OTHER) return true;
      if (heads && edge(p, l) && l.text.length < 90 && heads.test(l.text)) return false;
      const ws = words(l.text);
      if (edge(p, l) && (!ws.length || again(l.text) >= (PAGED.test(l.text) ? 2 : Math.min(4, Math.max(2, P.length / 8))) || /^\W*(?:p\.?|page|página)?\s*[\divxlc]{1,5}\W*$/i.test(l.text))) return false;
      if (!ws.some((w) => w.length > 1) && !/\d/.test(l.text)) return false;
      if (l.sure < 45 && known(l.text) < 0.4) { dropped++; return false; } // Bengali, devanāgarī, an ornament
      return true;
    });
    for (const l of keep) for (const w of words(l.text)) if (w.length > 2) (total++, has(w) && good++);
    const pars = [];
    for (const l of keep) { const q = pars.at(-1); if (q && q[0].par === l.par && l.h < q[0].h * 1.45 && l.h > q[0].h * 0.6) q.push(l); else pars.push([l]); }
    for (const q of pars) {
      if (q[0].text === OTHER) { if (blocks.at(-1)?.text !== OTHER) blocks.push({ kind: "text", text: OTHER, page: p.page }); continue; }
      const text = q.map((l) => l.text).join(" "), ws = words(text), low = ws.map((w) => w.toLowerCase()), signs = ws.filter((w) => SIGN.test(w)).length / Math.max(1, ws.length), eng = low.filter((w) => ENGLISH.has(w)).length / Math.max(1, ws.length);
      const x0 = Math.min(...q.map((l) => l.x0)), x1 = Math.max(...q.map((l) => l.x1)), h = mid(q.map((l) => l.h)), number = /[|॥।]{1,2}\s*\d+[\d\s–-]*[|॥।\])l1]{0,3}\s*$|\(\d+\)\s*$/.test(text);
      const gloss = (text.match(/\s[-–—=]\s|[—;]/g) ?? []).length > Math.max(2, ws.length / 7), short = mid(q.map((l) => l.x1 - l.x0)) < wide * 0.93;
      const upper = ws.filter((w) => w.length > 1 && w === w.toUpperCase()).length / Math.max(1, ws.length);
      // a verse that is printed without its signs («ganga-tire tat-payobhis tulasyah»): short lines that begin with a small letter, and no English
      const bare = signs <= 0.22 && q.length > 1 && q.length < 9 && ws.length >= 4 && ws.join("").length > ws.length * 3.6 && eng < 0.12 && !/[.;:]\s*$|www\.|https?:|@/.test(text) && q.filter((l) => /^\W*\d/.test(l.text)).length < 2 &&
        q.every((l) => l.x1 - l.x0 < wide * 0.88) && q.filter((l) => /^[^\p{L}]{0,6}\p{Ll}/u.test(l.text)).length > q.length * 0.7;
      if (!gloss && (bare || (ws.length >= 4 && eng < 0.07 && signs > 0.22 && (q.length > 1 || number) && (short || number)))) {
        // a verse in two pieces: the one before had not come to its number
        const a = blocks.at(-1), t = q.map((l) => l.text).join("\n");
        if (a?.kind === "verse" && a.page === p.page && !a.number && a.text.split("\n").length < 6) { a.text += "\n" + t; a.number = number; } else blocks.push({ kind: "verse", text: t, number, page: p.page });
        continue;
      }
      const label = LABEL.test(text);
      const centred = Math.abs((x0 + x1) / 2 - p.size[0] / 2) < p.size[0] * 0.08 || p.size[0] > p.size[1];
      if (label) { blocks.push({ kind: "label", text, page: p.page }); continue; }
      if (ws.length && ws.length <= 12 && q.length <= 3 && centred && !number && ws.some((w) => w.length > 3) && known(text) > 0.6 && ws.join("").length > text.length * 0.6 && !/[.,;:]\s*$/.test(text) && (h > body * 1.3 || (upper > 0.8 && ws.join("").length > 4))) { blocks.push({ kind: h > body * 1.3 || /chapter|cap[ií]tulo|introduc|preface|prefacio|contents|appendix|glossary|wave|shower|canto|part\b|parte\b/i.test(text) ? "title" : "label", text, page: p.page }); continue; }
      // the lines of a paragraph, one after another
      let t = "";
      for (const l of q) {
        const a = /([\p{L}\p{M}]+)[-¬]$/u.exec(t), b = /^([\p{L}\p{M}]+)/u.exec(l.text);
        if (a && b && /^\p{Ll}/u.test(b[1])) t = has(a[1] + b[1]) || !(has(a[1]) && has(b[1])) ? t.replace(/[-¬]$/, "") + l.text : t + l.text;
        else t += (t ? " " : "") + l.text;
      }
      blocks.push({ kind: "text", text: exact ? t : t.replace(/(^|[.,;“"‘(]\s?)1(?= \p{Ll}{2,})/gu, "$1I").replace(/(?<![\p{L}\d.,:-])1(?=(?:s|n|t|f|ts|nto)(?![\p{L}\d]))/gu, "i"), page: p.page });
    }
  }
  // a paragraph cut by the end of a page
  const whole = [];
  for (const b of blocks) {
    const a = whole.at(-1);
    if (a && a.kind === "text" && b.kind === "text" && /[\p{L}\p{M},;–—-]$/u.test(a.text) && /^\p{Ll}/u.test(b.text) && a.text.length > 60) { const cut = /([\p{L}\p{M}]+)-$/u.exec(a.text), n = /^([\p{L}\p{M}]+)/u.exec(b.text); a.text = cut && n && has(cut[1] + n[1]) ? a.text.slice(0, -1) + b.text : a.text + (cut ? "" : " ") + b.text; a.last = b.page; }
    else whole.push({ ...b, last: b.page });
  }
  // the book that a verse is from, under it: «(Moha-mudgara-stotram: 12)» is not a line of the verse
  for (let i = whole.length - 1; i >= 0; i--) {
    const l = whole[i].kind === "verse" ? whole[i].text.split("\n") : [], n = l.length > 2 && /^\([^()]*\p{L}{3}[^()]*\d[^()]*\)\W*$/u.test(l.at(-1)) ? 1 : l.length > 3 && /^\([^()]*\p{L}{3}/u.test(l.at(-2)) && /^[^()]*\d[^()]*\)\W*$/.test(l.at(-1)) ? 2 : 0;
    if (n) { whole[i].text = l.slice(0, -n).join("\n"); whole.splice(i + 1, 0, { kind: "text", text: l.slice(-n).join(" "), page: whole[i].page, last: whole[i].page }); }
  }
  // («Text 19», read as the first line of its verse)
  for (let i = whole.length - 1; i >= 0; i--) {
    const b = whole[i], [head, ...rest] = b.kind === "verse" ? b.text.split("\n") : [];
    if (rest.length && LABEL.test(head)) { b.text = rest.join("\n"); whole.splice(i, 0, { kind: "label", text: head, page: b.page, last: b.page }); }
  }
  if (chapters) byChapter(whole, chapters);
  else if (title) {
    const same = (b) => fold(b.text).replace(/[^a-z0-9]+/g, ""), times = new Map();
    for (const b of whole) if (b.kind === "title") times.set(same(b), (times.get(same(b)) ?? 0) + 1);
    for (const b of whole) if (b.kind === "title") { const s = title(b.text, times.get(same(b))); if (s) b.text = s; else b.kind = "text"; }
  }
  // sections: by their titles; a book with nearly none, by pages, like the others of the app
  const md = (b) => (b.kind === "verse" ? `::: verse\n${b.text}\n:::` : b.kind === "title" ? `## ${b.text}` : b.kind === "label" ? `### ${b.text}` : b.text.replace(/^([#>*+-])/, "\\$1"));
  const titles = whole.filter((b) => b.kind === "title").length, byTitle = !!chapters || (by !== "pages" && titles >= 3 && titles >= P.length / 60 && titles <= P.length / 1.5), out = [];
  for (const b of whole) {
    const s = out.at(-1), from = Math.floor((b.page - 1) / 6) * 6 + 1;
    const fresh = !s || (byTitle ? b.kind === "title" || (s.size > 20000 && b.kind !== "verse") : s.from !== from);
    if (fresh) { const more = s && byTitle && b.kind !== "title", n = more ? s.n + 1 : 1, name = byTitle ? (b.kind === "title" ? b.text.replace(/\s+/g, " ") : more ? s.name : "…") : `pp. ${from}–${Math.min(from + 5, P.at(-1).page)}`; out.push({ name, n, from, size: 0, heading: n > 1 ? `${name} (${n})` : name, parts: [] }); }
    out.at(-1).parts.push(md(b)); out.at(-1).size += b.text.length;
  }
  return { sections: out.map((s) => ({ heading: s.heading, text: s.parts.join("\n\n") })), quality: total ? good / total : 0, words: total, dropped, verses: whole.filter((b) => b.kind === "verse").length, titles };
}

/** The blocks with the chapters of the book for only titles: nothing is lost but the page that says the name of the chapter, which is its title. */
function byChapter(whole, chapters) {
  const start = chapters.map((c) => whole.findIndex((b) => (b.page === c.page && (!c.at || c.at.test(b.text))) || (!c.at && b.page > c.page)));
  start.forEach((n, i) => { if (n < 0 || (i && n <= start[i - 1])) throw new Error(`no se encuentra «${chapters[i].title}» (página ${chapters[i].page})`); });
  const marks = new Set(start.map((n) => whole[n]));
  for (let i = whole.length - 1; i >= 0; i--) {
    const b = whole[i], next = whole[i + 1];
    if (b.kind !== "title" || marks.has(b)) continue;
    // (the name of a chapter, alone in the page before it)
    if (chapters.some((c) => c.drop?.test(b.text))) { whole.splice(i, 1); continue; }
    b.kind = "text";
    // the first line of a verse, that was taken for a title
    if (next?.kind === "verse" && next.page === b.page && SIGN.test(b.text) && !words(b.text).some((w) => ENGLISH.has(w.toLowerCase()))) { next.text = b.text + "\n" + next.text; whole.splice(i, 1); }
  }
  for (const [i, c] of chapters.entries()) {
    const n = whole.findIndex((b) => marks.has(b) && b.page >= c.page && !b.named), first = whole[n];
    const name = { kind: "title", text: c.title, page: first.page, last: first.page, named: true };
    // its own page: «CHAPTER 4», and the name in big letters
    let gone = 0;
    while (gone < 6 && whole[n + gone]?.page === first.page && whole[n + gone].kind !== "verse" && c.drop?.test(whole[n + gone].text)) gone++;
    marks.delete(first);
    whole.splice(n, gone, name);
    if (!gone && first.kind === "title") first.kind = "text";
    void i;
  }
}
