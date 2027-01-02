// The pages of the old Harmonist that are printed badly (volumes 33 and 34, and some others), read several times in different ways. No way is
// better than another one, but each of them fails in other words: where a word does not exist, the reading in which it does wins; and a word
// that was not seen is put when two readings see it. What changes goes in paginas\<vol>\capitales\votos.json, and harmonist-paginas.mjs puts it
// in the page. After harmonist-relee.mjs and harmonist-capital.mjs.   (1-1-2027)
//   node harmonist-vota.mjs --tomos=33,34 [--a-la-vez=4] [--menos=0.95: only the pages with fewer known words] [--paginas=8-12] [--ver]
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { TESS, TESSDATA, words } from "./lee.mjs";
import { openVolume, pgm, piece } from "./harmonist-foto.mjs";
import { DIR, known, like, pageOf, sense } from "./harmonist-paginas.mjs";
import { issues } from "./harmonist-numeros.mjs";

const o = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d, SEE = process.argv.includes("--ver");
// (the small model, that comes with Tesseract, and the big one of tessdata_best, in modelos\mejor)
const SMALL = "C:/Program Files/Tesseract-OCR/tessdata", BIG = path.join(TESSDATA, "mejor");
const WAYS = [[1750, SMALL], [2400, SMALL], [1400, BIG], [1750, BIG], [2000, BIG]];
os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL);
const read = (file, dpi, model) => new Promise((res) => execFile(TESS, [file, "stdout", "--tessdata-dir", model, "-l", "eng", "--psm", "3", "--dpi", String(dpi), "-c", "tessedit_create_tsv=1"], { env: { ...process.env, OMP_THREAD_LIMIT: "1" }, windowsHide: true, maxBuffer: 1 << 26, timeout: 240000 }, (e, out) => res(e ? "" : out)));

