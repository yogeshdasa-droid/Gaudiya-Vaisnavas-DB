// The marks of Sanskrit, shown or not (28-12-2026, Whisper: a switch beside the language and the theme): «Kṛṣṇa» or
// «Krsna». Only how the letters are drawn changes, never the text: what is copied, underlined, looked for or edited keeps
// its marks. Each letter the app is written with is taken again with «ā» drawn as «a» (the table of the font that says
// which drawing each character has), under a name of its own that is always the first of the list in the styles
// (25-marks.css): while the marks are shown nothing answers to that name, and the browser goes on to the usual letter.
import { invoke } from "@tauri-apps/api/core";
import classic from "./assets/fonts/CormorantGaramond-Italic.ttf?url";
import script from "./assets/fonts/GreatVibes-Regular.ttf?url";
import serif from "./assets/fonts/Literata-latin.ttf?url";

/** The letters with marks and the plain one: those of the transliteration (and the like: ē, ń…). Not the Spanish ones (á, ü). */
export function plainLetters(): Map<number, number> {
  const out = new Map<number, number>();
  for (const [a, b] of [
    [0x100, 0x24f],
    [0x1e00, 0x1eff],
  ])
    for (let c = a; c <= b; c++) {
      const d = String.fromCharCode(c).normalize("NFD");
      if (d.length > 1 && /^[A-Za-z]/.test(d)) out.set(c, d.charCodeAt(0));
    }
  return out;
}
/** The ñ goes only beside a «c» or a «j», where Sanskrit has it («jñāna», «pañca», «kuñja») and Spanish never does: «año» and
 *  «Señor» keep theirs. The font is told so (its table of what a letter becomes among others), so these are in it as they are. */
const AS_THEY_ARE = [..."cjCJñÑ"].map((c) => c.charCodeAt(0));
/** That table (GSUB): «ñ» → «n» after j, and before c or j. */
function enyeTable(g: (c: string) => number): number[] {
  const cover = (s: string) => {
    const l = [...new Set([...s].map(g))].sort((a, b) => a - b);
    return [1, l.length, ...l];
  };
  const tag = (s: string) => [s.charCodeAt(0) * 256 + s.charCodeAt(1), s.charCodeAt(2) * 256 + s.charCodeAt(3)];
  const enye = cover("ñÑ");
  const plain = enye.slice(2).map((x) => (x === g("ñ") ? g("n") : g("N")));
  // (all in words of 16 bits; each «at» is a number of bytes from the beginning of its own part)
  const scripts = [2, ...tag("DFLT"), 14, ...tag("latn"), 14, /* script */ 4, 0, /* language */ 0, 0xffff, 1, 0];
  const features = [1, ...tag("ccmp"), 8, /* feature */ 0, 1, 0];
  const j = cover("jJ");
  const cj = cover("cCjJ");
  const after = [3, 1, 20, 1, 20 + j.length * 2, 0, 1, 0, 1, 0, ...j, ...enye];
  const before = [3, 0, 1, 20, 1, 20 + enye.length * 2, 1, 0, 1, 0, ...enye, ...cj];
  const among = [6, 0, 2, 10, 10 + after.length * 2, ...after, ...before];
  const swap = [1, 0, 1, 8, /* «this for that» */ 2, 6 + plain.length * 2, plain.length, ...plain, ...enye];
  const lookups = [2, 6, 6 + among.length * 2, ...among, ...swap];
  return [1, 0, 10, 10 + scripts.length * 2, 10 + (scripts.length + features.length) * 2, ...scripts, ...features, ...lookups];
}

type Tables = Map<string, { entry: number; at: number; size: number }>;
function tablesOf(v: DataView): Tables {
  const out: Tables = new Map();
  for (let i = 0; i < v.getUint16(4); i++) {
    const e = 12 + i * 16;
    out.set(String.fromCharCode(v.getUint8(e), v.getUint8(e + 1), v.getUint8(e + 2), v.getUint8(e + 3)), { entry: e, at: v.getUint32(e + 8), size: v.getUint32(e + 12) });
  }
  return out;
}

/** The drawing of a character in a font (format 4, that all of these have); 0 if it has none. */
export function glyphOf(font: ArrayBuffer, char: number): number {
  const v = new DataView(font);
  const cmap = tablesOf(v).get("cmap");
  if (!cmap) return 0;
  for (let i = 0; i < v.getUint16(cmap.at + 2); i++) {
    const s = cmap.at + v.getUint32(cmap.at + 4 + i * 8 + 4);
    if (v.getUint16(s) !== 4) continue;
    const n = v.getUint16(s + 6); // (twice the number of pieces)
    for (let k = 0; k < n; k += 2) {
      if (v.getUint16(s + 14 + k) < char) continue;
      const start = v.getUint16(s + 16 + n + k);
      if (start > char) break;
      const delta = v.getUint16(s + 16 + 2 * n + k);
      const where = s + 16 + 3 * n + k;
      const off = v.getUint16(where);
      if (!off) return (char + delta) & 0xffff;
      const g = v.getUint16(where + off + 2 * (char - start));
      return g ? (g + delta) & 0xffff : 0;
    }
  }
  return 0;
}

