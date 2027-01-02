// The pages of the old Harmonist as harmonist-lee.mjs read them (words with their place) → their lines, columns and titles. It is used by
// harmonist-corta.mjs, that cuts each volume into its issues and its articles.   (1-1-2027)
import fs from "node:fs";
import path from "node:path";
import { HOME } from "./cambia.mjs";
import { fold } from "./letras.mjs";

export const DIR = path.join(HOME, "harmonist");
const q = (a, p) => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * p)];
const voc = JSON.parse(fs.readFileSync(path.join(HOME, "vocabulario.json"), "utf8"));
/** the words of the library: word → how many times */
export const KNOWN = new Map((Array.isArray(voc) ? voc.map((x) => (Array.isArray(x) ? x : [x, 1])) : Object.entries(voc)).map(([w, n]) => [String(w).toLowerCase(), +n || 1]));
const plainKnown = new Map();
for (const [w, n] of KNOWN) { const f = fold(w); plainKnown.set(f, (plainKnown.get(f) ?? 0) + n); }
export const known = (w) => plainKnown.get(fold(w)) ?? 0;
/** how many of the words of a line are words */
export const sense = (words) => {
  const all = words.flatMap((w) => w[4].match(/\p{L}{2,}/gu) ?? []);
  return all.length ? all.filter((w) => known(w) > 2 || /^(?:sj|br|bt|vol|no)$/i.test(w)).length / all.length : 0;
};

/** words → lines, each from left to right; the page may be a little askew: a word goes on the line of the one on its left */
export function linesOf(words, tall) {
  const lines = [];
  for (const w of words.slice().sort((a, b) => a[0] - b[0])) {
    const m = w[1] + w[3] / 2;
    let best = null, off = tall * 0.62;
    for (const l of lines) {
      const last = l[l.length - 1], d = Math.abs(last[1] + last[3] / 2 - m);
      if (d < off) (best = l), (off = d);
    }
    if (best) best.push(w); else lines.push([w]);
  }
  const y = (l) => l.reduce((n, w) => n + w[1] + w[3] / 2, 0) / l.length;
  return lines.map((l) => ({ w: l, y: y(l), x0: l[0][0], x1: Math.max(...l.map((w) => w[0] + w[2])), h: q(l.map((w) => w[3]), 0.6), text: l.map((w) => w[4]).join(" ") })).sort((a, b) => a.y - b.y);
}

const HEAD = /\b(?:Vol\.? ?\d\d|19[23]\d ?[\]}|J)])|THE HARMONIST|SAJJANA-?\s?TOSHANI/i;
// (always the same words: what is a title is known by them)
const kept = new Map();
export function pageOf(vol, n) {
  const k = `${vol}/${n}`;
  if (!kept.has(k)) kept.set(k, readPage(vol, n));
  return kept.get(k);
}
const capitals = new Map();
function again(vol) {
  if (!capitals.has(vol)) { 
    // (first the lines that were read a second time, harmonist-relee.mjs, over them those of the big letters, and what several readings say, harmonist-vota.mjs)
    const all = {};
    for (const name of ["segunda.json", "todas.json", "votos.json"]) { const f = path.join(DIR, "paginas", String(vol), "capitales", name); if (fs.existsSync(f)) for (const [n, l] of Object.entries(JSON.parse(fs.readFileSync(f, "utf8")))) (all[n] ??= []).push(...l); }
    capitals.set(vol, all);
  }
  return capitals.get(vol);
}
function readPage(vol, n) {
  const f = path.join(DIR, "paginas", String(vol), String(n).padStart(5, "0") + ".json");
  if (!fs.existsSync(f)) return null;
  const r = JSON.parse(fs.readFileSync(f, "utf8")), [W, H] = r.size;
  const some = r.words.filter((w) => w[4].length > 3 && /^[a-z]+[,.;]?$/.test(w[4]) && w[1] > H * 0.08).map((w) => w[3]);
  const tall = some.length > 15 ? q(some, 0.5) : 10;
  // (the first lines of an article, read again without its big letter: harmonist-capital.mjs)
  for (const c of again(vol)[n] ?? []) r.words = r.words.filter((w) => !(w[0] + w[2] / 2 > c.x0 && w[0] + w[2] / 2 < c.x1 && w[1] + w[3] / 2 > c.y0 && w[1] + w[3] / 2 < c.y1)).concat(c.words);
  // (specks that were read as letters, and the edges of the photo)
  const words = r.words.filter((w) => w[3] < H * 0.09 && w[2] < W * 0.9 && !(w[5] < 15 && !/\p{L}{3}/u.test(w[4])) && /[\p{L}\p{N}]/u.test(w[4]) && w[0] > W * 0.01 && w[0] + w[2] < W * 0.995);
  // the running title at the top
  const top = linesOf(words.filter((w) => w[1] + w[3] / 2 < H * 0.085), tall)[0];
  let head = "";
  if (top && top.y < H * 0.075 && (HEAD.test(top.text) || top.text.replace(/[^\p{Lu}]/gu, "").length > top.text.replace(/[^\p{Ll}]/gu, "").length)) head = top.text;
  const body = head ? words.filter((w) => !top.w.includes(w) && w[1] + w[3] / 2 > top.y) : words;
  return { page: n, W, H, tall, head, words: body, all: r.words };
}

