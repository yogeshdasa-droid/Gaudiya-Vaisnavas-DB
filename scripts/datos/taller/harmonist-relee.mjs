// The lines of the old Harmonist that came out badly (small letters on a page that is not flat), read a second time: only their piece of the
// column. What is read better goes in paginas\<vol>\capitales\segunda.json, and harmonist-paginas.mjs puts it in the page.   (1-1-2027)
//   node harmonist-relee.mjs --tomos=25,26 [--a-la-vez=3] [--paginas=400-420] [--ver]
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { words } from "./lee.mjs";
import { openVolume, pgm, piece, tess } from "./harmonist-foto.mjs";
import { DIR, known, linesOf, pageOf, sense } from "./harmonist-paginas.mjs";
import { issues } from "./harmonist-numeros.mjs";
import { blocks } from "./harmonist-texto.mjs";

const o = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d, SEE = process.argv.includes("--ver");
os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL);
/** the words that are words, and those that are not */
const count = (ws) => { const all = ws.flatMap((w) => w[4].match(/\p{L}{3,}/gu) ?? []), ok = all.filter((w) => known(w) > 2).length; return [ok, all.length - ok]; };

for (const vol of (o("tomos") ?? "").split(",").filter(Boolean)) {
  const to = path.join(DIR, "paginas", vol, "capitales"), file = path.join(to, "segunda.json"), t0 = Date.now();
  fs.mkdirSync(to, { recursive: true });
  // (from what was read first)
  if (!SEE) for (const f of ["segunda.json", "todas.json", "votos.json"]) fs.rmSync(path.join(to, f), { force: true });
  const total = fs.readdirSync(path.join(DIR, "paginas", vol)).filter((f) => f.endsWith(".json")).length, [a, b] = (o("paginas") ?? `1-${total}`).split("-").map(Number);
  // (only the pages of the articles: neither the covers and the advertisements nor what is in Sanskrit)
  const mine = new Set(issues().filter((i) => i.vol === vol).flatMap((i) => { const end = i.articles.find((x) => /\(in Sanskrit|^Notices$/.test(x.title))?.page ?? i.to + 1, from = i.articles[0].page; return Array.from({ length: Math.max(0, end - from) }, (_, k) => from + k).filter((n) => !i.skip.includes(n)); }));
  const src = openVolume(vol), all = {};
  let n = a, tried = 0, better = 0, won = 0, lostBad = 0;
  const one = async (me) => {
    while (n <= b) {
      const at = n++, p = mine.has(at) ? pageOf(vol, at) : null;
      if (!p || p.words.length < 40 || sense(p.words) < 0.55) continue;
      for (const bl of blocks(p, p.words)) {
        const L = bl.lines, bad = L.map((l) => l.w.length > 1 && (sense(l.w) < 0.8 || l.w.filter((w) => w[5] < 50).length > l.w.length * 0.3));
        for (let i = 0; i < L.length; i++) {
          if (!bad[i]) continue;
          let k = i;
          while (k + 1 < L.length && (bad[k + 1] || bad[k + 2] || bad[k + 3])) k++;
          // (letters that are not ours)
          if (!L.slice(i, k + 1).some((l) => sense(l.w) > 0.34)) { i = k; continue; }
          const u = Math.max(0, i - 1), d = Math.min(L.length - 1, k + 1), x0 = Math.max(0, Math.min(...L.slice(u, d + 1).map((l) => l.x0)) - p.tall), x1 = Math.min(p.W, Math.max(...L.slice(u, d + 1).map((l) => l.x1)) + p.tall);
          const y0 = Math.max(0, u ? (L[u].y + L[u - 1].y) / 2 : L[u].y - p.tall), y1 = Math.min(p.H, d < L.length - 1 ? (L[d].y + L[d + 1].y) / 2 : L[d].y + p.tall);
          i = k + 1;
          if (y1 - y0 < p.tall) continue;
          const pic = piece(src, at, x0, y0, x1, y1, 2000), f = path.join(os.tmpdir(), `relee-${process.pid}-${me}.pgm`);
          fs.writeFileSync(f, pgm(pic.W, pic.H, pic.px));
          tried++;
          let ws = words(await tess(f, Math.round(pic.k * 72), 6, ["-c", "tessedit_create_tsv=1"]), pic.k).filter((w) => /[\p{L}\p{N}]/u.test(w[4]) && w[5] > 15).map((w) => [w[0] + x0, w[1] + y0, ...w.slice(2, 6)]);
          fs.rmSync(f, { force: true });
          const was = p.words.filter((w) => { const x = w[0] + w[2] / 2, y = w[1] + w[3] / 2; return x > x0 && x < x1 && y > y0 && y < y1; });
          // the same lines in both: of each one, the better reading
          const A = linesOf(was, p.tall), B = linesOf(ws, p.tall), pair = A.map((l) => B.find((m) => Math.abs(m.y - l.y) < p.tall * 0.5));
          if (A.length === B.length && new Set(pair).size === A.length && !pair.includes(undefined)) ws = A.flatMap((l, j) => { const [k1, n1] = count(l.w), [k2, n2] = count(pair[j].w); return k2 >= k1 && k2 - n2 > k1 - n1 ? pair[j].w : l.w; });
          const [ok1, no1] = count(was), [ok2, no2] = count(ws);
          if (ok2 - no2 <= ok1 - no1 || ok2 < ok1) continue;
          better++; won += ok2 - ok1; lostBad += no1 - no2;
          (all[at] ??= []).push({ x0, x1, y0, y1, words: ws });
          if (SEE) console.log(`${at}:\n  - ${linesOf(was, p.tall).map((l) => l.w.map((w) => w[4]).join(" ")).join("\n    ")}\n  + ${linesOf(ws, p.tall).map((l) => l.w.map((w) => w[4]).join(" ")).join("\n    ")}`);
        }
      }
    }
  };
  await Promise.all(Array.from({ length: +o("a-la-vez", 3) }, (_, i) => one(i)));
  src.destroy();
  if (!SEE) fs.writeFileSync(file, JSON.stringify(all));
  console.log(`Vol ${vol}: ${tried} trozos leídos otra vez, ${better} mejor (${won} palabras más, ${lostBad} sin sentido menos), ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
