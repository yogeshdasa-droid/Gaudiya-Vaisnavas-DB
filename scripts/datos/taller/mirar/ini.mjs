// beginnings of the articles of a volume: node ini.mjs <vol> [chars]
import fs from "node:fs"; const [v, n = 130] = process.argv.slice(2), D = "O:/Gaudiya Vaisnavas DB/Taller de libros/harmonist/cortado/";
for (const f of fs.readdirSync(D).filter((f) => f.startsWith(v + "-") && f.endsWith(".json"))) { const j = JSON.parse(fs.readFileSync(D + f)); console.log("##", j.title); for (const s of j.sections) if (!/^(Notices|Contents)/.test(s.heading)) console.log("  [" + s.heading + "] " + s.text.slice(0, +n).replace(/\n+/g, " ¶ ") + " …… " + s.text.slice(-50).replace(/\n+/g, " ¶ ")); }
