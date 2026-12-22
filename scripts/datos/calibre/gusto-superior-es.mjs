// node gusto-superior-es.mjs   (21-12-2026)
// «Un gusto superior» (OCR 90003) is in Spanish: the OCR corrector put Sanskrit letters on some Spanish words
// (tomāte, māsa, bāje, vācā…). Undo them in «O:\CHECK PDFS\ocr-tess\corregido\90003.txt" (whole words only).
import fs from "node:fs";
const F = "O:/CHECK PDFS/ocr-tess/corregido/90003.txt";
const MAPA = {
  "māsa": "masa", "Māsa": "Masa", "pāṇir": "panir", "Pāṇir": "Panir", "tomāte": "tomate", "tomā": "toma",
  "bāje": "baje", "Bāje": "Baje", "patatā": "patata", "ḍore": "dore", "vāso": "vaso", "vācā": "vaca",
  "grāsa": "grasa", "nāce": "nace", "anādir": "añadir", "āpta": "apta", "sinvergūenzas": "sinvergüenzas",
  "vergūenza": "vergüenza", "desagūes": "desagües", "degūellan": "degüellan", "antigūedad": "antigüedad",
  "lámīnas": "láminas", "británīca": "británica", "amáśelo": "amáselo", "Láveśe": "Lávese", "Derríta": "Derrita",
  "prasāādam": "prasādam", "puríīs": "purīs", "ghiī": "ghī", "Kṛṣṇna": "Kṛṣṇa", "Krsṣṇa": "Kṛṣṇa",
};
let t = fs.readFileSync(F, "utf8"), n = 0;
for (const [a, b] of Object.entries(MAPA))
  t = t.replace(new RegExp(`(?<![\\p{L}\\p{M}])${a}(?![\\p{L}\\p{M}])`, "gu"), () => (n++, b));
fs.writeFileSync(F, t);
console.log(`${n} palabras arregladas`);
