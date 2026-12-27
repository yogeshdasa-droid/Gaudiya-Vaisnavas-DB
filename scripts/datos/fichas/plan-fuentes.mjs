// The fields that gave as their source «the record's text» (27-12-2026): the book it comes from. Nearly all are entries of «Vaiṣṇava Biographies
// A-Z» (seen one by one: their text has the entry's title in capitals), and where the entry names its own source, that one goes first.
// node plan-fuentes.mjs <biodata.db> <plan.json>   → the plan, for ../campos-fechas.mjs <plan.json> <port>; the notes of the lines, in LINES below,
// are told at the end, for set_line_info.
import { DatabaseSync } from "node:sqlite"; import fs from "node:fs";
const [file, out] = process.argv.slice(2), db = new DatabaseSync(file, { readOnly: true });
const AZ = "Vaiṣṇava Biographies A-Z", VB = "«Vaisnava's Biographies»";
const A = "appearance", D = "disappearance", N = "notes";
const THIS = /the record['’]s (?:own )?(texts?)\b/gi;
// [record, field, what there is, what stays]
const OWN = [
  [12, A, "(Udaya-kāhānī) (the record's text)", "(Udaya-kāhānī, in Bhakti Movement in Orissa pp. 73-75)"],
  [80, A, "the record's text", `Gaurāṅga-sevaka vol. 7 no. 6, in ${AZ}`],
  [93, A, "the record's text", `Gauḍīya Vaiṣṇava Jīvana p. 333, in ${AZ}`], [93, D, "the record's text", `Gauḍīya Vaiṣṇava Jīvana p. 333, in ${AZ}`],
  [155, A, "the record's text", "his biography, of the Gopīnātha Gauḍīya Maṭha"],
  [160, D, "the record's text", `${AZ}, which names «GBJ» pp. 187-189`],
  [494, A, "the record's text", "Viśvakoṣa vol. 22, pp. 524-525"], [494, D, "(Viśvakoṣa vol. 22) (the record's text)", "(Viśvakoṣa vol. 22, pp. 524-525)"],
  [533, A, "Prema-vilāsa 24) (the record's text)", `Prema-vilāsa 24; ${AZ})`],
  [602, A, "the record's text", "Viśvakoṣa vol. VI, pp. 660-661"], [602, D, "the record's text, after the Viśvakoṣa", "Viśvakoṣa vol. VI, pp. 660-661"],
  [639, N, "one of the record's texts says they are not the same", "another account, and Śrīla Bhaktisiddhānta Sarasvatī's Anubhāṣya, say they are not the same"],
  [760, A, "(Advaita-prakāśa 11) (the record's text)", `(Advaita-prakāśa 11, in ${AZ})`],
  [773, A, "the record's text", `Murshidabad Kathā 4.388, in ${AZ}`],
  [912, D, "the record's text, after Growse", "Growse, Mathurā p. 145"],
  [1164, A, "the record's text", `Rasikamaṅgala Paścima 14.27, 31-33, in ${AZ}`],
  [1200, A, "the record's texts", "Nandgram Dhām"],
  [1330, A, "(Prema-vilāsa) (the record's text)", `(Prema-vilāsa, in ${AZ})`],
  [1378, A, "the record's texts", "the Gauḍīya calendar; Nandgram Dhām"],
  [1478, A, "the record's text", "his own presentation"], [1803, A, "the record's text", "his own presentation"],
  [1727, N, "The record's text breaks off here.", `The entry of ${AZ} breaks off here.`],
  [1740, A, "one of the record's texts: about 1440 Śaka", `about 1440 Śaka: ${AZ}`],
  [1781, A, "the record's text; another text: about 953", "from two lives of his, one says 918 and the other about 953"],
  [1813, N, "The record's text gives a sermon version", `${VB} gives a sermon version`],
  [1815, D, "two of the record's texts: Kārttika śukla aṣṭamī (the Gauḍīya calendar", "Nandgram Dhām and another life: Kārttika śukla aṣṭamī (the Gauḍīya calendar"],
  [1818, A, "the record's text", VB], [1818, D, "the record's text", VB], [1849, D, "the record's text", VB],
  [1871, A, "the record's text", `Śrī Gaurāṅga Sevaka vol. 10 no. 5, in ${VB}`], [1871, D, "the record's text", `Śrī Gaurāṅga Sevaka vol. 10 no. 5, in ${VB}`],
  [1975, A, "the record's text", "Viśvakoṣa vol. VII, pp. 248-253"],
];
const KEEP = new Set(["969 the record's text took them as one"]); // said about the record itself, and it is so
const plan = [];
for (const p of db.prepare("SELECT * FROM persons ORDER BY id").all()) {
  const set = {};
  for (const f of ["place", A, D, "guru", "disciples", "works", N]) {
    const from = p[f] ?? ""; let to = from;
    for (const [, , was, now] of OWN.filter(([id, g]) => id === p.id && g === f)) if (to.split(was).length === 2) to = to.replace(was, () => now); else if (!to.includes(now)) console.log("no está:", p.id, f, was);
    to = to.replace(THIS, (m, _w, at) => ([...KEEP].some((k) => k.startsWith(p.id + " ") && to.slice(at).startsWith(k.slice(String(p.id).length + 1))) ? m : AZ));
    if (to !== from) set[f] = { from, to };
  }
  if (Object.keys(set).length) plan.push({ id: p.id, name: p.name, set });
}
fs.writeFileSync(out, JSON.stringify(plan, null, 1));
console.log(plan.length, "fichas en el plan,", plan.reduce((n, p) => n + Object.keys(p.set).length, 0), "campos");
