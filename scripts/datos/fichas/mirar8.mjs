// node mirar8.mjs <db> <puerto> [--ver]     (27-12-2026, point 8 of the suggestions: «fichas para mirar»)
// Records that held several persons, one record each; two gurus put right in the tree; and the notes that said
// something else than the books. The unions of the same day are in mirar8-unir.json (unir.mjs), run BEFORE this,
// and mirar8-unir2.json AFTER it (the poet of the Govinda-maṅgala, once his record is only his).
// Every text is taken from the library: a text is only written if it is as it was read (else it says so).
// The second run changes nothing. --ver: only what it would do.
import { DatabaseSync } from "node:sqlite";
const [, , file, port = "9333", ver] = process.argv;
const db = new DatabaseSync(file, { readOnly: true });
const textOf = (d) => db.prepare("SELECT text FROM sections WHERE doc_id=? ORDER BY ordinal").all(d).map((s) => s.text).join("");
const D = "27-12-2026";
const from = (name, id) => `About this record:\nTaken out of the record «${name}» #${id}, which mixed several persons (${D}).`;
const kept = (others) => `About this record:\nThe record also held ${others}, now in records of their own (${D}).`;

const news = [], fields = [], texts = [];
/** the piece of a text from «a» to «b» (not included) */
const cut = (t, a, b) => { const i = t.indexOf(a); if (i < 0) return null; const j = b ? t.indexOf(b, i + a.length) : t.length; if (j < 0) throw new Error("no end: " + b); return t.slice(i, j).trim() + "\n"; };
/** «Name He was…», run together in the old text → a heading and its paragraph, for each */
const head = (t, name, title = name) => t.split(name + " ").map((x) => x.trim()).filter(Boolean).map((x) => `## ${title.toUpperCase()}\n\n${x}\n`).join("\n");
/** a text that loses pieces: [doc, what stays, [piece, record key or id, title, collection]…] */
const split = (doc, make) => { const t = textOf(doc); const r = make(t); if (r) texts.push({ doc, before: t, after: r.stay.trim() + "\n", pieces: r.pieces.map(([text, to, title, collection = "Fichas"]) => ({ text, to, title, collection })) }); };

// ── Govardhana #401: the father of Raghunātha dāsa, and two poets
news.push({ key: "govK", name: "Govardhana Dāsa (of Kesiāḍi)", place: [176, "diksa"], fields: { place: "Kesiāḍi, Medinīpura", guru: "Dāmodara Gosvāmī (dīkṣā)", notes: `Of the family of Śyāmānanda Prabhu, born at Kesiāḍi; a disciple of Dāmodara. He also wrote padas (Rasika-maṅgala; Medinīpurera Itihāsa, p. 604).\n\n${from("Govardhana Dāsa", 401)}` } });
news.push({ key: "govJ", name: "Govardhana Dāsa (singer of Śrī Gokulacandra at Jaipur)", tag: "Poetas", fields: { place: "Jaipur", disappearance: "1778 AD", notes: `A Gauḍīya poet, head of the kīrtana party of Śrī Śrī Gokulacandra at Jaipur.\n\n${from("Govardhana Dāsa", 401)}` } });
fields.push([401, ["Govardhana Dāsa"], { name: "Govardhana Dāsa (Majumadāra)", aka: "Govardhana Majumadāra, Govardhana Majumdār", place: "Saptagrāma", guru: "", disappearance: "", notes: `The landlord of Saptagrāma, father of Raghunātha dāsa Gosvāmī and younger brother of Hiraṇya (Caitanya-caritāmṛta Madhya 16.217–222). Haridāsa Ṭhākura was brought to the assembly of the two brothers (Antya 3.165–177).\n\n${kept("two poets of the same name, Govardhana of Kesiāḍi and the singer of Jaipur")}` }]);
split(405, (t) => { const H = "## GOVARDHANA DĀSA\n\n"; const b = cut(t, H + "He was the Gauḍīya", H + "In Rasika-maṅgala"), c = cut(t, H + "In Rasika-maṅgala"); return b && c && { stay: t.slice(0, t.indexOf(H + "He was the Gauḍīya")), pieces: [[b, "govJ", "Govardhana Dāsa"], [c, "govK", "Govardhana Dāsa"]] }; });
split(7214, (t) => t.includes("This record also holds") && { stay: (t.slice(0, t.indexOf("## Govardhana, the singer of Jaipur")) + t.slice(t.indexOf("## Sources"))).replace(" This record also holds two poets of the same name, and its guru and its place are those of the second of them.", ""), pieces: [] });

