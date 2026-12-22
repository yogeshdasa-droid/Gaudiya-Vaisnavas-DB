// node ficha-bgv.mjs [puerto] [--dry]   (21-12-2026, Whisper: «hazle la ficha a Bhakti Gaurava Vaikhānasa Gosvāmī Mahārāja»)
// New record for Śrīla Bhakti Gaurava Vaikhānasa Gosvāmī Mahārāja (Ujjvaleśvara Ratha, Ujjvalarasānanda dāsa), sannyāsa
// disciple of Śrīla Bhakti Siddhānta Sarasvatī (#124, dīkṣā) and sannyāsa-guru of many godbrothers. Sannyāsa lines to him
// from #1794 Bhakti Dayita Mādhava, #1799 Bhakti Pramoda Purī and #2438 Bhakti Jīvana Janārdana (their records already
// name him). #810 Kumuda Santa is NOT changed (his record: sannyāsa from Yāyāvara; Harmonist 2011: from Vaikhānasa).
// His name in the Texto principal of #2438 (doc 7022) becomes a link. «Texto principal» with the sources.
// NOT the same as «Śrīpād B. V. (Bhaktivedānta) Vaikhānas Mahārāja», a disciple of Śrīla Nārāyaṇa Gosvāmī Mahārāja.
// Sources: Mis amados maestros (#6662, two articles of Śrī Caitanya-vāṇī: «Excepcionalmente brillante…», by Bhakti
// Vallabha Tīrtha Mahārāja, and «Viraha mahotsava…», under Bhakti Pramoda Purī Mahārāja); Ācārya Kesarī (#5802);
// Navadvīpa-dhāma (#5843); Śrī Caitanya & His Associates (#6396, #6625); Harmonist Kārtika 2010 (#6050) and Vyāsa-pūjā
// 2011 (#6043); Śrī Guru Pūjā 2002 (#6266); record text of Bhakti Vaibhava Purī (#3290); lectures of Śrīla Nārāyaṇa
// Gosvāmī Mahārāja (1996-03-04 WVA, 2003-02-21). Twice = nothing new.
const args = process.argv.slice(2);
const dry = args.includes("--dry");
const port = args.find((a) => /^\d{4,5}$/.test(a)) || "9336";
const NAME = "Bhakti Gaurava Vaikhānasa Gosvāmī Mahārāja";
const GURU = 124;
const SANNYASA_OF = [1794, 1799, 2438];
const fields = {
  name: NAME,
  aka: "Vaikhānasa Mahārāja, Bhakti Gourav Vaikhanas Maharaja, Ujjvaleśvara Ratha («Pāṭa-yoṣī», birth name), Ujjvalarasānanda dāsa (dīkṣā name)",
  appearance: "Kārtika kṛṣṇa-pratipadā (the year is not given), at Baḍagaḍa-grāma, Gañjām district (Orissa), in a family of brāhmaṇas, royal priests of Baḍagaḍa",
  disappearance: "",
  place: "Śrī Sārasvata Āśrama, Gauñju-grāma, near Brahmapura / Berhampur, Gañjām (founded by him; Śrī Śrī Guru-Gaurāṅga Rādhā-Govinda-jīu); before, a wandering preacher all over India",
  guru: "Śrīla Bhakti Siddhānta Sarasvatī Ṭhākura Prabhupāda (harināma and dīkṣā at Māyāpura, 1933; tridaṇḍa-sannyāsa on Gaura-pūrṇimā, 1 March 1934, at the Yogapīṭha, Māyāpura; Śrīla Prabhupāda chose his name)",
  disciples: "Sannyāsa to his godbrothers Bhakti Dayita Mādhava Mahārāja (Gaura-pūrṇimā 1944, Ṭoṭā-Gopīnātha, Purī), Bhakti Pramoda Purī Mahārāja (Cāṁpāhāṭi), Bhakti Jīvana Janārdana Mahārāja, Bhakti Saudha Āśrama Mahārāja, Bhakti Śaraṇa Śānta Mahārāja and others; Oriya disciples at Gañjām",
  works: "A paddhati (manual of rites; Ācārya Kesarī cites it on the Vaiṣṇava śrāddha)",
  notes: "Rāja-guru and court poet (śreṣṭha-sabhākavi) of the king of Baḍagaḍa, married, before meeting Śrīla Prabhupāda. Installed, by heart, the Deities of all the branches of the Śrī Caitanya Gauḍīya Maṭha of his time. Ill in Berhampur hospital in 1962; alive in February 1966 (Bhakti Vaibhava Purī consulted him before his sannyāsa); left the world at a very advanced age at his āśrama (the date is not in the app's texts). Not the same as Śrīpād B. V. (Bhaktivedānta) Vaikhānas Mahārāja, disciple of Śrīla Nārāyaṇa Gosvāmī Mahārāja. Ficha creada el 21-12-2026 con los textos de la app.",
  tags: "",
};
const L = (id, name, label = name) => `[[${name}#ficha-${id}|${label}]]`;
const TEXT = `## In short

**Śrīla Bhakti Gaurava Vaikhānasa Gosvāmī Mahārāja**, born **Ujjvaleśvara Ratha**, was the rāja-guru of the king of Baḍagaḍa (Orissa) until he met **${L(124, "Śrīla Bhakti Siddhānta Sarasvatī")}**, who initiated him in 1933 and gave him sannyāsa only a year later. After Śrīla Prabhupāda's departure he was the **sannyāsa-guru** of many of his most important godbrothers. Śrīla Nārāyaṇa Gosvāmī Mahārāja counts him among the sannyāsīs of Śrīla Prabhupāda who «never fell down… very powerful», and among the «vaibhava, extensions, of Prabhupāda».

## Before the Gauḍīya Maṭha

- **Birth** — Kārtika kṛṣṇa-pratipadā, at **Baḍagaḍa-grāma**, Gañjām district, Orissa, in a family of brāhmaṇas who for generations had been the royal priests of the kings of Baḍagaḍa.
- As a boy he defeated the scholars of the royal assembly; the king gave him the title **«Pāṭa-yoṣī»** (champion of learning), made him **śreṣṭha-sabhākavi** (court poet) and **rāja-guru**. He chose Sanskrit over English («English is not for those who value logic»).
- He practised tantra, freed a brahma-daitya by giving him the fruit of one Ekādaśī kept like Ambarīṣa Mahārāja, unmasked a tantric whose «sweets» were dung and a cheat who promised a fire of chillies without smoke. As rāja-guru he refused the excess of the king's gifts: «I am not an elephant.»
- He worshipped the sun-god and ate nothing before seeing the sun; on a pilgrimage to Vṛndāvana, after a day of fog, a basket of fruits and sweets came to him at Delhi: he gave it to the sādhus of Vṛndāvana and left that vow, so as not to make his worshipful deity serve him.

## With Śrīla Prabhupāda

- **1933** — married and tired of the world, he saw a photograph of Śrīla Prabhupāda and his heart was captured. He went to Vṛndāvana, Navadvīpa and **Māyāpura**, slept under a jackfruit tree during the Navadvīpa parikramā and ate soaked biscuits without telling anyone that he could not eat the parikramā rice.
- On the boat to Godrumadvīpa he spat pān into the Sarasvatī; Śrīla Prabhupāda only said: «We consider Sarasvatī to be the same as Gaṅgā.» He threw his pān box into the river and never took pān again.
- He received harināma and dīkṣā (**Ujjvalarasānanda dāsa**) — Kṛṣṇa-keśava Brahmacārī, śikṣā-guru of Bhakti Vallabha Tīrtha Mahārāja, was initiated the same day.
- **Friday 1 March 1934**, Gaura-pūrṇimā — tridaṇḍa-sannyāsa at the **Yogapīṭha**, Māyāpura; Śrīla Prabhupāda himself chose the name **Bhakti Gaurava Vaikhānasa**. Many were amazed: Śrīla Prabhupāda made others wait years even for dīkṣā. Śrīla Nārāyaṇa Gosvāmī Mahārāja: Śrīla Prabhupāda gave sannyāsa to «Bon Mahārāja, Śrīdhara Mahārāja, Vaikhānasa Mahārāja, Auḍulomī Mahārāja and many others» when they «were only about 25, 26 or 27… the cream of all qualified personalities in Bengal and all of India» (21 February 2003).
- At Berhampur, rāja-gurus of three kingdoms reproached him for living with people of all castes; he explained daiva-varṇāśrama and the jīva's real identity, and they ended up with faith in the Gauḍīya Maṭha.
- When Śrīla Prabhupāda wanted a month-long festival at the Puruṣottama Maṭha (Cāṭaka-parvata, Purī), he said: «Śrīpāda Vaikhānasa Mahārāja will be able to manage everything very well.»

## Sannyāsa-guru of his godbrothers

After 1 January 1937 he gave sannyāsa to many of Śrīla Prabhupāda's disciples, and still treated them as godbrothers:

- ${L(1794, "Śrīla Bhakti Dayita Mādhava Gosvāmī")} — Gaura-pūrṇimā (Phālgunī pūrṇimā) **1944**, at the Ṭoṭā-Gopīnātha temple, Purī, at the age of forty.
- ${L(1799, "Bhakti Pramoda Purī Gosvāmī Mahārāja")} — at the Śrī Gaura-Gadādhara Maṭha of **Cāṁpāhāṭi** (Ṛtudvīpa), by an order of Śrīla Prabhupāda in a dream. The texts do not agree on the date: 1942 (*Ācārya Kesarī*), August 1946 (*Śrī Caitanya & His Associates*), Gaura-pūrṇimā or Āmalakī Ekādaśī, 3 March 1947 (Harmonist 2010, Śrīla Nārāyaṇa Mahārāja). Though Vaikhānasa Mahārāja was his junior godbrother, Purī Mahārāja accepted him as his sannyāsa-guru (Harmonist, Kārtika 2010).
- ${L(2438, "Bhakti Jīvana Janārdana Gosvāmī Mahārāja")} — «according to the Sātvata-saṁhitā» (*Rūpānuga Bhajan*).
- Bhakti Saudha Āśrama Mahārāja, Bhakti Śaraṇa Śānta Mahārāja and others (*Viraha mahotsava*, under Bhakti Pramoda Purī Mahārāja).
- *Harmonist*, Vyāsa-pūjā 2011: ${L(810, "Bhakti Kumuda Santa Gosvāmī Mahārāja")} took sannyāsa from him at Remuṇā in 1942 — but the record of Kumuda Santa Mahārāja says it was from ${L(1667, "Bhakti Vicāra Yāyāvara Gosvāmī Mahārāja")} (12 February 1942, Remuṇā).

## Later years

- **Gañjām** — at the wish of his Oriya disciples he founded the **Śrī Sārasvata Āśrama** at Gauñju-grāma, near Brahmapura (Berhampur), with Śrī Śrī Guru-Gaurāṅga Rādhā-Govinda-jīu (Kiśora-Kiśorī-jī), and stayed there doing bhajana until the end. Devotees of the Śrī Caitanya Gauḍīya Maṭha passing through Berhampur had to tell him, so that he could send them prasāda.
- **1947** — with ${L(1583, "Bhakti Vaibhava Purī Gosvāmī Mahārāja")} and Bhakti Saudha Āśrama Mahārāja, the tenth anniversary of Śrīla Prabhupāda's departure, seven days at the Khallikote College Town Hall, Berhampur.
- ${L(1794, "Śrīla Bhakti Dayita Mādhava Gosvāmī", "Mādhava Mahārāja")} had him install the Deities of all the new branches of the Śrī Caitanya Gauḍīya Maṭha: he recited the mantras by heart for hours, and Bhakti Suhṛt Dāmodara Mahārāja, checking in the book, never found a mistake. He kept only three sets of cloth («with four I would become an enjoyer»), and before bowing to a Deity he asked who had installed It.
- He was with ${L(1798, "Śrīla Bhakti Prajñāna Keśava Gosvāmī Mahārāja")} at the Śrī Gaurāṅga Maṭha of Kesiyāḍī (Medinīpur), invited by Kumuda Santa Mahārāja (*Ācārya Kesarī*). With Yāyāvara, Mādhava and other godbrothers he proposed Mahānanda Brahmacārī as ācārya of the Vārṣabhānavī-dayita Gauḍīya Maṭha of Udālā (Mayūrabhañja).
- He found a wrong Ekādaśī in the Navadvīpa calendar of Bhakti Kusuma Śramaṇa Mahārāja, asked Yāyāvara, Paramahaṁsa and Pramoda Purī Mahārāja, and wrote him a gentle letter; the calendar was corrected.
- **1962** — ill in Berhampur hospital; Mādhava Mahārāja sent Narottama Brahmacārī (later ${L(1808, "Bhakti Vallabha Tīrtha Gosvāmī Mahārāja")}) to serve him.
- **1966** — ${L(1583, "Bhakti Vaibhava Purī Gosvāmī Mahārāja")} consulted him before taking sannyāsa (7 February 1966).
- Even in extreme old age he recited every day the Garbha-stuti, Brahma-stuti, Rāsa-pañcādhyāyī, Bhramara-gīta, Prahlāda-carita and Gajendra-mokṣa, the whole Brahma-saṁhitā and Bhagavad-gītā. He left the world at a very advanced age at his āśrama (the texts of the app do not give the date; in 2017 Bhakti Vallabha Tīrtha Mahārāja wrote «more than fifty years ago»).

## Not to be confused

- **Śrīpād B. V. (Bhaktivedānta) Vaikhānas Mahārāja**, a Western disciple of ${L(1809, "Śrīla Bhaktivedānta Nārāyaṇa Gosvāmī Mahārāja")} (*Walking with a Saint* 2007–2009, the Advisory Board of 2008, *Śrī Guru Vandana*), is another person.
`;
if (dry) { console.log(fields, "\n", TEXT); process.exit(0); }

