// node fotos.mjs <plan.mjs> <folder>   (29-12-2026)
// The photographs of the places of a plan, taken out of Whisper's own copy of the book (for private use: they are never put in the
// repository) and cut without the frame that the book draws round them (and `turn`ed, one that lies on its side); and its maps (`MAPS`). The book is the Śrī Vraja-maṇḍala
// Parikramā, or the one the plan names (`PDF`, and `GUIDE` for maps: how the folder of each begins). Needs Calibre's pdftohtml and ffmpeg.
import { execFile, execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
const [, , plan, out] = process.argv;
const { PLACES, MAPS = [], PDF = "Sri Vraja-Mandala Parikrama - 2nd e", GUIDE } = await import(pathToFileURL(path.resolve(plan)).href);
const books = "O:/Gaudiya Vaisnavas DB/Biblioteca/Sri Srimad Bhaktivedanta Narayana/Books";
const calibre = "C:/Program Files/Calibre2/app/bin";
const tools = "O:/Whispers/idioma-mp3/ffmpeg";
const ffmpeg = path.join(tools, fs.readdirSync(tools)[0], "bin/ffmpeg.exe");
fs.mkdirSync(out, { recursive: true });
for (const [name, starts] of [["book.pdf", PDF], ["bookguide.pdf", GUIDE]]) {
  if (!starts) continue;
  const dir = path.join(books, fs.readdirSync(books).find((d) => d.startsWith(starts)));
  fs.copyFileSync(path.join(dir, fs.readdirSync(dir).find((f) => f.endsWith(".pdf"))), path.join(out, name));
}
// (the pictures of a page: Calibre writes them as they are in the book, .jpg or .png)
const run = promisify(execFile);
const todo = [...new Set([...PLACES.flatMap((p) => p.photo.map((x) => x.page)), ...MAPS.flatMap(([, from]) => (from.picture ? [from.picture[0]] : []))])];
await Promise.all([1, 2, 3, 4].map(async () => {
  for (let page; (page = todo.pop()); ) await run(`${calibre}/pdftohtml.exe`, ["-xml", "-f", String(page), "-l", String(page), "book.pdf", `x${page}`], { cwd: out });
}));
const picture = (page, n) => {
  const is = ["jpg", "png"].map((e) => path.join(out, `x${page}-${page}_${n}.${e}`)).find((f) => fs.existsSync(f));
  if (!is) throw new Error(`page ${page} has no picture ${n}`);
  return is;
};
for (const p of PLACES) for (const x of p.photo) {
  const [l, t, r, b] = x.cut;
  execFileSync(ffmpeg, ["-v", "error", "-y", "-i", picture(x.page, x.n), "-vf", `crop=iw-${l + r}:ih-${t + b}:${l}:${t}${x.turn ? ",transpose=1" : ""}`, "-q:v", "2", path.join(out, x.file ?? `${x.page}-${x.n}.jpg`)]);
}
// (its maps: a page of the book or of its guide, two that are one drawing, a picture of a page, or a file that Whisper left in «read me»)
for (const [i, [, from, , [l, t, r, b] = [0, 0, 0, 0]]] of MAPS.entries()) {
  const to = path.join(out, `map-${i}.jpg`);
  if (typeof from === "string") fs.copyFileSync(path.join("O:/Gaudiya Vaisnavas DB/read me", from), to);
  else if (from.picture) execFileSync(ffmpeg, ["-v", "error", "-y", "-i", picture(...from.picture), "-vf", `crop=iw-${l + r}:ih-${t + b}:${l}:${t}`, "-q:v", "2", to]);
  else {
    const pages = [from.guide ?? from].flat();
    for (const [k, p] of pages.entries()) execFileSync(`${calibre}/pdftoppm.exe`, ["-r", "260", "-f", String(p), "-l", String(p), "-singlefile", "-png", from.guide ? "bookguide.pdf" : "book.pdf", `xmap${k}`], { cwd: out });
    const crop = `crop=iw-${2 * (l + r)}:ih-${2 * (t + b)}:${2 * l}:${2 * t}`;
    execFileSync(ffmpeg, ["-v", "error", "-y", ...pages.flatMap((_, k) => ["-i", path.join(out, `xmap${k}.png`)]), "-filter_complex", pages.length > 1 ? `hstack=inputs=${pages.length},${crop}` : crop, "-q:v", "3", to]);
  }
}
for (const f of fs.readdirSync(out)) if (/^x\d|^xmap|^book/.test(f)) fs.rmSync(path.join(out, f));
console.log(fs.readdirSync(out).length, "photographs in", out);
