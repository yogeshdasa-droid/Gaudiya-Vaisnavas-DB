// The new PDF takes the place and the name of the old one; the old one is MOVED (never deleted) to «PDF antiguos», for
// Whisper to look at it and decide. Many PDFs have two names on the disk (Whisper Library and the folder of their author
// are the same file): both get the new one. Every change is written down in cambios.jsonl, and `undo` puts it back.
//   node cambia.mjs <old.pdf> <new.pdf> "<number> - <title>"      node cambia.mjs --volver <old.pdf>
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const HOME = process.env.TALLER_HOME || "O:/Gaudiya Vaisnavas DB/Taller de libros";
export const OLD = process.env.TALLER_OLD || "O:/Gaudiya Vaisnavas DB/PDF antiguos (mirar antes de borrar)";
const LOG = () => path.join(HOME, "cambios.jsonl");

const LIBRARY = process.env.TALLER_LIB || "O:/Gaudiya Vaisnavas DB/Biblioteca";
let twice = null; // file number on the disk → its names (only the PDFs with more than one)

/** All the names a file has inside the Biblioteca (read by us: «fsutil» loses the names with ā, ṛ…). */
export function names(file) {
  const me = path.resolve(file), st = fs.statSync(me, { bigint: true });
  if (st.nlink < 2n) return [me];
  if (!twice) {
    twice = new Map();
    for (const d of fs.readdirSync(LIBRARY, { recursive: true, withFileTypes: true })) {
      if (!d.isFile() || !/\.pdf$/i.test(d.name)) continue;
      const p = path.resolve(d.parentPath, d.name), x = fs.statSync(p, { bigint: true });
      if (x.nlink > 1n) twice.set(String(x.ino), [...(twice.get(String(x.ino)) ?? []), p]);
    }
  }
  const all = (twice.get(String(st.ino)) ?? []).filter((n) => fs.existsSync(n) && same(n, me));
  return all.some((n) => n.toLowerCase() === me.toLowerCase()) ? all : [me, ...all];
}
const same = (a, b) => { const x = fs.statSync(a, { bigint: true }), y = fs.statSync(b, { bigint: true }); return x.ino === y.ino && x.dev === y.dev; };
export const safeName = (s) => s.replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 90).replace(/[. ]+$/, "");

/** Puts `fresh` where `file` was. The old one goes to OLD/<label>/. If anything fails halfway, all is put back. */
export function swap(file, fresh, label, more = {}) {
  file = path.resolve(file);
  if (fs.statSync(fresh).size < 1000 || !fs.readFileSync(fresh).subarray(0, 1024).includes("%PDF-")) throw new Error("the new file is not a PDF");
  const all = names(file), links = fs.statSync(file).nlink;
  const dir = path.join(OLD, safeName(label)), kept = path.join(dir, path.basename(file));
  if (fs.existsSync(kept)) throw new Error("there is already an old one there: " + kept);
  fs.mkdirSync(dir, { recursive: true });
  fs.mkdirSync(HOME, { recursive: true });
  const tmp = file + ".nuevo";
  fs.copyFileSync(fresh, tmp);
  if (fs.statSync(tmp).size !== fs.statSync(fresh).size) { fs.unlinkSync(tmp); throw new Error("the copy of the new one is not whole"); }
  const others = all.filter((n) => path.resolve(n).toLowerCase() !== file.toLowerCase());
  const done = [];
  try {
    fs.renameSync(file, kept); // fails if a program has it open: nothing has changed yet
    try { fs.renameSync(tmp, file); } catch (e) { fs.renameSync(kept, file); throw e; }
    for (const o of others) {
      if (!same(o, kept)) continue; // only a second name of the very same file, which is safe in OLD
      const side = o + ".viejo";
      fs.renameSync(o, side);
      try { fs.linkSync(file, o); } catch (e) { fs.renameSync(side, o); throw e; }
      fs.unlinkSync(side); // one name less; the file itself stays in OLD
      done.push(o);
    }
  } catch (e) {
    if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    if (!fs.existsSync(kept)) try { fs.rmdirSync(dir); } catch { /* it had something else */ }
    if (!fs.existsSync(file) || !fs.existsSync(kept)) throw e;
    more = { ...more, aviso: String(e) }; // the main one is changed; another name could not be
  }
  const row = { at: new Date().toISOString(), file, kept, others: done, links, before: fs.statSync(kept).size, after: fs.statSync(file).size, ...more };
  if (done.length + 1 !== links) row.aviso = [row.aviso, `${links - done.length - 1} nombre(s) sin cambiar`].filter(Boolean).join("; ");
  fs.appendFileSync(LOG(), JSON.stringify(row) + "\n");
  return row;
}

/** Puts the old one back in its place (and in its other names); the new one goes to OLD/<label>/«… (nuevo).pdf». */
export function undo(file) {
  file = path.resolve(file);
  const row = fs.readFileSync(LOG(), "utf8").trim().split("\n").map((l) => JSON.parse(l)).reverse().find((r) => path.resolve(r.file) === file && !r.back && fs.existsSync(r.kept));
  if (!row) throw new Error("no change of that file, or its old one is not there any more");
  const aside = row.kept.replace(/\.pdf$/i, " (nuevo).pdf");
  fs.renameSync(file, aside);
  fs.renameSync(row.kept, file);
  for (const o of row.others) if (fs.existsSync(o) && same(o, aside)) { fs.unlinkSync(o); fs.linkSync(file, o); }
  fs.appendFileSync(LOG(), JSON.stringify({ at: new Date().toISOString(), file, back: true, kept: aside }) + "\n");
  return { file, aside };
}

if (path.resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) {
  const [a, b, c] = process.argv.slice(2);
  console.log(JSON.stringify(a === "--volver" ? undo(b) : swap(a, b, c), null, 1));
}
