import fs from "node:fs";
for (const id of process.argv.slice(2)) {
  const p = JSON.parse(fs.readFileSync(`acaryas/app-${id}.json`)).sections; console.log(`\n##### ${id}`, p.length);
  p.forEach((s, i) => {
    if (i < 2) return;
    const body = s.text.replace(/^## .*\n*/, ""), bad = [];
    if (/^[a-zāīūṛśṣ]/.test(body)) bad.push("START " + body.slice(0, 170).replace(/\n/g, "⏎"));
    if (!body.trim()) bad.push("EMPTY");
    for (const l of body.split("\n")) { if (/[%&'()*+][\dA-Z$%&'()*+]{3,}|\p{Ll}\p{Lu}\p{L}|[\d$%&]{2}[A-Z$%&]{2}|\b[A-ZĀĪŪṚṢŚ]{4,}(?:[ ’-]+[A-ZĀĪŪṚṢŚṆṬḌ]{2,}){1,}/u.test(l)) { const m = /[%&'()*+][\dA-Z$%&'()*+]{3,}|\p{Ll}\p{Lu}\p{L}|[\d$%&]{2}[A-Z$%&]{2}|\b[A-ZĀĪŪṚṢŚ]{4,}(?:[ ’-]+[A-ZĀĪŪṚṢŚṆṬḌ]{2,}){1,}/u.exec(l); bad.push("ODD " + l.slice(Math.max(0, m.index - 40), m.index + 110)); } }
    for (const b of bad) console.log(i, s.heading.slice(0, 50), "|", b);
  });
}