const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const page = list.find((p) => p.type === "page" && /tauri.localhost|localhost:1421/.test(p.url));
if (!page) { console.error("No hay app con CDP en el puerto " + port); process.exit(1); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let n = 0;
const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
const inv = (cmd, a) => new Promise((resolve) => {
  const id = ++n;
  pending.set(id, (d) => resolve(d.result?.result?.value));
  ws.send(JSON.stringify({ id, method: "Runtime.evaluate", params: { awaitPromise: true, returnByValue: true, expression: `(async()=>{try{return await window.__TAURI_INTERNALS__.invoke(${JSON.stringify(cmd)},${JSON.stringify(a)})}catch(e){return {__err:String(e)}}})()` } }));
});
const err = (r) => r && r.__err;
let rows = await inv("list_persons");
let p = rows.find((r) => r.name === NAME);
let id = p?.id;
if (!id) {
  id = await inv("new_person", { fields });
  if (typeof id !== "number") { console.log("✗ new_person", id); process.exit(1); }
  console.log(`+ ficha #${id} ${NAME}`);
} else console.log(`ya existe: #${id}`);
if (!p?.tree) {
  const m = await inv("move_person", { id, place: { parent: GURU, before: null } });
  const k = await inv("set_tree_kind", { id, kind: "diksa" });
  console.log(err(m) || err(k) ? `✗ árbol: ${err(m) || err(k)}` : `  bajo #${GURU} (dīkṣā)`);
}
rows = await inv("list_persons");
for (const who of SANNYASA_OF) {
  const r = rows.find((x) => x.id === who);
  const now = (r.links || []).filter((l) => l.kind !== "family").map((l) => [l.guru, l.kind]);
  if (now.some(([g, k]) => g === id && k === "sannyasa")) { console.log(`  #${who} → #${id} sannyasa: ya está`); continue; }
  const s = await inv("set_links", { id: who, links: [...now, [id, "sannyasa"]] });
  console.log(err(s) ? `✗ línea #${who}: ${err(s)}` : `  línea #${who} ${r.name} → #${id} (sannyasa)`);
}
const docs = await inv("list_docs", {});
if (!docs.some((d) => d.dir === "Texto principal" && d.title === NAME)) {
  const doc = await inv("create_doc", { personId: id, title: NAME, collection: "Texto principal" });
  const s = await inv("save_section", { docId: doc, ordinal: 0, text: TEXT });
  console.log(err(s) ? `✗ texto: ${err(s)}` : `  Texto principal #${doc}`);
} else console.log("  el Texto principal ya está");
// his name in the Texto principal of Janārdana Gosvāmī Mahārāja (doc 7022) → link
const { DatabaseSync } = await import("node:sqlite");
const rdb = new DatabaseSync(process.env.APPDATA + "/com.whispers.biodata/biodata.db", { readOnly: true });
const old = rdb.prepare("select text from sections where doc_id=7022 and ordinal=0").get()?.text;
rdb.close();
if (typeof old !== "string") console.log("  (7022: no se pudo leer el texto)");
else if (old.includes(`#ficha-${id}`)) console.log("  7022: el enlace ya está");
else {
  const nuevo = old.replace("**Bhakti Gaurava Vaikhānasa Gosvāmī Mahārāja**", `**${L(id, NAME)}**`);
  if (nuevo === old) console.log("  7022: no se encontró el nombre");
  else { const s = await inv("set_section_text", { docId: 7022, ordinal: 0, text: nuevo }); console.log(err(s) ? `✗ 7022: ${err(s)}` : "  7022: enlace puesto en la ficha de Janārdana"); }
}
ws.close();
