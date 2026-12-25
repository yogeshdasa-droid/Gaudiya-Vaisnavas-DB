// the titles of the chapters, from the files the verses came from → src/data/verse-chapters.json  {"BG":{"2":"…"},"SB":{"10.14":"…"},"CC":{"Madhya.8":"…"}}
// (SB 11.3–31 and SB 12 have none there: they stay without)
import fs from "node:fs";
const root = "O:/Whispers/versos/vedabase/datos";
const LILA = { adi: "Ādi", madhya: "Madhya", antya: "Antya" };
const out = { BG: {}, SB: {}, CC: {} };
for (const b of ["bg", "sb", "cc"])
  for (const f of fs.readdirSync(`${root}/${b}`).sort((a, z) => a.localeCompare(z, undefined, { numeric: true }))) {
    const c = JSON.parse(fs.readFileSync(`${root}/${b}/${f}`, "utf8"));
    if (!c.title) continue;
    const title = c.title.replace(/\s+/g, " ").trim();
    if (b === "bg") out.BG[c.part] = title;
    else if (b === "sb") out.SB[`${c.part}.${c.chapter}`] = title;
    else out.CC[`${LILA[c.part]}.${c.chapter}`] = title;
  }
const lines = Object.entries(out).map(([k, v]) => `  ${JSON.stringify(k)}: {\n${Object.entries(v).map(([n, x]) => `    ${JSON.stringify(n)}: ${JSON.stringify(x)}`).join(",\n")}\n  }`);
fs.writeFileSync("o:/Whispers/Bio-DataBase/src/data/verse-chapters.json", `{\n${lines.join(",\n")}\n}\n`);
console.log(Object.entries(out).map(([k, v]) => `${k} ${Object.keys(v).length}`).join(", "));
console.log(out.BG[2], "|", out.SB["10.14"], "|", out.CC["Madhya.8"]);