// ── Viṣṇudāsa #1714: Kavīndra, the disciple of Kṛṣṇadāsa of Multān, the one of Orissa, the teacher of Nimāi
news.push({ key: "visM", name: "Viṣṇudāsa (disciple of Kṛṣṇadāsa of Multān)", place: [750, "diksa"], fields: { guru: "Kṛṣṇadāsa (Rāmadāsa) Punjabi", notes: `One of the five chief disciples of Kṛṣṇadāsa Kapūra of Multān, who built the temple of Madana-mohana: Gopāla Kṣatriya, Viṣṇudāsa, Rādhākṛṣṇa Cakravartī, Govinda Adhikārī and Mukunda Gosvāmī (Bhakti-ratnākara 2.464–471).\n\n${from("Viṣṇudāsa", 1714)}` } });
news.push({ key: "visO", name: "Viṣṇudāsa (of Orissa)", place: [164, "associate"], fields: { place: "Purī (Orissa)", notes: `A devotee of Orissa, whom Sārvabhauma Bhaṭṭācārya presented to the Lord when He came back from the South (Caitanya-caritāmṛta Madhya 10.45).\n\n${from("Viṣṇudāsa", 1714)}` } });
news.push({ key: "visN", name: "Viṣṇudāsa (teacher of Nimāi)", place: [164, "associate"], fields: { place: "Navadvīpa", notes: `A brāhmaṇa of Navadvīpa who taught Lord Gaurāṅga as a boy (Murāri Gupta 1.9.1; Caitanya-carita-mahākāvya 3.2; Vaiṣṇava-vandanā of Jīva 102, Devakīnandana 34, Vṛndāvana dāsa 34).\n\n${from("Viṣṇudāsa", 1714)}` } });
fields.push([1714, ["Viṣṇudāsa"], { name: "Viṣṇudāsa (Kavīndra)", aka: "Kavīndra Viṣṇudāsa", place: "Sanorā (Dhaka); Purī", guru: "Śrī Caitanya Mahāprabhu", notes: `Of Lord Caitanya's branch; he stayed with Him at Purī (Caitanya-caritāmṛta Ādi 10.149–151). A kāyastha of southern Rāḍha, son of Sadāśiva; it is said that by the Lord's order he settled at Sanorā, in Dhaka. The Gosvāmīs of his family brought many of the Gāro people to Vaiṣṇavism (Vīrabhūmi 8.3).\n\n${kept("four more: the disciple of Kṛṣṇadāsa of Multān, the devotee of Orissa and the teacher of Nimāi")}`.replace("four more", "three more") }]);
split(1732, (t) => { const p = (a, b) => cut(t, a, b), two = "Viṣṇudāsa He had two brothers", or = "Viṣṇudāsa A resident of Orissa", mu = "Viṣṇudāsa He was a disciple of the Vaiṣṇava devotee", te = "Viṣṇudāsa He was a brāhmaṇa from Navadvīpa"; if (t.indexOf(two) < 0) return null;
  return { stay: t.slice(0, t.indexOf(two)), pieces: [[p(two, or), 2001], [p(or, mu), "visO"], [p(mu, te), "visM"], [p(te), "visN"]].map(([x, to]) => [head(x, "Viṣṇudāsa"), to, "Viṣṇudāsa"]) }; });
