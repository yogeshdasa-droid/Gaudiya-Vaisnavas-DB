// The index of a volume of the old Harmonist, out of the one that is printed in it (harmonist-impreso.txt: title and printed pages, read by eye):
// each article is looked for by its title in the page that its number says, and written in the form of harmonist-indice.txt, by issues.
//   node harmonist-indice.mjs <vol> [--pon]          without --pon it only shows it; «??»: the title is not in that page   (1-1-2027)
import fs from "node:fs";
import path from "node:path";
import { DIR, find, pageOf, sense } from "./harmonist-paginas.mjs";

const vol = process.argv[2], here = (f) => new URL(f, import.meta.url), INDEX = here("harmonist-indice.txt");
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const last = fs.readdirSync(path.join(DIR, "paginas", vol)).filter((f) => f.endsWith(".json")).length;

/** printed page → page of the PDF: the differences that two near pages have, by the number at the top */
function differences() {
  const got = [];
  for (let p = 1; p <= last; p++) {
    const g = pageOf(vol, p);
    for (const w of g?.all ?? []) if (w[1] + w[3] / 2 < g.H * 0.075 && /^\W*\d{1,3}\W*$/.test(w[4]) && (w[0] < g.W * 0.2 || w[0] > g.W * 0.8)) got.push([p, +w[4].replace(/\D/g, "")]);
  }
  return got.filter(([p, k]) => p >= k && got.some(([q, l]) => q !== p && Math.abs(q - p) < 9 && q - l === p - k));
}
const same = differences();
/** where the printed page k may be: as its neighbours, the nearest first */
const places = (k) => [...new Set(same.filter(([, l]) => Math.abs(l - k) < 9).sort((a, b) => Math.abs(a[1] - k) - Math.abs(b[1] - k)).map(([p, l]) => p - l + k))];

const block = fs.readFileSync(here("harmonist-impreso.txt"), "utf8").split(/\r?\n(?=## )/).find((b) => b.startsWith(`## ${vol} `));
const [head, ...rows] = block.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith("#  "));
// ## 26 | 1928-06 | 27 59 91 …  408      (the first page of each issue, and the last one of the last)   · a month by hand: 27=1933-06
// ## 32 | days | 25=1935-09-09 …  337#12–13=1936-03-04 …      (every fortnight: the day of each; «#»: its number, if it is not the next)
const [, first, pages] = head.slice(3).split(" | "), marks = pages.trim().split(/\s+/);
let [year, month] = first.split("-").map(Number), num = 0;
const issues = marks.slice(0, -1).map((m, i) => {
  const [, from, no, when] = /^(\d+)(?:#([\d–]+))?(?:=(.+))?$/.exec(m), [y, mm, day] = (when ?? "").split("-").map(Number);
  if (when) [year, month] = [y, mm];
  const mine = no ?? String(++num);
  if (no) num = +no.split("–").at(-1);
  const it = { no: `${vol}-${mine.padStart(2, "0")}`, date: `${year}-${String(month).padStart(2, "0")}${day ? `-${String(day).padStart(2, "0")}` : ""}`, when: `${MONTHS[month - 1]} ${day ? `${day}, ` : ""}${year}`, from: +from, to: +/^\d+/.exec(marks[i + 1])[0] - 1, articles: [] };
  if (++month > 12) (month = 1), year++;
  return it;
});
issues.at(-1).to = +marks.at(-1);

const doubt = [];
for (const r of rows) {
  const [, title, nums] = /^(.+?) : ([\d\s=@]+)$/.exec(r) ?? (() => { throw new Error("línea: " + r); })();
  for (const x of nums.trim().split(/\s+/)) {
    // («=412»: a page of the PDF, and not a printed one; «@30» after it: at that height)
    const [n, at] = x.split("@"), pdf = n.startsWith("=");
    const may = pdf ? [+n.slice(1)] : places(+n);
    let best = null;
    for (const p of may) for (const q of pdf || at ? [p] : [p, p - 1, p + 1]) {
      if (q < 1 || q > last) continue;
      const f = at ? { y: +at, how: "@" } : find(vol, { page: q, at: null, title }), s = (f.how === "NO" ? 0 : f.how === "@" ? 1 : +f.how) - Math.abs(q - p) * 0.1;
      if (!best || s > best.s + 0.05) best = { page: q, s, y: f.y ?? 0, at };
    }
    if (!best) { doubt.push(`${title} ${x}: no sé qué página es`); continue; }
    if (best.s < 0.75) doubt.push(`${title} ${x} → ${best.page} (${best.s.toFixed(2)})`);
    const i = issues.find((i) => best.page >= i.from && best.page <= i.to);
    if (!i) { doubt.push(`${title} ${x} → ${best.page}: fuera de los números`); continue; }
    i.articles.push({ page: best.page, y: best.y, title, at: best.at, sure: best.s >= 0.55 });
  }
}
for (const i of issues) {
  // the pages in Sanskrit letters at the end of it
  let p = i.to;
  while (p > i.from) { const g = pageOf(vol, p); if (g && g.words.length > 25 && sense(g.words) < 0.5) { let a = p; while (a > i.from && pageOf(vol, a - 1)?.words.length > 25 && sense(pageOf(vol, a - 1).words) < 0.5) a--; if (p - a > 2 && !i.articles.some((x) => x.page === a)) i.articles.push({ page: a, y: 0, title: "Śrī Sajjana-toṣaṇī (in Sanskrit)", sure: true }); break; } p--; }
  i.articles.sort((a, b) => a.page - b.page || a.y - b.y);
}
const text = issues.map((i) => `## ${i.no} | ${i.date} | ${i.when} | ${i.from} ${i.to}\n` + i.articles.map((a) => `${a.page} ${a.at ? `@${a.at} ` : ""}${a.title}${a.sure || process.argv.includes("--pon") ? "" : "   ??"}`).join("\n")).join("\n\n");
console.log(text + `\n\n${issues.length} números, ${issues.reduce((n, i) => n + i.articles.length, 0)} artículos` + (doubt.length ? "\nDUDAS:\n" + doubt.join("\n") : ""));
if (process.argv.includes("--pon")) {
  const was = fs.readFileSync(INDEX, "utf8").replace(/\r\n/g, "\n").trimEnd();
  if (was.includes(`\n## ${vol}-`)) throw new Error("ese tomo ya está en harmonist-indice.txt");
  fs.writeFileSync(INDEX, was + "\n\n" + text + "\n");
}
