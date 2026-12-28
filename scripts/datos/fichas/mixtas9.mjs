// node mixtas9.mjs <db> <puerto> [--ver]     (28-12-2026: the last six mixed records, and the 14 «Dudas»)
// Six records that held several persons (#1238, #1046, #1384, #1537, #1737, #1521) and two of the doubts (#165, #1327),
// one record each; and what the books say of the other doubts. The two unions are in mixtas9-unir.json (unir.mjs), run
// BEFORE this. A text is only written if it is as it was read. The second run changes nothing. --ver: only what it would do.
import { DatabaseSync } from "node:sqlite";
const [, , file, port = "9333", ver] = process.argv;
const db = new DatabaseSync(file, { readOnly: true });
const textOf = (d) => db.prepare("SELECT text FROM sections WHERE doc_id=? ORDER BY ordinal").all(d).map((s) => s.text).join("");
const noteOf = (id) => db.prepare("SELECT notes FROM persons WHERE id=?").get(id).notes;
const D = "28-12-2026";
const from = (name, id) => `About this record:\nTaken out of the record «${name}» #${id}, which mixed several persons (${D}).`;
const kept = (others, where = "in records of their own") => `About this record:\nThe record also held ${others}, now ${where} (${D}).`;
const news = [], fields = [], texts = [];
/** the «## …» blocks of a text that say «what» */
const blocks = (t, what) => t.split(/(?=^## )/m).map((x) => x.trim()).filter((x) => x.includes(what)).join("\n\n") + "\n";
/** a text that loses pieces: what stays, [piece, record key or id, title, collection]… */
const split = (doc, make) => { const t = textOf(doc); const r = make(t); if (r) texts.push({ doc, before: t, after: r.stay.trim() + "\n", pieces: r.pieces.map(([text, to, title, collection = "Fichas"]) => ({ text, to, title, collection })) }); };
/** the notes without their «**Duda:**» paragraph, and what the books answer */
const solved = (id, name, answer, f = {}) => { const n = noteOf(id); if (!/\*\*Duda:\*\*/.test(n)) return; const rest = n.split("\n\n").filter((x) => !x.startsWith("**Duda:**")); const k = rest.findIndex((x) => x.startsWith("Nandgram Dhām:") || x.startsWith("About this record:")); if (answer) rest.splice(k < 0 ? rest.length : k, 0, answer); fields.push([id, [name], { ...f, notes: rest.join("\n\n") }]); };

// ── 1. Rāmabhadra #1238: four persons
news.push({ key: "ramN", name: "Rāmabhadra (son of Nityānanda Prabhu)", family: [[1851, "son"]], fields: { notes: `A son of Lord Nityānanda, who died at a young age (Narottama-vilāsa 13).\n\n${from("Rāmabhādra", 1238)}` } });
news.push({ key: "ramB", name: "Rāmabhadra (Nityānanda's branch, CC Ādi 11.53)", place: [1851, "disciple"], fields: { guru: "Śrī Nityānanda Prabhu", notes: `The seventy-second branch of Lord Nityānanda: «The dancer Gopāla was the seventy-first, Rāmabhadra the seventy-second, Gaurāṅga dāsa the seventy-third» (Caitanya-caritāmṛta Ādi 11.53).\n\n${from("Rāmabhādra", 1238)}` } });
news.push({ key: "ramV", name: "Rāmabhadra Cakravartī (brother of Viśvanātha Cakravartī)", place: [374, "diksa"], family: [[1723, "elder brother"]], fields: { guru: "Gopīkānta Ācārya", notes: `The elder brother of Śrīla Viśvanātha Cakravartī Ṭhākura, and a disciple of Gopīkānta, the son of Harirāma Ācārya (Narottama-vilāsa 12). Their other brother was Raghunātha (#2088).\n\n${from("Rāmabhādra", 1238)}` } });
fields.push([1238, ["Rāmabhādra"], { name: "Rāmabhadra (disciple of Śyāmānanda)", guru: "Śrī Śyāmānanda Prabhu", notes: `A disciple of Śyāmānanda Prabhu, of the śrīpāṭa of Balarampura (Prema-vilāsa 20).\n\n${kept("a son of Lord Nityānanda, a devotee of His branch and the elder brother of Viśvanātha Cakravartī")}` }]);
split(1249, (t) => t.includes("died at a young age") && { stay: blocks(t, "Balarampura"), pieces: [[blocks(t, "died at a young age"), "ramN", "Rāmabhadra"], [blocks(t, "1.11.53"), "ramB", "Rāmabhadra"], [blocks(t, "Viśvanātha"), "ramV", "Rāmabhadra"]] });

// ── 2. Nityānanda dāsa #1046: the author of the Prema-vilāsa, and three more
news.push({ key: "nitV", name: "Nityānanda Dāsa (son of Vaṁśīvadana Ṭhākura)", family: [[1623, "son"]], fields: { notes: `A brāhmaṇa, one of the two sons of Vaṁśīvadana Ṭhākura; his brother was Caitanya dāsa, the father of Rāmacandra (Rāmāi) and Śacīnandana (Gauḍīya Vaiṣṇava Abhidhāna).\n\n${from("Nityānanda Dāsa", 1046)}` } });
news.push({ key: "nitJ", name: "Nityānanda Dāsa (father of Jagadānanda Ṭhākura)", family: [[525, "father"]], fields: { place: "Śrīkhaṇḍa", notes: `A vaidya of Śrīkhaṇḍa, son of Paramānanda and father of the poet Jagadānanda Ṭhākura (Gauḍīya Vaiṣṇava Abhidhāna, «Jagadānanda Ṭhākura»).\n\nThe old text of this name calls him «the brother of Śrī Jagadānanda» and sends to the life of Jagadānanda; but there Nityānanda is the father, and the brothers are Sarvānanda, Kṛṣṇānanda and Saccidānanda.\n\n${from("Nityānanda Dāsa", 1046)}` } });
news.push({ key: "nitN", name: "Nityānanda Dāsa (disciple of Narottama)", place: [1010, "diksa"], fields: { guru: "Śrī Narottama dāsa Ṭhākura", notes: `A disciple of Śrīla Narottama dāsa Ṭhākura (Prema-vilāsa 20; Narottama-vilāsa 12).\n\n${from("Nityānanda Dāsa", 1046)}` } });
fields.push([1046, ["Nityānanda Dāsa"], { name: "Nityānanda Dāsa (author of the Prema-vilāsa)", disciples: "", notes: noteOf(1046).includes("About this record:") ? noteOf(1046) : `${noteOf(1046)}\n\n${kept("three more: the son of Vaṁśīvadana Ṭhākura, the father of Jagadānanda Ṭhākura and a disciple of Narottama")} It had Narottama Ṭhākura as his disciple: it was the other way round, and of another Nityānanda dāsa.` }]);
split(1055, (t) => t.includes("Vamsivadana") && { stay: blocks(t, "Vircandra-carita"), pieces: [[blocks(t, "Vamsivadana"), "nitV", "Nityānanda Dāsa"], [blocks(t, "Jagadānanda"), "nitJ", "Nityānanda Dāsa"], [blocks(t, "Narottama Ṭhākura"), "nitN", "Nityānanda Dāsa"]] });

// ── 3. Sarvānanda #1384: the poet, and the brother of Lord Nityānanda
news.push({ key: "sarN", name: "Sarvānanda (brother of Nityānanda Prabhu)", family: [[1851, "younger brother"], [439, "son"], [1066, "son"]], fields: { notes: `Son of Hāḍāi Paṇḍita and Padmāvatī, and a younger brother of Lord Nityānanda. They were seven brothers: Nityānanda, Kṛṣṇānanda, Sarvānanda, Brahmānanda, Pūrṇānanda, Premānanda and Viśuddhānanda (Prema-vilāsa 24).\n\n${from("Sarvānanda", 1384)}` } });
fields.push([1384, ["Sarvānanda"], { name: "Sarvānanda (brother of Jagadānanda Ṭhākura)", notes: `A Vaiṣṇava poet, a vaidya of the family of Mukunda Sarakāra of Śrīkhaṇḍa, and brother of the poet Jagadānanda Ṭhākura. It is said that he wrote a commentary on the Śrīmad-Bhāgavatam. Some say that he was born at Dakṣiṇakhaṇḍa; others, at Joflāi.\n\n${kept("the younger brother of Lord Nityānanda", "in a record of his own")}` }]);

// ── 4. Śyāmapriyā #1537: the wife of Sudhākara Maṇḍala, and the wife of Śyāmānanda
news.push({ key: "syaP", name: "Śyāmapriyā (wife of Śyāmānanda Prabhu)", family: [[1535, "wife"]], fields: { place: "Baḍa Balarampura", notes: `Wife of Śyāmānanda Prabhu and daughter of Jagannātha, of Baḍa Balarampura (Rasika-maṅgala, Dakṣiṇa). His other wives were Gaurāṅga dāsī (#319) and Yamunā Ṭhākurāṇī of Mayūrabhañja (Nandgram Dhām, «Śrīla Śyāmānanda Paṇḍita»).\n\n${from("Syamapriya", 1537)}` } });
fields.push([1537, ["Syamapriya"], { name: "Śyāmapriyā (wife of Sudhākara Maṇḍala)", place: "", guru: "Śrīnivāsa Ācārya", notes: `A disciple of Śrīnivāsa Ācārya, like all her family: her husband Sudhākara Maṇḍala and their sons Rādhāvallabha, Kāmadeva and Gopāla (Karṇānanda 1; Prema-vilāsa 20).\n\n${kept("the wife of Śyāmānanda Prabhu, whose village was Baḍa Balarampura", "in a record of her own")}` }]);

// ── 5. Vrajānanda #1737: the poet of Maṅgaladihi, and the son of Rasikānanda
news.push({ key: "vraR", name: "Vrajānanda (son of Rasikānanda Prabhu)", family: [[1908, "eldest son (Rasika-maṅgala)"]], fields: { notes: `The eldest son of Rasikānanda Prabhu (Rasika-maṅgala, Dakṣiṇa 11.35).\n\nThe lives of Rasikānanda name three sons, and Rādhānanda (#1165) as the eldest, with Kṛṣṇagovinda and Rādhākṛṣṇa. Whether Vrajānanda is another name of Rādhānanda is not told.\n\n${from("Vrajananda Ṭhākura", 1737)}` } });
fields.push([1737, ["Vrajananda Ṭhākura"], { name: "Vrajānanda Ṭhākura (Maṅgaladihi)", aka: "Vrajānanda", place: "Maṅgaladihi (Birbhum)", notes: `A Vaiṣṇava poet, grandson of Nayanānanda Ṭhākura of Maṅgaladihi. Song no. 127 of the Padakalpataru is by a Vrajānanda.\n\n${kept("the eldest son of Rasikānanda Prabhu", "in a record of his own")}` }]);

// ── 6. Śyāmadāsa Ācārya #1521: the son of Vyāsācārya, and three more
news.push({ key: "syaA", name: "Śyāmadāsa (son of Advaita Ācārya)", family: [[15, "son"], [2000, "son"]], fields: { aka: "Choṭo Śyāmadāsa", place: "His descendants, in Burdwan", notes: `Son of Advaita Ācārya and of Śrī Devī, his younger wife; known as «Choṭo Śyāmadāsa», the little one. Sītā Devī gave him the breast (Prema-vilāsa 24). His descendants live in the district of Burdwan.\n\nThe Advaita-prakāśa (11) tells it in another way: Śrī Devī's child was born dead, and Sītā gave her own newborn son, Kṛṣṇadāsa (Kṛṣṇa Miśra), to her to bring up.\n\n${from("Śyāmadāsa Ācārya", 1521)}` } });
news.push({ key: "syaK", name: "Śyāmadāsa Kavirāja (Śrīdāsa Kavirāja, disciple of Śrīnivāsa)", place: [1466, "diksa"], fields: { aka: "Śrīdāsa Kavirāja", guru: "Śrīnivāsa Ācārya", notes: `A disciple of Śrīnivāsa Ācārya, also known as Śrīdāsa Kavirāja (Karṇānanda 1). Whether he is Śrīdāsa (#1435), the brother of Gokulānanda, is not told.\n\n${from("Śyāmadāsa Ācārya", 1521)}` } });
news.push({ key: "syaM", name: "Śyāmadāsa Mohana (disciple of Rasikānanda)", place: [1908, "diksa"], fields: { guru: "Rasikānanda Prabhu", notes: `A disciple of Rasikānanda Prabhu (Rasika-maṅgala, Paścima 14.98).\n\n${from("Śyāmadāsa Ācārya", 1521)}` } });
fields.push([1521, ["Śyāmadāsa Ācārya"], { name: "Śyāmadāsa Ācārya (son of Vyāsācārya)", aka: "Śyāmadāsa Cakravartī", place: "Vana-viṣṇupura (śrīpāṭa)", notes: `Son of Vyāsācārya and Indumukhī, of Vana-viṣṇupura, and like them a disciple of Śrīnivāsa Ācārya. He was given the title «Cakravartī» (Karṇānanda 1).\n\nBhakti-ratnākara 14 (p. 1033): in a letter to Śrīnivāsa Ācārya, Jīva Gosvāmī calls him «Śrī Śyāmadāsācārya», devoted to the highest goal and learned; he asks Śrīnivāsa to discuss the truths of bhakti with him, and to examine and correct with his help the copies of the Gopāla-campū and other books being sent from Vraja.\n\n${kept("three more: the son of Advaita Ācārya, Śyāmadāsa Kavirāja and Śyāmadāsa Mohana")}` }]);
split(1538, (t) => { const b = "Śyāmadāsa Ācārya He was the son of Śrī Vyasacarya", i = t.indexOf(b); return i > 0 && { stay: "## ŚYĀMADĀSA ĀCĀRYA\n\n" + t.slice(i).replace("Śyāmadāsa Ācārya He was", "He was"), pieces: [[t.slice(0, i).trim() + "\n", "syaA", "Śyāmadāsa Ācārya"]] }; });

// ── Doubt 8. Caitanya dāsa #165: the son of Śivānanda Sena, and the priest of Govinda (the one of Cākundi is #293)
news.push({ key: "caiB", name: "Caitanya dāsa (priest of Govinda, disciple of Bhūgarbha)", place: [150, "diksa"], fields: { place: "Vṛndāvana", guru: "Bhūgarbha Gosvāmī", notes: `A disciple of Bhūgarbha Gosvāmī and a priest of the Deity of Govinda in Vṛndāvana; one of the devotees who wished to hear the last pastimes of the Lord, and asked Kṛṣṇadāsa Kavirāja to write them (Caitanya-caritāmṛta Ādi 8.68–72).\n\n${from("Caitanya dāsa", 165)}` } });
solved(165, "Caitanya dāsa", `Eldest son of Śivānanda Sena; his brothers were Rāmadāsa and Kavi Karṇapūra. «The three sons of Śivānanda Sena, named Caitanya dāsa, Rāmadāsa and Karṇapūra, were all heroic devotees of Lord Caitanya» (Caitanya-caritāmṛta Ādi 10.62). As a boy he invited the Lord at Purī, and gave Him what He liked (Antya 10.142–151).\n\nAbout this record:\nThe record had the guru of another Caitanya dāsa, the priest of Govinda in Vṛndāvana, now in a record of his own, and the village (Cākundi) of the father of Śrīnivāsa Ācārya, #293 (${D}).`, { name: "Caitanya dāsa (son of Śivānanda Sena)", aka: "", place: "Kāñcanapāḍā near Kumārahaṭṭa", guru: "", works: "Commentary on the Kṛṣṇa-karṇāmṛta; Caitanya-carita (according to Śrīla Bhaktisiddhānta Sarasvatī Ṭhākura)" });

// ── Doubt 9. Rūpa Kavirāja #1327: the disciple of Śrīnivāsa, and the one who was put out
news.push({ key: "rupX", name: "Rūpa Kavirāja (put out of the sampradāya)", place: [747, "diksa"], fields: { place: "The Surma valley; Rādhā-kuṇḍa; Khuriyā-grāma (Orissa)", guru: "Kṛṣṇacaraṇa Cakravartī (Narottama-vilāsa); Hemalatā Ṭhākurāṇī (as our ācāryas tell it)", notes: `The one who offended a great Vaiṣṇavī, taught a doctrine of his own and was put out of the Gauḍīya community; since then he is called «atibāḍī», the one who went too far. Śrīla Viśvanātha Cakravartī Ṭhākura refuted his teaching.\n\nNot the disciple of Śrīnivāsa Ācārya (#1327), of Birbhum, two generations before. One book, «Gauḍīya Vaiṣṇava Ācāryas» (vol. 1), makes one person of the two.\n\n${from("Rūpa Kavirāja", 1327)}` } });
fields.push([1327, ["Rūpa Kavirāja"], { name: "Rūpa Kavirāja (disciple of Śrīnivāsa)", place: "Birbhum (śrīpāṭa)", notes: `A disciple of Śrīnivāsa Ācārya, of Birbhum, and brother of Nimāi Kavirāja and Bhagavān Kavirāja (Bhakti-ratnākara 10.138). According to the Anurāga-vallī (7.45), Nimāi was the son of Bhagavān.\n\n${kept("the Rūpa Kavirāja who was put out of the sampradāya", "in a record of his own")}` }]);
split(7284, (t) => { const a = "## The one who fell", s = "## Sources"; if (!t.includes(a)) return null; const first = t.slice(t.indexOf("## The disciple of Śrīnivāsa") + "## The disciple of Śrīnivāsa".length, t.indexOf(a)).trim();
  return { stay: "## In short\n**Rūpa Kavirāja** was a disciple of **Śrīnivāsa Ācārya** (#1466), of a *vaidya* family of **Birbhum**. " + first + "\n\n## Not to be confused\nThe Rūpa Kavirāja who fell because he offended a great Vaiṣṇavī, and was put out of the *sampradāya*, lived two generations later. He has his own record.\n\n## Sources\n- *Bhakti-ratnākara* 10.138; *Anurāga-vallī* 7.45.\n",
    pieces: [["## In short\n**Rūpa Kavirāja** was a scholar of the *Bhāgavatam* who lived at Rādhā-kuṇḍa. He fell because he offended a great Vaiṣṇavī, and was put out of the *sampradāya*.\n\n" + t.slice(t.indexOf(a) + a.length, t.indexOf(s)).trim().replace(/^### /gm, "## ").replace("gives him another line:", "gives his line:") + "\n\n" + t.slice(t.indexOf(s)).replace(/\n- The record \(\*Bhakti-ratnākara\* 10\.138; \*Anurāga-vallī\* 7\.45\)\./, "").trim() + "\n", "rupX", "Rūpa Kavirāja (put out of the sampradāya)", "Texto principal"]] }; });

// ── The other doubts: what the books answer
solved(1762, "Yādavācārya Gosvāmī Or Yādava Miśra", "", { name: "Yādavācārya Gosvāmī (Yādava Miśra)", aka: "Yādava Ācārya, Yādava Miśra" });
split(7252, (t) => t.includes("(#1763)") && { stay: t.replace("**Yādavācārya** (#1763), of the branch", "**Yādavācārya**, of the branch"), pieces: [] });
solved(2185, "Govinda Cakravartī (Bhāvaka Cakravartī, of Borākulī)", `Not joined to «Govinda (disciple of Śrīnivāsa Ācārya)» #1968: the list of the Prema-vilāsa (20; English translation, pp. 87–89) has three Govindas among the disciples of Śrīnivāsa — Govinda Kavirāja; Govinda Cakravartī of Borākulī, «who got the title of Bhāvuka Cakravartī»; and one Govinda dāsa.`); if (fields.at(-1)[0] === 2185) fields.at(-1)[2].notes = fields.at(-1)[2].notes.replace(" Perhaps the same as «Govinda (disciple of Śrīnivāsa Ācārya)» of the Karṇānanda.", "");
fields.push([1968, ["Govinda (disciple of Śrīnivāsa Ācārya)"], { notes: noteOf(1968).replace("Perhaps Govinda dāsa Kavirāja, perhaps another.", "The list of the Prema-vilāsa (20) has three Govindas among his disciples: Govinda Kavirāja (#1960), Govinda Cakravartī of Borākulī (#2185) and one Govinda dāsa. The Karṇānanda does not say which of them this is.") }]);
fields.push([482, ["Haripriyā (alias Nandarāma)"], { notes: noteOf(482).includes("#974") ? noteOf(482) : noteOf(482).replace("\n\nAbout this record:", "\n\nNandinī Dāsī (#974) was also a kṣatriya of Haripura called Nandarāma, disciple of Sītā Devī, who dressed as a woman (Sītā-caritra). They may be one person; but the books give him another name, Haripriyā, and make him a disciple of Jaṅgalīpriyā, who was Nandinī's companion.\n\nAbout this record:") }]);
fields.push([974, ["Nandinī Dāsī"], { notes: noteOf(974) || "Nandarāma was her name before (Sītā-caritra of Lokanātha dāsa). Another Nandarāma of Haripura, also called Haripriyā, wrote the Kṛṣṇa-miśra-caritra (#482): they may be one person, but it is not proven." }]);
fields.push([365, ["Gopāla"], { name: "Gopāla (Nityānanda's branch, CC Ādi 11.50)", aka: "", place: "", guru: "Śrī Nityānanda Prabhu", disciples: "", works: "", notes: `The fifty-third branch of Lord Nityānanda: «Vasanta was the fifty-first, Navanī Hoḍa the fifty-second, Gopāla the fifty-third, Sanātana the fifty-fourth» (Caitanya-caritāmṛta Ādi 11.50).\n\nAbout this record:\nThe record said also that he lived at Śāntipura and was the son of Advaita Prabhu: that is Gopāla Miśra, #358. It had as well a disciple (Kṛṣṇa dāsa) and a book (Bhakti-ratnākara) without any source, and they were taken out (${D}).` }]);
solved(1358, "Sañjaya", "After the Lord's disappearance a Sañjaya was still among the devotees of Navadvīpa who blessed young Śrīnivāsa (Bhakti-ratnākara 4, p. 124). It must be he, and not Sañjaya Paṇḍita of Jalandi (#1357): the Caitanya-caritāmṛta names Sañjaya, with Vijaya, Murāri, Śuklāmbara and Dāmodara, among the inhabitants of Navadvīpa (Madhya 3.153–155).");
solved(1680, "Vijaya Dāsa Ākhariyā", "After the Lord's disappearance a Vijaya was still among the devotees of Navadvīpa who blessed young Śrīnivāsa (Bhakti-ratnākara 4, p. 124). The Caitanya-caritāmṛta names Vijaya among the inhabitants of Navadvīpa (Madhya 3.153–155), and no other Vijaya of the town is known.");
solved(1365, "Śaṅkara Paṇḍit", "After the Lord's disappearance young Śrīnivāsa met «Govinda and Śaṅkara» together in Purī (Bhakti-ratnākara 3, p. 108): the two personal servants of the Lord. Śaṅkara slept with the Lord's feet on his body (Caitanya-caritāmṛta Antya 19.68–74).", { name: "Śaṅkara Paṇḍita", aka: "Śaṅkara Paṇḍit" });
{ const n = noteOf(665), old = "In the presence of Jāhnavā devī and other devotees during the  installation ceremony of Śrī Rādhāvinoda at Śrīkhaṇḍa, Kānāi Ṭhākura offered sandals and  other items to the Lord as directed by Śrīnivāsa Ācārya."; if (/\*\*Duda/.test(n)) { if (!n.includes(old)) throw new Error("665: other notes"); solved(665, "Kānāi Ṭhākura", "The Abhidhāna puts this festival at Śrīkhaṇḍa and in the presence of Jāhnavā Devī: there, it says, Kānāi Ṭhākura offered sandals and other things to the Lord, as Śrīnivāsa Ācārya told him. The Bhakti-ratnākara, which tells it at length, puts it at Borākulī; Kānāi came from Śrīkhaṇḍa."); const f = fields.at(-1)[2]; f.notes = f.notes.replace(" " + old, ""); } }
solved(2186, "Cirañjīva Sena", "The forty-first branch of the tree of Lord Caitanya, one of the «big branches» of Śrīkhaṇḍa (Caitanya-caritāmṛta Ādi 10.78–79). The book Navadvīpa-dhāma says that he was Narahari's disciple.", { guru: "Śrī Caitanya Mahāprabhu" });

// ── the tree: [id, new parent or null (out), kind]; the lines; the family (the whole list of the record)
const tree = [[165, 164, "associate"], [769, 1325, "associate"], [2186, 164, "associate"]];
const links = [["rupX", [[497, "disciple"]]]];
const family = [[1737, [[1027, "grandson"]]], [1384, [[525, "brother"], ["nitJ", "son"]]]];
/** the tag «Dudas» comes off */
const untag = [165, 769, 1762, 2185, 1358, 1680, 1365, 665, 2186];
const plan = { news, fields, texts, tree, links, family, untag, ver: ver === "--ver" };

const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((p) => p.url.includes("localhost:1421") || p.url.includes("tauri.localhost"));
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
const expression = `(async () => { const log = []; try {
  const plan = ${JSON.stringify(plan)}, ver = plan.ver;
  const inv = window.__TAURI_INTERNALS__.invoke;
  const keys = ["name", "aka", "appearance", "disappearance", "place", "guru", "disciples", "works", "notes", "tags"];
  let rows = await inv("list_persons");
  const row = (id) => rows.find((p) => p.id === id);
  const wrong = plan.fields.filter(([id, names, f]) => !row(id) || ![...names, f.name].includes(row(id).name)).map(([id]) => id + " " + (row(id)?.name ?? "(none)"));
  if (wrong.length) return { error: "names do not match", wrong };
  const ids = {};
  for (const n of plan.news) {
    let id = rows.find((p) => p.name === n.name)?.id;
    if (!id) { log.push("NEW " + n.name); if (!ver) id = await inv("new_person", { fields: { ...Object.fromEntries(keys.map((k) => [k, ""])), ...n.fields, name: n.name } }); }
    ids[n.key] = id;
  }
  const who = (x) => (typeof x === "string" ? ids[x] : x);
  const full = async (doc) => { const d = await inv("get_doc", { id: doc }); if (d.doc.sections !== 1) throw new Error("doc " + doc + " has " + d.doc.sections + " parts"); return (await inv("get_sections", { docId: doc, from: 0, to: 0 }))[0].text; };
  for (const t of plan.texts) {
    const now = await full(t.doc);
    if (now.trim() !== t.before.trim()) { log.push("doc " + t.doc + ": other text than the one read"); continue; }
    for (const p of t.pieces) { log.push("doc " + t.doc + " → " + p.to + ": " + p.text.length + " letters"); if (ver) continue; const nd = await inv("create_doc", { personId: who(p.to), title: p.title, collection: p.collection }); await inv("save_section", { docId: nd, ordinal: 0, text: p.text }); }
    log.push("doc " + t.doc + ": " + t.before.length + " → " + t.after.length);
    if (!ver) await inv("save_section", { docId: t.doc, ordinal: 0, text: t.after });
  }
  for (const [id, , f] of plan.fields) {
    const p = await inv("get_person", { id });
    const now = Object.fromEntries(keys.map((k) => [k, p[k] ?? ""])), want = { ...now, ...f }, ch = keys.filter((k) => now[k] !== want[k]);
    if (ch.length) { log.push(id + " " + want.name + ": " + ch.join(", ")); if (!ver) await inv("update_person", { id, fields: want }); }
  }
  if (!ver) rows = await inv("list_persons");
  const put = async (id, parent, kind) => { const t = row(id)?.tree;
    if (parent === null) { if (t) { log.push(id + " out of the tree"); if (!ver) await inv("move_person", { id, place: null }); } return; }
    if (!t || t.parent !== parent) { log.push(id + " under " + parent + " (" + kind + ")"); if (!ver) { await inv("move_person", { id, place: { parent, before: null } }); await inv("set_tree_group", { ids: [id], group: "" }); } }
    if (!t || t.kind !== kind) { if (!ver) await inv("set_tree_kind", { id, kind }); } };
  for (const [id, parent, kind] of plan.tree) await put(id, parent, kind);
  if (!ver) for (const n of plan.news) { if (n.place) await put(ids[n.key], ...n.place); if (n.tag && !row(ids[n.key]).tags.includes(n.tag)) await inv("set_tag", { ids: [ids[n.key]], tag: n.tag, on: true }); }
  const lines = (id, fam) => (row(id)?.links ?? []).filter((l) => (l.kind === "family") === fam);
  for (const [k, want] of plan.links) { const id = who(k); if (JSON.stringify(lines(id, false).map((l) => [l.guru, l.kind]).sort()) !== JSON.stringify(want.map((w) => [...w]).sort())) { log.push("lines of " + id + ": " + JSON.stringify(want)); if (!ver) await inv("set_links", { id, links: want }); } }
  for (const [id, want0] of [...plan.family, ...plan.news.filter((n) => n.family).map((n) => [n.key, n.family])]) { const want = want0.map(([r, w]) => [who(r), w]); if (JSON.stringify(lines(who(id), true).map((l) => [l.guru, l.note]).sort()) !== JSON.stringify([...want].sort())) { log.push("family of " + id + ": " + JSON.stringify(want)); if (!ver) await inv("set_family", { id: who(id), relatives: want }); } }
  for (const id of plan.untag) if (row(id)?.tags.includes("Dudas")) { log.push(id + " without «Dudas»"); if (!ver) await inv("set_tag", { ids: [id], tag: "Dudas", on: false }); }
  return { log, ids };
} catch (e) { return { error: String(e?.stack ?? e), log }; } })()`;
ws.onmessage = (m) => { const r = JSON.parse(m.data).result; console.log(JSON.stringify(r?.result?.value ?? r, null, 1)); ws.close(); process.exit(0); };
ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression, awaitPromise: true, returnByValue: true } }));