const parts = (t) => t.match(/\p{L}+/gu) ?? [];
/** how good a piece is: the letters of the words that exist, less the others */
const worth = (t) => parts(t).reduce((n, w) => n + (w.length < 2 ? (/^[aAIO]$/.test(w) ? 0.5 : -1) : w.length < 3 ? (known(w) > 2000 ? 2 : -2) : known(w) > 20 ? w.length : known(w) > 2 ? w.length * 0.3 : -w.length), 0) - (t.match(/[^\p{L}\p{N}\s.,;:!?'’‘“”"()[\]—-]/gu) ?? []).length * 2 - (/\p{L}[“”"«»£$%&*]\p{L}|\p{Ll}\p{Lu}/u.test(t) ? 3 : 0);
const plain = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const mid = (w) => w[1] + w[3] / 2;
/** how much of the narrower one lies on the other one */
const over = (a, b) => (Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])) / Math.min(a[2], b[2]);

for (const vol of (o("tomos") ?? "").split(",").filter(Boolean)) {
  const to = path.join(DIR, "paginas", vol, "capitales"), file = path.join(to, "votos.json"), t0 = Date.now();
  if (!SEE) fs.rmSync(file, { force: true });
  const [a, b] = (o("paginas") ?? "1-9999").split("-").map(Number), less = +o("menos", 2);
  const mine = issues().filter((i) => i.vol === vol).flatMap((i) => { const end = i.articles.find((x) => /\(in Sanskrit|^Notices$/.test(x.title))?.page ?? i.to + 1, from = i.articles[0].page; return Array.from({ length: Math.max(0, end - from) }, (_, k) => from + k).filter((n) => !i.skip.includes(n)); }).filter((n) => n >= a && n <= b && pageOf(vol, n)?.words.length > 40 && sense(pageOf(vol, n).words) < less && sense(pageOf(vol, n).words) > 0.5);
  const src = openVolume(vol), all = {};
  let at = 0, changed = 0, put = 0, before = 0, after = 0, total = 0;
  const one = async (me) => {
    while (at < mine.length) {
      const n = mine[at++], p = pageOf(vol, n), tmp = path.join(os.tmpdir(), `vota-${process.pid}-${me}.pgm`), R = [];
      for (const [wide, model] of WAYS) {
        const pic = piece(src, n, 0, 0, p.W, p.H, wide);
        fs.writeFileSync(tmp, pgm(pic.W, pic.H, pic.px));
        R.push(words(await read(tmp, Math.round(pic.k * 72), model), pic.k).filter((w) => /[\p{L}\p{N}]/u.test(w[4]) && w[5] > 15 && w[3] < p.tall * 3));
      }
      fs.rmSync(tmp, { force: true });
      const base = p.words, gone = new Set(), out = [];
      const near = (w, x) => Math.abs(mid(w) - mid(x)) < p.tall * 0.55;
      for (const w of base.slice().sort((x, y) => worth(x[4]) - worth(y[4]))) {
        if (gone.has(w) || w[8] === "cap" || w[3] > p.tall * 1.9) continue;
        if (worth(w[4]) >= plain(w[4]).length * 0.45 || !plain(w[4])) continue;
        // what each reading has in its place; and the words of the page that it takes
        const may = new Map();
        for (const r of R) {
          const c = r.filter((x) => near(w, x) && over(w, x) > 0.5).sort((x, y) => x[0] - y[0]);
          if (!c.length) continue;
          const x0 = Math.min(...c.map((x) => x[0])), x1 = Math.max(...c.map((x) => x[0] + x[2])), box = [x0, 0, x1 - x0];
          const was = base.filter((x) => !gone.has(x) && near(w, x) && over(x, box) > 0.5 && x[8] !== "cap").sort((x, y) => x[0] - y[0]);
          if (!was.includes(w) || was.length > 3 || Math.abs(was.at(-1)[0] + was.at(-1)[2] - was[0][0] - (x1 - x0)) > p.tall * 1.6) continue;
          const t = c.map((x) => x[4]).join(" "), k = plain(t), m = may.get(k);
          if (m) { m.votes++; if (worth(t) > worth(m.t)) Object.assign(m, { t, c, was }); } else may.set(k, { t, c, was, votes: 1 });
        }
        let best = null;
        for (const m of may.values()) {
          const old = m.was.map((x) => x[4]).join(" "), won = worth(m.t) - worth(old);
          if (plain(m.t) === plain(old) ? won <= 0 : won < 2 || worth(m.t) <= 0) continue;
          // (a word that was read with assurance and is in no book may be a name: two readings have to say another thing)
          if (w[5] > 85 && m.votes < 2) continue;
          // (one alone is believed when it is nearly the same word)
          if (m.votes < 2 && (plain(m.t).length < 4 || like(m.t, old) < 0.5)) continue;
          const s = worth(m.t) + m.votes * 1.5;
          if (!best || s > best.s) best = { ...m, s, old };
        }
        if (!best) continue;
        for (const x of best.was) gone.add(x);
        changed++;
        const xs = best.was.map((x) => x[0] + x[2] / 2), ys = best.was.map(mid);
        out.push({ x0: Math.min(...xs) - 0.1, x1: Math.max(...xs) + 0.1, y0: Math.min(...ys) - 0.1, y1: Math.max(...ys) + 0.1, words: best.c.map((x) => x.slice(0, 6)) });
        if (SEE) console.log(`${n}: ${best.old} → ${best.t}  (${best.votes})`);
      }
      // the words that nobody had seen
      const free = (x) => !base.some((w) => Math.abs(mid(w) - mid(x)) < p.tall * 0.8 && over(w, x) > 0.2);
      const fresh = [];
      R.forEach((r, i) => { for (const x of r) if (!fresh.some((f) => near(f, x) && over(f, x) > 0.3) && mid(x) > p.H * 0.09 && worth(x[4]) >= Math.max(0.5, plain(x[4]).length * 0.9) && free(x) && R.slice(i + 1).some((s) => s.some((y) => near(x, y) && over(x, y) > 0.7 && plain(x[4]) === plain(y[4])))) fresh.push(x); });
      for (const x of fresh) { put++; out.push({ x0: 0, x1: 0, y0: 0, y1: 0, words: [x.slice(0, 6)] }); if (SEE) console.log(`${n}: + ${x[4]}`); }
      const count = (ws) => { const t = ws.flatMap((w) => w[4].match(/\p{L}{3,}/gu) ?? []); return [t.filter((w) => known(w) > 20).length, t.length]; };
      const [g0, t0] = count(base), [g1, t1] = count(base.filter((w) => !gone.has(w)).concat(out.flatMap((x) => x.words)));
      before += g0 / t0; after += g1 / t1; total++;
      if (out.length) all[n] = out;
    }
  };
  await Promise.all(Array.from({ length: +o("a-la-vez", 4) }, (_, i) => one(i)));
  src.destroy();
  if (!SEE) fs.writeFileSync(file, JSON.stringify(all));
  console.log(`Vol ${vol}: ${total} páginas, ${changed} palabras cambiadas, ${put} que faltaban; palabras que existen: ${((100 * before) / total).toFixed(1)} → ${((100 * after) / total).toFixed(1)} %; ${((Date.now() - t0) / 60000).toFixed(1)} min`);
}
