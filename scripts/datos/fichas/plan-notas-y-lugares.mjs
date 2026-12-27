// One plan for campos-fechas.mjs: the working notes under «About this record:» (sobre-la-ficha.mjs) and the places that
// were written where the dates go (27-12-2026).    node plan-notas-y-lugares.mjs <biodata.db> <sobre.json> <plan.json>
import { DatabaseSync } from "node:sqlite"; import fs from "node:fs"; const [file, sobre, out] = process.argv.slice(2); const db = new DatabaseSync(file, { readOnly: true });
const A = "appearance", D = "disappearance"; const PLACES = [ // [record, field that held a place, the place as it is now, as it stays]
  [96, A, "Hālisahara; Purī", "Born at Navadvīpa, raised at Hālisahar (Nandgram Dhām); Purī"],
  [289, A, "Navadvīpa", "Born in Rāḍha-deśa, Bengal (Caitanya-caritāmṛta Ādi 13.61; Nandgram Dhām); Navadvīpa"],
  [636, A, "Sankhanagar, Saptagrāma", "Born at Bheḍā (Bhāduyā), near Saptagrāma, Hooghly (Nandgram Dhām); Sankhanagar, Saptagrāma"],
  [861, A, "Kumārahaṭṭa, then Navadvīpa; Śrīpāṭa said to be at Dāiṅhāṭ (no trace of him there: Gauḍīya Vaiṣṇava Abhidhāna)", "Born at Kulāi on the Ajaya near Kaṭwā (one tradition), or at Buḍhana or Burangi in Śrīhaṭṭa (another) (Nandgram Dhām); Kumārahaṭṭa, then Navadvīpa; Śrīpāṭa said to be at Dāiṅhāṭ (no trace of him there: Gauḍīya Vaiṣṇava Abhidhāna)"],
  [1075, A, "Tirhut (Trihuta), born; Purī, with Lord Caitanya", "Born at Tirhut (Trihuta, north Bihar), in a brāhmaṇa family (Nandgram Dhām); Purī, with Lord Caitanya"],
  [2448, A, null, "Born in Khulna district, East Bengal (Bangladesh); "], [2450, A, "Preacher and collector for the Gauḍīya Maṭha in Bengal", "Born at Gaṅgārāmapura village, Yaśohara (Jessore) district, Bengal; preacher and collector for the Gauḍīya Maṭha in Bengal"],
  [2451, A, null, "Born at Vānarīpāḍā village, Bariśāla (Variśāla) district, East Bengal; "], [2452, A, "Peḍo, Howrah; business in the 24 Parganas", "Born at Peḍo village, Kānpura, Howrah district (West Bengal); business in the 24 Parganas"],
  [2458, A, null, "Born at Deyāḍā village, Yaśohara district (East Bengal), in the Vasu family; "],
  [989, D, "", "Samādhi at Ūñcāgāṁv, near Varṣāṇā (Nandgram Dhām)"], [1095, D, "Śrī Raṅgam; Śrī Vṛndāvana", "Śrī Raṅgam; Śrī Vṛndāvana; samādhi there, behind Kālīya-ghāṭa (Nandgram Dhām)"],
  [1417, D, "Śāntipura and Māyāpura; married at Phuliyā", "Śāntipura and Māyāpura; married at Phuliyā; samādhi at Śāntipura, beside Śrī Advaita Ācārya's (Nandgram Dhām)"],
  [1856, D, "Pāṇihāṭi (24 Parganas), on the Gaṅgā", "Pāṇihāṭi (24 Parganas), on the Gaṅgā; samādhi there, beside a Deity of Madana-mohana (Nandgram Dhām)"],
  [1895, D, "Southern Karnataka (Daksinadi)", "Southern Karnataka (Daksinadi); samādhi at Mannur, on the Bhīmā near Kalaburagi (Gulbarga) (Nandgram Dhām)"],
];
const plan = new Map(); const of = (id) => { if (!plan.has(id)) plan.set(id, { id, name: db.prepare("SELECT name FROM persons WHERE id=?").get(id).name, set: {} }); return plan.get(id).set; };
for (const r of JSON.parse(fs.readFileSync(sobre, "utf8"))) of(r.id).notes = { from: r.before.notes, to: r.fields.notes };
for (const [id, field, was, now] of PLACES) { const p = db.prepare(`SELECT place, ${field} f FROM persons WHERE id=?`).get(id); if (was !== null && p.place !== was) { console.log("distinto", id, p.place); continue; } const s = of(id); s.place = { from: p.place, to: was === null ? now + p.place : now }; s[field] = { from: p.f, to: "" }; console.log(`#${id} ${field} «${p.f}» → place «${s.place.to}»`); }
const u = db.prepare("SELECT disappearance d FROM persons WHERE id=2157").get().d; if (u === "Not recorded / Unknown") of(2157).disappearance = { from: u, to: "" };
fs.writeFileSync(out, JSON.stringify([...plan.values()].sort((a, b) => a.id - b.id), null, 1)); console.log(plan.size, "fichas en el plan");
