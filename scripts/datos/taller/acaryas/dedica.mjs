// The dedication of the four books: the same in all (its capitals came twice, or out of place)
import fs from "node:fs";
for (const id of [6671, 6672, 6673, 6674]) {
  const f = `listos/${id}.json`, d = JSON.parse(fs.readFileSync(f, "utf8"));
  let t = d.sections[0].text;
  t = t.replace(/(with the following words:\n\n)[\s\S]*?(::: verse\nśrī gauḍīya-vedānta)/, "$1**DEDICATED TO MY HOLY MASTER**\n\n$2");
  t = t.replace(/(aṣṭottara-śata\n:::)[\s\S]*?\n\n(<small>)?(The best among the tenth)/, "$1\n\n**ŚRĪ ŚRĪMAD BHAKTI PRAJÑĀNA KEŚAVA GOSVĀMĪ MAHĀRĀJA**\n\n$2$3");
  d.sections[0].text = t;
  fs.writeFileSync(f, JSON.stringify(d));
  const i = t.indexOf("with the following words"); console.log(id, JSON.stringify(t.slice(i, i + 420)));
  d.sections.forEach((s, n) => { let open = 0; s.text.split("\n").forEach((l) => { if (/^:::\s*\w/.test(l)) { if (open) console.log("  open twice", id, n, l); open = 1; } else if (/^:::\s*$/.test(l)) open = 0; else if (l.startsWith(":::")) console.log("  odd close", id, n, l.slice(0, 80)); }); if (open) console.log("  not closed", id, n, s.heading); });
}
