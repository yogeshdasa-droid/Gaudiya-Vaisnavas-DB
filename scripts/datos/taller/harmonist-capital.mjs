// The big letter with which an article of the old Harmonist begins spoils the reading of the lines beside it. It is looked for in the picture, under
// each title; it is read by itself, and those lines again without it. What is read goes in paginas\<vol>\capitales\todas.json, and
// harmonist-paginas.mjs puts it in its place in the page.   (1-1-2027)
//   node harmonist-capital.mjs --tomos=25,26 [--a-la-vez=3] [--ver]
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { words } from "./lee.mjs";
import { openVolume, pgm, piece, tess } from "./harmonist-foto.mjs";
import { DIR, find, gutter, known, linesOf, pageOf } from "./harmonist-paginas.mjs";
import { issues } from "./harmonist-numeros.mjs";

const o = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d, SEE = process.argv.includes("--ver");
os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL);

function threshold(px) {
  const h = new Array(256).fill(0);
  for (const v of px) h[v]++;
  let sum = 0, all = px.length, back = 0, sb = 0, best = 0, at = 128;
  for (let i = 0; i < 256; i++) sum += i * h[i];
  for (let i = 0; i < 256; i++) {
    back += h[i]; if (!back || back === all) continue;
    sb += i * h[i];
    const m1 = sb / back, m2 = (sum - sb) / (all - back), v = back * (all - back) * (m1 - m2) ** 2;
    if (v > best) (best = v), (at = i);
  }
  return at;
}
/** the pieces of ink: [x0, y0, x1, y1, points] */
function pieces(W, H, px, lim) {
  const seen = new Uint8Array(W * H), out = [], todo = [];
  for (let s = 0; s < W * H; s++) {
    if (seen[s] || px[s] > lim) continue;
    let x0 = W, y0 = H, x1 = 0, y1 = 0, n = 0; const mine = [];
    todo.push(s); seen[s] = 1;
    while (todo.length) {
      const c = todo.pop(), x = c % W, y = (c / W) | 0;
      n++; mine.push(c);
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { const X = x + dx, Y = y + dy, k = Y * W + X; if (X >= 0 && Y >= 0 && X < W && Y < H && !seen[k] && px[k] <= lim) (seen[k] = 1), todo.push(k); }
    }
    if (n > 20) out.push({ x0, y0, x1, y1, n, mine });
  }
  return out;
}