/** the lines that go by themselves in the middle of the page, in bigger letters */
export function titlesOf(p) {
  const out = [];
  for (const l of linesOf(p.words.filter((w) => w[5] > 20), p.tall)) {
    const mid = (l.x0 + l.x1) / 2 / p.W, gap = l.w.slice(1).some((w, i) => w[0] - (l.w[i][0] + l.w[i][2]) > 26);
    if (!/[A-Za-z]{3}/.test(l.text) || Math.abs(mid - 0.5) > 0.11 || l.x1 - l.x0 > p.W * 0.82 || gap) continue;
    out.push({ y: l.y, h: l.h / p.tall, text: l.text, sense: sense(l.w), line: l });
  }
  return out;
}

const letters = (s) => fold(s).replace(/[^a-z0-9]/g, "");
/** how much two titles look alike, 0–1 (pairs of letters) */
export function like(a, b) {
  const p = (s) => { const m = new Map(); for (let i = 0; i < s.length - 1; i++) m.set(s.slice(i, i + 2), (m.get(s.slice(i, i + 2)) ?? 0) + 1); return m; };
  const x = p(letters(a)), y = p(letters(b));
  let n = 0, t = 0;
  for (const [k, v] of x) (n += Math.min(v, y.get(k) ?? 0)), (t += v);
  for (const v of y.values()) t += v;
  return t ? (2 * n) / t : 0;
}
/** where a title is in its page: its lines (one or two), and the height where the text before it ends */
export function find(vol, a) {
  const p = pageOf(vol, a.page);
  if (a.at !== null) return { y: a.at * p.H, lines: [], how: "@" };
  const all = linesOf(p.words, p.tall), big = titlesOf(p).map((t) => t.line);
  let best = { s: 0 };
  for (const list of [big, all]) {
    for (let i = 0; i < list.length; i++) for (const n of [1, 2, 3]) {
      const l = list.slice(i, i + n);
      if (l.length < n || (n > 1 && l.at(-1).y - l[0].y > p.tall * 3.2 * (n - 1))) continue;
      // (the running title of the page, «OURSELVES», is above the true one)
      const head = l[0].y < p.H * 0.1 && !/\p{Ll}/u.test(l[0].text.replace(/[A-Z][a-z]+,? ?19\d\d.?/, ""));
      const s = like(a.title, l.map((x) => x.text).join(" ")) + (list === big ? 0.12 : 0) - (head ? 0.2 : 0);
      if (s > best.s + 0.02) best = { s, lines: l, y: l[0].y };
    }
  }
  return best.s > 0.6 ? { ...best, how: best.s.toFixed(2) } : { y: null, lines: [], how: "NO" };
}

/** where the gutter between the two columns is, in a few lines: the middle of the widest stretch where the fewest words lie */
export function gutter(p, rows) {
  const ws = rows.flatMap((r) => r.w), step = 1.5, n = [];
  for (let x = p.W * 0.37; x <= p.W * 0.63; x += step) n.push([x, ws.filter((w) => w[0] < x && w[0] + w[2] > x).length]);
  const least = Math.min(...n.map((x) => x[1]));
  let best = null;
  for (let i = 0; i < n.length; i++) {
    if (n[i][1] !== least) continue;
    let k = i;
    while (k < n.length - 1 && n[k + 1][1] === least) k++;
    const x = (n[i][0] + n[k][0]) / 2, good = Math.min(n[k][0] - n[i][0], p.W * 0.05) - Math.abs(x - p.W / 2) * 0.25;
    if (!best || good > best.good) best = { x, good };
    i = k;
  }
  return { x: best.x, least };
}
