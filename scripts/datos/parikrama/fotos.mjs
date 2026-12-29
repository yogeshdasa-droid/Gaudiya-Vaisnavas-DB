// node fotos.mjs <plan.mjs> <folder>   (29-12-2026)
// The photographs of the places of a plan, taken out of Whisper's own copy of the Śrī Vraja-maṇḍala Parikramā (for private use: they are
// never put in the repository) and cut without the frame that the book draws round them. Needs Calibre's pdftohtml and ffmpeg.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
const [, , plan, out] = process.argv;
const { PLACES } = await import(pathToFileURL(path.resolve(plan)).href);
const books = "O:/Gaudiya Vaisnavas DB/Biblioteca/Sri Srimad Bhaktivedanta Narayana/Books";
const dir = path.join(books, fs.readdirSync(books).find((d) => d.startsWith("Sri Vraja-Mandala Parikrama - 2nd e")));
const pdf = path.join(dir, fs.readdirSync(dir).find((f) => f.endsWith(".pdf")));
const tools = "O:/Whispers/idioma-mp3/ffmpeg";
const ffmpeg = path.join(tools, fs.readdirSync(tools)[0], "bin/ffmpeg.exe");
fs.mkdirSync(out, { recursive: true });
const copy = path.join(out, "book.pdf");
fs.copyFileSync(pdf, copy);
for (const page of new Set(PLACES.flatMap((p) => p.photo.map((x) => x.page)))) execFileSync("C:/Program Files/Calibre2/app/bin/pdftohtml.exe", ["-xml", "-f", String(page), "-l", String(page), "book.pdf", `x${page}`], { cwd: out, stdio: "ignore" });
for (const p of PLACES) for (const x of p.photo) {
  const [l, t, r, b] = x.cut;
  execFileSync(ffmpeg, ["-v", "error", "-y", "-i", path.join(out, `x${x.page}-${x.page}_${x.n}.jpg`), "-vf", `crop=iw-${l + r}:ih-${t + b}:${l}:${t}`, "-q:v", "2", path.join(out, `${x.page}-${x.n}.jpg`)]);
}
for (const f of fs.readdirSync(out)) if (/^x\d|^book/.test(f)) fs.rmSync(path.join(out, f));
console.log(fs.readdirSync(out).length, "photographs in", out);