const only = o("tomos")?.split(",") ?? [];
for (const vol of only) {
  const to = path.join(DIR, "paginas", vol, "capitales"), file = path.join(to, "todas.json"), t0 = Date.now();
  fs.mkdirSync(to, { recursive: true });
  // (the pages as they were read, without what was put right before)
  if (fs.existsSync(file) && !SEE) fs.rmSync(file);
  const starts = issues().filter((i) => i.vol === vol).flatMap((i) => i.articles.filter((a) => !/\(in Sanskrit|^Notices$/.test(a.title)));
  const src = openVolume(vol);
  const all = {}, said = [];
  let next = 0;
  const one = async (me) => {
    while (next < starts.length) {
      const a = starts[next++], p = pageOf(vol, a.page), t = p && find(vol, a);
      if (!p || t.y === null) { said.push([a.page, `${a.page} «${a.title}»: no aparece el título`]); continue; }
      const top = (t.lines.at(-1)?.y ?? t.y) + p.tall * 0.6, under = p.words.filter((w) => w[1] + w[3] / 2 > top && w[1] < top + p.tall * 34);
      if (under.length < 30) continue;
      const rows = linesOf(under, p.tall), g = gutter(p, rows), two = g.least < rows.length * 0.35;
      const L = under.map((w) => w[0]).sort((x, y) => x - y)[Math.floor(under.length * 0.03)], x0 = Math.max(0, L - p.tall * 2.2), x1 = two ? g.x : p.W * 0.97, y0 = top, y1 = Math.min(p.H, top + p.tall * 30);
      const { W, H, px, k } = piece(src, a.page, x0, y0, x1, y1);
      const lim = threshold(px), T = p.tall * k;
      const big = pieces(W, H, px, lim).filter((c) => { const h = c.y1 - c.y0, w = c.x1 - c.x0; return h > T * 1.6 && h < T * 4.6 && w > T * 0.25 && w < T * 4.2 && c.x0 < T * 6 && c.n > h * w * 0.12; }).sort((u, v) => u.y0 - v.y0);
      if (process.env.SEE === String(a.page)) console.log(pieces(W, H, px, lim).filter((c) => c.y1 - c.y0 > T * 0.8).slice(0, 30).map((c) => [c.x0, c.y0, c.x1 - c.x0, c.y1 - c.y0].map((v) => (v / T).toFixed(1)).join(" ")).join("\n"));
      const cap = big[0];
      if (!cap) { said.push([a.page, `${a.page} «${a.title}»: sin letra grande`]); continue; }
      const paper = px.slice().sort()[Math.floor(px.length * 0.7)];
      // the letter by itself
      const bw = cap.x1 - cap.x0 + 1, bh = cap.y1 - cap.y0 + 1, ink = new Uint8Array(bw * bh), f1 = path.join(os.tmpdir(), `capital-${process.pid}-${me}.pgm`);
      for (const c of cap.mine) ink[(((c / W) | 0) - cap.y0) * bw + (c % W) - cap.x0] = 1;
      let read = bw < bh * 0.52 ? "I" : "";
      // (as tall as a common letter, and then in other ways)
      for (const [tall, psm] of [[44, 10], [60, 10], [44, 8], [36, 13]]) {
        if (read) break;
        const z = bh / tall, m = 12, cw = Math.ceil(bw / z) + 2 * m, ch = tall + 2 * m, letter = new Uint8Array(cw * ch).fill(255);
        for (let y = 0; y < tall; y++) for (let x = 0; x < cw - 2 * m; x++) {
          let n = 0, all = 0;
          for (let Y = Math.floor(y * z); Y < Math.min(bh, (y + 1) * z); Y++) for (let X = Math.floor(x * z); X < Math.min(bw, (x + 1) * z); X++) (all++), (n += ink[Y * bw + X]);
          letter[(y + m) * cw + x + m] = all ? Math.round(255 - (230 * n) / all) : 255;
        }
        fs.writeFileSync(f1, pgm(cw, ch, letter));
        read = (await tess(f1, 300, psm, ["-c", "tessedit_char_whitelist=ABCDEFGHIJKLMNOPQRSTUVWXYZ"])).trim()[0] ?? "";
      }
      // and its lines without it
      const ya = Math.max(0, Math.round(cap.y0 - T * 0.7)), yb = Math.min(H, Math.round(cap.y1 + T * 4)), rest = px.slice(ya * W, yb * W);
      for (let y = Math.max(0, cap.y0 - ya - 3); y <= Math.min(yb - ya - 1, cap.y1 - ya + 3); y++) for (let x = 0; x <= Math.min(W - 1, cap.x1 + 3); x++) rest[y * W + x] = paper;
      const f2 = path.join(os.tmpdir(), `lineas-${process.pid}-${me}.pgm`);
      fs.writeFileSync(f2, pgm(W, yb - ya, rest));
      const ws = words(await tess(f2, Math.round(k * 72), 6, ["-c", "tessedit_create_tsv=1"]), k).filter((w) => /[\p{L}\p{N}]/u.test(w[4])).map((w) => [w[0] + x0, w[1] + y0 + ya / k, ...w.slice(2)]);
      fs.rmSync(f1, { force: true }); fs.rmSync(f2, { force: true });
      const lines = linesOf(ws, p.tall), cy0 = y0 + cap.y0 / k, cy1 = y0 + cap.y1 / k;
      // (those beside the letter, and the one below it)
      const i0 = lines.findIndex((l) => l.y > cy0 - p.tall * 0.3), i1 = lines.findLastIndex((l) => l.y < cy1 + p.tall * 0.9);
      if (i0 < 0 || i1 < i0) { said.push([a.page, `${a.page} «${a.title}»: «${read}», y sus líneas no se leen`]); continue; }
      const mine = lines.slice(i0, i1 + 1), first = mine[0].w[0], word = first[4].replace(/^[^\p{L}]+/u, "");
      const plain = /^[\p{Lu}]+/u.exec(word)?.[0] ?? /^\p{L}+/u.exec(word)?.[0] ?? "";
      // the letters that make a word with it, if the one that was read does not
      // (a W is the widest of all)
      if (read === "Q") read = "O";
      if (bw > bh * 0.9 && !(read && known(read + plain) > 20) && known("W" + plain) > 20) read = "W";
      const may = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map((c) => [c, known(c + plain)]).filter((x) => x[1] > (plain.length > 6 ? 1 : 20)).sort((x, y) => y[1] - x[1]);
      let c = read, sure = !!read && known(read + plain) > 20, apart = false;
      if (/^[AIO]$/.test(read) && known(plain) > 200 && known(read + plain) < known(plain)) (apart = true), (sure = true);
      else if (!sure && may.length) (c = may[0][0]), (sure = may.length === 1);
      if (apart) mine[0].w.unshift([x0 + cap.x0 / k, first[1], (cap.x1 - cap.x0) / k, first[3], c, 90]); else if (c) mine[0].w[0] = [x0 + cap.x0 / k, first[1], first[0] + first[2] - x0 - cap.x0 / k, first[3], c + word, first[5]];
      mine[0].w[0][8] = "cap"; // (its line and the next one are of the same paragraph)
      if (!c || (read === "I" && !sure)) { said.push([a.page, `${a.page} «${a.title}»: no era una letra`]); continue; }
      const end = lines[i1 + 1] ? (lines[i1].y + lines[i1 + 1].y) / 2 : lines[i1].y + p.tall * 0.8;
      (all[a.page] ??= []).push({ x0, x1, y0: cy0 - p.tall * 0.6, y1: end, words: mine.flatMap((l) => l.w) });
      said.push([a.page, `${a.page} ${sure ? " " : "?"} ${read}→${c}${apart ? " aparte" : ""} ${sure ? "" : (bw / bh).toFixed(2)} | ${mine.slice(0, 2).map((l) => l.w.map((w) => w[4]).join(" ")).join(" / ")}`]);
    }
  };
  await Promise.all(Array.from({ length: +o("a-la-vez", 3) }, (_, i) => one(i)));
  src.destroy();
  if (!SEE) fs.writeFileSync(file, JSON.stringify(all));
  console.log(`Vol ${vol}: ${starts.length} artículos, ${Object.values(all).flat().length} con letra grande, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  console.log(said.sort((a, b) => a[0] - b[0]).map((x) => "  " + x[1]).join("\n"));
}
