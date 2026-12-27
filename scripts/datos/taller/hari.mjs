// A book whose text in the app is better read than the workshop's, but with «Haṁ» for «Hari» and «Kaḥ» for «Kali» (corregir-ocr.mjs, of
// December): the text of the app, with those words as the workshop read them in the photo, one by one, by the words around them. Where the
// photo says «Haṁ» (a mantra), or its place is not found, nothing is changed. It only reads the library.   (27-12-2026)
//   node hari.mjs <folder> <id,id>     reads <folder>/<id>.json (pone.mjs) and writes it again with the text of the app, corrected
//   node hari.mjs --cuenta <id,id>     only how many there are in the app
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const [dir, ids] = process.argv.slice(2);
const db = new DatabaseSync(path.join(process.env.APPDATA, "com.whispers.biodata", "biodata.db"), { readOnly: true, timeout: 30000 });
const secs = db.prepare("SELECT heading, text FROM sections WHERE doc_id = ? ORDER BY ordinal");
const fold = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const words = (s) => [...s.matchAll(/[\p{L}\p{M}]+/gu)].map((m) => ({ w: fold(m[0]), raw: m[0], at: m.index }));
const BAD = /^(Haṁ|haṁ|Kaḥ|kaḥ)/, GOOD = { ham: "hari", kah: "kali" };
for (const id of ids.split(",").map(Number)) {
  const was = secs.all(id).map((s) => ({ ...s }));
  if (dir === "--cuenta") {
    const t = new Map();
    for (const s of was) for (const x of words(s.text)) if (BAD.test(x.raw)) t.set(x.raw, (t.get(x.raw) ?? 0) + 1);
    console.log(`#${id}`, [...t].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([w, k]) => `${w} ${k}`).join(", ") || "ninguna");
    continue;
  }
  const file = `${dir}/${id}.json`, book = JSON.parse(fs.readFileSync(file, "utf8"));
  if (book.mixed) { console.log(`#${id}: ya estaba hecho`); continue; }
  const now = words(book.sections.map((s) => s.text).join("\n")), where = new Map();
  now.forEach((x, i) => { if (/^(?:hari|kali|ham|kah)/.test(x.w)) (where.get(x.w.slice(0, 2)) ?? where.set(x.w.slice(0, 2), []).get(x.w.slice(0, 2))).push(i); });
  const total = was.reduce((n, s) => n + words(s.text).length, 0);
  let before = 0, changed = 0; const kept = [], shown = [];
  for (const s of was) {
    const w = words(s.text), cuts = [];
    w.forEach((x, i) => {
      if (!BAD.test(x.raw)) return;
      // the word of the photo with the most words around it in common (six at each side, one of difference allowed in their place)
      let best = 0, at = -1;
      for (const j of where.get(x.w.slice(0, 2)) ?? []) {
        if (Math.abs(j / now.length - (before + i) / total) > 0.05) continue;
        let score = 0;
        for (let k = -6; k <= 6; k++) if (k && w[i + k] && [0, 1, -1].some((d) => now[j + k + d]?.w === w[i + k].w)) score++;
        if (score > best) (best = score), (at = j);
      }
      const read = at >= 0 && best >= 5 ? now[at] : null, want = GOOD[x.w.slice(0, 3)];
      if (!read?.w.startsWith(want)) { kept.push(`${x.raw} (${read ? read.raw : "?"}, ${best})`); return; }
      const good = x.raw.replace(BAD, (m) => (m[0] === m[0].toUpperCase() ? want[0].toUpperCase() + want.slice(1) : want));
      cuts.push([x.at, x.raw.length, good]);
      if (shown.length < 6 && changed % 25 === 0) shown.push(`${s.text.slice(Math.max(0, x.at - 45), x.at).replace(/\n+/g, " / ")}[${x.raw} → ${good}]${s.text.slice(x.at + x.raw.length, x.at + x.raw.length + 35).replace(/\n+/g, " / ")}`);
      changed++;
    });
    for (const [a, n, good] of cuts.reverse()) s.text = s.text.slice(0, a) + good + s.text.slice(a + n);
    before += w.length;
  }
  const sum = new Map(); for (const k of kept) { const t = k.replace(/, \d+/, ""); sum.set(t, (sum.get(t) ?? 0) + 1); }
  fs.writeFileSync(file, JSON.stringify({ ...book, mixed: true, sections: was }, null, 1));
  console.log(`#${id} «${book.title}»: ${changed} corregidas, ${kept.length} como estaban: ${[...sum].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([t, n]) => `${t} ×${n}`).join(", ")}\n  ${shown.join("\n  ")}`);
}