split(7226, (t) => t.includes("This record gathers") && { stay: t.replace("This record gathers several devotees called **Viṣṇudāsa**. The first is **Kavīndra Viṣṇudāsa**, who lived with Lord Caitanya at Purī.", "**Kavīndra Viṣṇudāsa** lived with **Lord Caitanya** at Purī, and by His order settled at **Sanorā**, in Dhaka.").replace("## Others of this name\n", "## Others of this name\nEach has a record of his own.\n\n").replace(" He has his own record, #2001.", " (#2001)").replace("The guru and the place in the lineage of this record are his.", "The guru is #750, who built the temple of Madana-mohana."), pieces: [] });

// ── Śyāmadāsa #1527: the poet of the Govinda-maṅgala, the brother of Kṛṣṇadāsa Kavirāja, the disciples of Rasikānanda
news.push({ key: "syaB", name: "Śyāmadāsa (brother of Kṛṣṇadāsa Kavirāja)", family: [[759, "younger brother"]], fields: { place: "Jhāmaṭapura, near Naihāṭi", notes: `The brother of Śrīla Kṛṣṇadāsa Kavirāja Gosvāmī, who had «firm faith in Lord Caitanya but only a dim glimmer of faith in Lord Nityānanda» and argued with Mīnaketana Rāmadāsa (Caitanya-caritāmṛta Ādi 5.161–181). The Caitanya-caritāmṛta does not give his name; the Gauḍīya Vaiṣṇava Abhidhāna calls him Śyāmadāsa.\n\n${from("Śyāmadāsa", 1527)}` } });
news.push({ key: "syaR", name: "Śyāmadāsa (nephew and disciple of Rasikānanda)", place: [1908, "diksa"], family: [[1908, "nephew"]], fields: { guru: "Rasikānanda Prabhu", notes: `Nephew and disciple of Rasikānanda Prabhu (Rasika-maṅgala, Paścima 14.119). The same book names six more Śyāmadāsas among his disciples, of whom nothing else is told (14.123, 14.140, 14.150, 14.153, 14.156, 14.161).\n\n${from("Śyāmadāsa", 1527)}` } });
fields.push([1527, ["Śyāmadāsa", "Śyāmadāsa (Duḥkhī Śyāma, poet of the Govinda-maṅgala)"], { name: "Śyāmadāsa (Duḥkhī Śyāma, poet of the Govinda-maṅgala)", aka: "Duḥkhī Śyāma, Duḥkhī Śyāma dāsa", place: "Hariharapura (Kedārakuṇḍa), east of Medinīpura", guru: "Śrī Śyāmānanda Prabhu", works: "Govinda-maṅgala (the tenth canto of the Śrīmad-Bhāgavatam); the Śrīmad-Bhāgavatam in verse", notes: `Son of Śrīmukha De and Bhavānī, kāyasthas of the Bharadvāja clan; a disciple of Śyāmānanda Prabhu, and like him called «Duḥkhī». He went singing his Govinda-maṅgala through the country of Medinīpura.\n\nAbout this record:\nThe record also held the brother of Kṛṣṇadāsa Kavirāja and the disciples of Rasikānanda, now in records of their own; and «Duḥkhī Śyāma Dāsa (composer of Govinda-maṅgala)» #228 was joined to it (${D}).` }]);
split(1544, (t) => { const see = 'Śyāmadāsa See "Bhāgavata', poet = "Śyāmadāsa He was a disciple of Śyāmānanda Prabhu", neph = "Śyāmadāsa He was the nephew and disciple", sri = "Śyāmadāsa He was a disciple in the spiritual lineage of"; if (t.indexOf(neph) < 0) return null;
  return { stay: "## ŚYĀMADĀSA\n\n" + cut(t, poet, neph).replace(/^Śyāmadāsa /, "").trim() + "\n\n## ŚYĀMADĀSA\n\n" + cut(t, sri).replace(/^Śyāmadāsa /, ""), pieces: [[cut(t, "## ŚYĀMADĀSA", see), "syaB", "Śyāmadāsa"], [head(cut(t, neph, sri), "Śyāmadāsa"), "syaR", "Śyāmadāsa"]] }; });
