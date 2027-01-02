import fs from "node:fs"; const [no, h, a = 0, b = 1e9] = process.argv.slice(2), D = "O:/Gaudiya Vaisnavas DB/Taller de libros/harmonist/con-web/";
const j = JSON.parse(fs.readFileSync(D + no + ".json")); for (const s of j.sections) if (s.heading.includes(h)) console.log("##", s.heading, s.web ? "[web]" : "[foto]", s.text.length, "\n" + s.text.slice(+a, +b));