/** The weights a variable font has («300 700»), or null. */
export function weightsOf(font: ArrayBuffer): string | null {
  const v = new DataView(font);
  const a = axisOf(v, "wght");
  return a ? `${v.getInt32(a + 4) / 65536} ${v.getInt32(a + 12) / 65536}` : null;
}
/** where an axis of a variable font is written */
function axisOf(v: DataView, tag: string): number | null {
  const f = tablesOf(v).get("fvar");
  if (!f) return null;
  const size = v.getUint16(f.at + 10);
  for (let i = 0; i < v.getUint16(f.at + 8); i++) {
    const a = f.at + v.getUint16(f.at + 4) + i * size;
    if ([...tag].every((c, k) => v.getUint8(a + k) === c.charCodeAt(0))) return a;
  }
  return null;
}

/** The same font with only the letters with marks, each with the drawing of the plain one (and the ñ, as said above). */
export function plainFont(font: ArrayBuffer, letters: Map<number, number>): { data: ArrayBuffer; chars: number[] } | null {
  const old = new DataView(font);
  if (old.getUint32(0) === 0x74746366 /* several fonts in one file */) return null;
  const cmap = tablesOf(old).get("cmap");
  const gsub = tablesOf(old).get("GSUB");
  if (!cmap) return null;
  const same = gsub && AS_THEY_ARE.every((c) => glyphOf(font, c)) ? AS_THEY_ARE.map((c) => [c, c] as const) : [];
  const pairs = [...letters, ...same].map(([c, plain]) => [c, glyphOf(font, plain)] as const).filter(([, g]) => g > 0).sort((a, b) => a[0] - b[0]);
  if (!pairs.length) return null;
  const among = same.length ? enyeTable((c) => glyphOf(font, c.charCodeAt(0))) : [];
  const n = pairs.length + 1; // (the last piece, FFFF, closes the table)
  const size = 12 + 16 + n * 8;
  const at = (font.byteLength + 3) & ~3;
  const at2 = at + ((size + 3) & ~3);
  const data = new ArrayBuffer(at2 + ((among.length * 2 + 3) & ~3));
  new Uint8Array(data).set(new Uint8Array(font));
  const v = new DataView(data);
  const w = (o: number, x: number) => v.setUint16(at + o, x);
  w(2, 1);
  w(4, 3);
  w(6, 1);
  v.setUint32(at + 8, 12);
  const s = 12;
  const pow = Math.floor(Math.log2(n));
  [4, size - 12, 0, n * 2, 2 ** (pow + 1), pow, n * 2 - 2 ** (pow + 1)].forEach((x, i) => w(s + i * 2, x));
  [...pairs, [0xffff, 0] as const].forEach(([c, g], i) => {
    w(s + 14 + i * 2, c);
    w(s + 16 + n * 2 + i * 2, c);
    w(s + 16 + n * 4 + i * 2, (g - c) & 0xffff);
  });
  among.forEach((x, i) => v.setUint16(at2 + i * 2, x));
  // the list of tables of the font, with these two in their new place
  const put = (entry: number, from: number, long: number) => {
    let sum = 0;
    for (let i = from; i < from + long; i += 4) sum = (sum + v.getUint32(i)) >>> 0;
    [sum, from, long].forEach((x, i) => v.setUint32(entry + 4 + i * 4, x));
  };
  put(cmap.entry, at, size);
  if (gsub && among.length) put(gsub.entry, at2, among.length * 2);
  // «Segoe UI Variable Text» is one size of drawing of its font: always that one, as in the words around
  const opsz = axisOf(v, "opsz");
  if (opsz !== null) [4, 12].forEach((o) => v.setInt32(opsz + o, v.getInt32(opsz + 8)));
  return { data, chars: pairs.map(([c]) => c) };
}

/** the letters of the app: the name in the styles, and where each comes from */
const LETTERS: { name: string; from: () => Promise<ArrayBuffer>; style?: string }[] = [
  { name: "Plain ui", from: () => invoke<ArrayBuffer>("system_font", { kind: "ui" }) },
  { name: "Plain mono", from: () => invoke<ArrayBuffer>("system_font", { kind: "mono" }) },
  { name: "Plain serif", from: () => fetch(serif).then((r) => r.arrayBuffer()) },
  { name: "Plain script", from: () => fetch(script).then((r) => r.arrayBuffer()) },
  { name: "Plain classic", from: () => fetch(classic).then((r) => r.arrayBuffer()), style: "italic" },
];
const range = (chars: number[]) => chars.map((c) => `U+${c.toString(16)}`).join(",");

async function make(): Promise<FontFace[]> {
  const letters = plainLetters();
  const sets = await Promise.all(
    LETTERS.map(async ({ name, from, style }) => {
      try {
        const font = await from();
        const p = plainFont(font, letters);
        if (!p) return [];
        return [await new FontFace(name, p.data, { weight: weightsOf(font) ?? "400", style: style ?? "normal", unicodeRange: range(p.chars) }).load()];
      } catch (e) {
        console.warn("marks:", name, e); // (that letter goes on with its marks)
        return [];
      }
    }),
  );
  return sets.flat();
}

let made: Promise<FontFace[]> | null = null;
let shown = true;
/** With marks or without them. */
export async function showMarks(on: boolean) {
  shown = on;
  document.documentElement.dataset.marks = on ? "on" : "off";
  if (on && !made) return;
  const faces = await (made ??= make());
  // (pressed again while the letters were being made: the last one wins)
  for (const f of faces) if (shown) document.fonts.delete(f);
  else document.fonts.add(f);
}