split(7224, (t) => { const b = "## The brother of Kṛṣṇadāsa Kavirāja", o = "## Other devotees of this name"; if (t.indexOf(b) < 0) return null; const bro = cut(t, b, o).replace(b, "## In short\n**Śyāmadāsa** was the younger brother of **Kṛṣṇadāsa Kavirāja Gosvāmī** (#759). For what he said of Lord Nityānanda, Kṛṣṇadāsa left home and went to Vṛndāvana.\n\n## The night at Jhāmaṭapura");
  return { stay: (t.slice(0, t.indexOf(b)) + t.slice(t.indexOf(o))).replace(" This record also holds the brother of Kṛṣṇadāsa Kavirāja and other devotees of the same name.", "").replace("and seven more of his disciples (14.123–161)", "and six more of his disciples (14.123–161)").replace("## Other devotees of this name\n", "## Other devotees of this name\n- The brother of **Kṛṣṇadāsa Kavirāja** (*Caitanya-caritāmṛta*, Ādi 5.161–181). He has his own record.\n"),
    pieces: [[bro.trim() + "\n\n## Sources\n*Caitanya-caritāmṛta*, Ādi 5.161–181; *Gauḍīya Vaiṣṇava Abhidhāna*, «Śyāmadāsa», in the text of this record.\n", "syaB", "Śyāmadāsa (brother of Kṛṣṇadāsa Kavirāja)", "Texto principal"]] }; });

// ── Mālatī #896: the wife of Rasikānanda, and Mālatī Ṭhākurāṇī
news.push({ key: "malT", name: "Mālatī Ṭhākurāṇī (wife of Rājendra)", place: [1466, "diksa"], family: [[811, "daughter"], [1223, "wife"]], fields: { place: "Kāñcanagaḍiyā", guru: "Śrīnivāsa Ācārya", notes: `A disciple of Śrīnivāsa Ācārya, of the śrīpāṭa of Kāñcanagaḍiyā. Daughter of Kumuda (Kalānidhi) Caṭṭa and wife of Rājendra; his other wife was Phullarī Ṭhākurāṇī (Karṇānanda 1).\n\n${from("Mālatī Devī", 896)}` } });
fields.push([896, ["Mālatī Devī"], { name: "Mālatī Devī (wife of Rasikānanda)", place: "Rohiṇī (Rayaṇī)", guru: "Śrī Śyāmānanda Prabhu", notes: `Wife of Rasikānanda and disciple of Śyāmānanda. They lived at the village of Rayaṇī and had many disciples of their own (Prema-vilāsa 20). The Bhakti-ratnākara (15.30) calls his wife Icchāmayī (#510), and the Rasika-maṅgala says that Śyāmadāsī was Icchā's Vaiṣṇava name. Whether Mālatī is the same person is not told.\n\n${kept("Mālatī Ṭhākurāṇī, the wife of Rājendra")}`.replace("in records of their own", "in a record of her own") }]);

