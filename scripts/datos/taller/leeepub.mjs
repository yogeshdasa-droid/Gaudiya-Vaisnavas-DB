// What an EPUB says: its words, and how many chapters its contents have («pp. 1–6» is none) (epubs.mjs --iguala).   (30-12-2026)
import zlib from "node:zlib";

/** the files of a zip: [name, content] */
export function unzip(b) {
  let end = b.length - 22;
  while (end > 0 && b.readUInt32LE(end) !== 0x06054b50) end--;
  const out = [];
  for (let p = b.readUInt32LE(end + 16), n = b.readUInt16LE(end + 10); n--; ) {
    const [how, size, nl, xl, cl, at] = [b.readUInt16LE(p + 10), b.readUInt32LE(p + 20), b.readUInt16LE(p + 28), b.readUInt16LE(p + 30), b.readUInt16LE(p + 32), b.readUInt32LE(p + 42)];
    const from = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28), data = b.subarray(from, from + size);
    out.push([b.toString("utf8", p + 46, p + 46 + nl), how ? zlib.inflateRawSync(data) : data]);
    p += 46 + nl + xl + cl;
  }
  return out;
}

const bare = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
const isPages = (h) => /^(?:pp?\.|págs?\.)\s*\d/i.test(h ?? "");
const plain = (h) => h.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&(?:\w+|#\w+);/g, " ");
const LONG = 14;

/** The chapters of an EPUB, with the first words that are read in each */
function chaptersOf(epub) {
  const files = new Map(unzip(epub).filter(([n]) => /\.x?html$/.test(n)).map(([n, d]) => [n.split("/").pop(), d.toString("utf8")]));
  return [...(files.get("nav.xhtml") ?? "").matchAll(/<li>\s*<a href="([^"#]*)#?([^"]*)">([^<]*)/g)].map(([, file, id, title]) => {
    const page = files.get(file) ?? "", at = id ? page.indexOf(`id="${id}"`) : page.indexOf("<body");
    return { title: plain(title).replace(/\s+/g, " ").trim(), first: bare(plain(at < 0 ? "" : page.slice(page.indexOf(">", at) + 1, at + 6000))).slice(0, LONG) };
  }).filter((c) => c.title && !isPages(c.title));
}

/** The text that the app keeps by pages, by the chapters that its EPUB had: each one begins at the paragraph with its first words, after the one
 *  before. null: more of them than `most` are not found. */
export function byChapters(sections, epub, most = 0.1) {
  const chapters = chaptersOf(epub), paras = [];
  for (const s of sections) {
    let inside = false; // (a verse, «::: verse … :::», is not cut)
    for (const text of s.text.split(/\n{2,}/)) {
      paras.push({ text, words: bare(text.replace(/^:::.*$/gm, "")).slice(0, LONG), whole: !inside });
      if ((text.match(/^:::/gm) ?? []).length % 2) inside = !inside;
    }
  }
  const from = (i) => { const w = []; for (let k = i; k < paras.length && w.length < LONG; k++) w.push(...paras[k].words); return w.slice(0, LONG); };
  const like = (a, b) => { let k = 0, n = 0; for (const w of a) { const j = b.indexOf(w, k); if (j >= 0 && j - k < 4) { n++; k = j + 1; } } return n / Math.max(1, a.length); };
  let at = 0, lost = 0;
  const starts = new Map();
  for (const c of chapters) {
    let best = -1, how = 0.6;
    for (let i = at; i < paras.length && how < 0.95; i++) if (paras[i].whole && paras[i].words.length) { const l = like(c.first, from(i)); if (l > how) (how = l), (best = i); }
    if (best < 0 || c.first.length < 4) { lost++; continue; }
    starts.set(best, c.title);
    at = best + 1;
  }
  if (!starts.size || lost > chapters.length * most) return null;
  const out = [{ heading: "", text: [] }];
  paras.forEach((p, i) => (starts.has(i) && out.push({ heading: starts.get(i), text: [] }), out.at(-1).text.push(p.text)));
  return out.map((s) => ({ heading: s.heading, text: s.text.join("\n\n") })).filter((s) => s.text.trim());
}

export function read(epub) {
  const pages = unzip(epub).filter(([name]) => /\.x?html$/.test(name)).map(([name, data]) => [name, data.toString("utf8")]);
  const nav = pages.find(([name]) => /nav/.test(name))?.[1] ?? "";
  const text = pages.filter(([name]) => !/nav|toc|cover/.test(name)).map(([, h]) => h.replace(/<head>[\s\S]*?<\/head>/g, "").replace(/<[^>]+>/g, " ").replace(/&(?:\w+|#\w+);/g, " ")).join("\n");
  return { words: text.normalize("NFC").match(/[\p{L}\p{M}]{2,}/gu) ?? [], chapters: [...nav.matchAll(/<li>\s*<a [^>]*>([^<]*)/g)].filter((m) => !/^(?:pp?\.|págs?\.)\s*\d/i.test(m[1])).length };
}
