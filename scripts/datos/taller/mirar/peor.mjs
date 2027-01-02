import fs from "node:fs"; const D = "O:/Gaudiya Vaisnavas DB/Taller de libros/harmonist/con-web/";
const all = fs.readdirSync(D).filter((f) => /^\d\d-/.test(f)).map((f) => ({ f, ...JSON.parse(fs.readFileSync(D + f)) })), known = new Map(), W = (t) => t.match(/[\p{L}\p{M}]+(?:['’]\p{L}+)?/gu) ?? [];
for (const b of all) for (const s of b.sections) if (s.web) for (const w of W(s.text)) known.set(w.toLowerCase(), (known.get(w.toLowerCase()) ?? 0) + 1);
const hand = new Set(fs.readdirSync("O:/Whispers/Bio-DataBase/scripts/datos/taller/harmonist-a-mano").map((f) => f));
const A = all.flatMap((b) => b.sections.slice(1).filter((s) => !s.web && !/^Notices/.test(s.heading)).map((s) => { const w = W(s.text), bad = w.filter((x) => !(known.get(x.toLowerCase()) >= 2)); return { no: b.f.slice(0, -5), h: s.heading, n: w.length, bad: bad.length, p: bad.length / w.length, ex: [...new Set(bad)].slice(0, 9).join(" ") }; }));
const from = process.argv[2] ?? ""; for (const a of A.filter((a) => a.no.startsWith(from) && a.n > 60).sort((x, y) => y.p - x.p).slice(0, +(process.argv[3] ?? 40))) console.log(`${(a.p * 100).toFixed(1)}% ${a.no} ${a.h.slice(0, 46)} · ${a.n} · ${a.ex}`);