// ── Mahānanda #890 and the mahā-pātra of the frontier
news.push({ key: "maha", name: "Mahā-pātra (officer of King Pratāparudra at the frontier of Orissa)", place: [164, "associate"], fields: { place: "The frontier of Orissa", notes: `The officer of King Pratāparudra who received the Lord at the frontier of Orissa when He was going to Vṛndāvana by way of Bengal, made peace with the Muslim governor and gave Him the way (Caitanya-caritāmṛta Madhya 16.156–175). His name is not told. Not Maṅgarāja Mahāpātra (#903).\n\n${from("Mahānanda Vidyābhūṣaṇa", 890)}` } });
fields.push([890, ["Mahānanda Vidyābhūṣaṇa"], { place: "", guru: "", notes: `A relative of Jayānanda, the author of the Caitanya-maṅgala. Nothing else is told of him.\n\n${kept("the mahā-pātra of the frontier of Orissa")}`.replace("in records of their own", "in a record of his own") }]);
split(897, (t) => { const a = "Mahapatra A devotee", b = "Mahāprabhu See 'Śrī Caitanya"; if (t.indexOf(a) < 0) return null; return { stay: t.slice(0, t.indexOf(a)), pieces: [[head(cut(t, a, t.includes(b) ? b : undefined), "Mahapatra", "Mahāpātra"), "maha", "Mahāpātra"]] }; });
split(7217, (t) => { const a = "## The mahā-pātra of the frontier", s = "## Sources"; if (t.indexOf(a) < 0) return null; const p = cut(t, a, s).replace(a, "## In short\nThe **mahā-pātra** was the officer of King **Pratāparudra** at the frontier of Orissa. He served **Lord Caitanya** there and opened the road to Bengal to Him. The *Caitanya-caritāmṛta* does not give his name.\n\n## At the frontier"), i = t.indexOf(" The rest of what this record holds");
  return { stay: t.slice(0, i) + "\n\n## Sources\n*Gauḍīya Vaiṣṇava Abhidhāna*, in the text of this record.\n", pieces: [[p + "\n" + t.slice(t.indexOf(s)).trim() + "\n", "maha", "Mahā-pātra (officer of King Pratāparudra at the frontier of Orissa)", "Texto principal"]] }; });

// ── Ātmārāma #62: the disciple of Śrīnivāsa, and the father of the author of the Prema-vilāsa
news.push({ key: "atmN", name: "Ātmārāma Dāsa (father of Nityānanda dāsa)", place: [1851, "associate"], fields: { place: "Śrīkhaṇḍa (śrīpāṭa)", notes: `A devotee of Nityānanda Prabhu, a vaidya of Śrīkhaṇḍa, poet and singer of kīrtana (Gaurapada-taraṅgiṇī, p. 51). His wife was Saudāminī, and their only child Nityānanda dāsa, who tells it in his Prema-vilāsa: «My father was Ātmārāma dāsa and my mother was Saudāminī».\n\n${from("Ātmārāma Dāsa", 62)}` } });
fields.push([62, ["Ātmārāma Dāsa"], { place: "Mathurā (his bhajana)", notes: `A disciple of Śrīnivāsa Ācārya, of the same village as Śyāmadāsa Caṭṭa; he did his bhajana at Mathurā with Śyāmasundara dāsa and Mathurā dāsa, disciples of the same guru (Karṇānanda 1).\n\n${kept("the father of Nityānanda dāsa, the author of the Prema-vilāsa")}`.replace("in records of their own", "in a record of his own") }]);
split(62, (t) => { const c = "## ĀTMĀRĀMA DĀSA\n\nHe was a devotee of nityānanda"; if (t.indexOf(c) < 0) return null; return { stay: t.slice(0, t.indexOf(c)), pieces: [[cut(t, c), "atmN", "Ātmārāma Dāsa"]] }; });
fields.push([1399, ["Saudāminī Devī"], { place: "Śrīkhaṇḍa", notes: `Mother of Nityānanda dāsa (before, Balarāma dāsa), who wrote the Prema-vilāsa, and wife of Ātmārāma dāsa. He says it himself: «My father was Ātmārāma dāsa and my mother was Saudāminī. I am their only child. When I had been a mere boy, my parents had passed away» (Prema-vilāsa, end of the book). Vaiṣṇava Biographies A-Z calls her Ātmārāma's sister.` }]);
fields.push([1046, ["Nityānanda Dāsa"], { aka: "Balarāma dāsa", guru: "Jāhnavā Mātā (dīkṣā), Vīracandra Prabhu (śikṣā)", notes: `Author of the Prema-vilāsa. What he tells of himself at the end of the book: his father was Ātmārāma dāsa and his mother Saudāminī, and he was their only child; they died when he was a boy. In a dream Jāhnavā Īśvarī told him not to be anxious, and to come to Khaḍadaha for initiation. He went; she initiated him and changed his name, Balarāma dāsa, to Nityānanda dāsa. Vīracandra Prabhu was his śikṣā-guru.` }]);

// ── only the data
fields.push([329, ["Ghanaśyāma Dāsa"], { aka: "", place: "Budhurī; Śrīkhaṇḍa", works: "Govinda-rati-mañjarī", notes: `A vaidya of Budhurī, son of Divyasiṁha and grandson of Govinda dāsa Kavirāja; disciple of Gati Govinda, the son of Śrīnivāsa Ācārya; author of the Govinda-rati-mañjarī.\n\nOthers of this name, not to be confused with him: Narahari Cakravartī (#977), author of the Bhakti-ratnākara, who also signed Ghanaśyāma dāsa; a son of Tulasīrāma dāsa (Karṇānanda 2); a disciple of Rasikānanda Prabhu (Rasika-maṅgala, Paścima 14.158); the author of the Bhakti-siddhānta-ratna; and the author of the poem Śrī Kṛṣṇa-vilāsa.` }]);
fields.push([1963, ["Mādhavī (wife of Raghu Cakravartī)"], { notes: `Wife of Raghu (Raghunātha, Rāghava) Cakravartī of Gopālapura. Her daughter Gaurāṅgapriyā, before called Padmāvatī, was the second wife of Śrīnivāsa Ācārya. In a dream an old, radiant brāhmaṇa from Śāntipura told her that Śrīnivāsa Ācārya was to be her daughter's husband (Bhakti-ratnākara 13; Gauḍīya Vaiṣṇava Abhidhāna).\n\nVaiṣṇava Biographies A-Z calls the daughter Lakṣmīpriyā; the Bhakti-ratnākara, Gaurāṅgapriyā.` }]);
fields.push([1786, ["Yavana Cara"], { notes: `«The yavana's spy»: his name is not told. The Muslim governor of the country beyond the frontier of Orissa sent him in disguise to the camp of Lord Caitanya, who was on His way to Vṛndāvana. He saw the Lord, and came back chanting and dancing like a madman; so the governor became a devotee (Caitanya-caritāmṛta Madhya 16.161–175).` }]);
fields.push([706, ["Śrī Kavi Karṇapūra"], { guru: "Śrīnātha Paṇḍita (dīkṣā), a disciple of Advaita Ācārya" }]);
fields.push([1459, ["Śrīnātha Cakravartī (Ācārya)"], { works: "Caitanya-mata-mañjuṣā (commentary on the Śrīmad-Bhāgavatam)" }]);

// ── the tree: [id, new parent or null (out), kind]; the lines; the family (the whole list of the record)
const tree = [[401, null], [890, null], [1714, 164, "associate"], [1527, 1535, "diksa"], [706, 1459, "diksa"]];
const links = [[574, []], [1046, [[1880, "siksa"]]]];
const family = [[896, [[1908, "wife"]]], [1527, []], [1399, [["atmN", "wife"]]], [1046, [[1399, "son"], ["atmN", "son"]]]];
const plan = { news, fields, texts, tree, links, family, ver: ver === "--ver" };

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
  for (const [id, want] of plan.links) if (JSON.stringify(lines(id, false).map((l) => [l.guru, l.kind]).sort()) !== JSON.stringify(want.map((w) => [...w]).sort())) { log.push("lines of " + id + ": " + JSON.stringify(want)); if (!ver) await inv("set_links", { id, links: want }); }
  for (const [id, want0] of [...plan.family, ...plan.news.filter((n) => n.family).map((n) => [n.key, n.family])]) { const want = want0.map(([r, w]) => [who(r), w]); if (JSON.stringify(lines(who(id), true).map((l) => [l.guru, l.note]).sort()) !== JSON.stringify([...want].sort())) { log.push("family of " + id + ": " + JSON.stringify(want)); if (!ver) await inv("set_family", { id: who(id), relatives: want }); } }
  return { log, ids };
} catch (e) { return { error: String(e?.stack ?? e), log }; } })()`;
ws.onmessage = (m) => { const r = JSON.parse(m.data).result; console.log(JSON.stringify(r?.result?.value ?? r, null, 1)); ws.close(); process.exit(0); };
ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression, awaitPromise: true, returnByValue: true } }));
