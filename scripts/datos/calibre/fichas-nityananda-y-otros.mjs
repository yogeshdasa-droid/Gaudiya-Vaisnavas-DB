// node fichas-nityananda-y-otros.mjs [puerto] [--dry]   (21-12-2026, Whisper: «hazle la ficha a Nityānanda Dāsa Brahmacārī
// y las que tengas que hacer más sin preguntarme»)
// Five new records of disciples of Śrīla Bhakti Siddhānta Sarasvatī (#124, dīkṣā), all named in the records made today:
//   · Nityānanda Dāsa Brahmacārī = Bhakti Vijñāna Nityānanda Gosvāmī Mahārāja (1907–1988) — śikṣā-guru of #2437.
//   · Bhakti Saudha Āśrama Mahārāja, Bhakti Śaraṇa Śānta Mahārāja — sannyāsa from Vaikhānasa Mahārāja (#2439).
//   · Bhakti Svarūpa Giri Mahārāja — sannyāsa-guru of Bhakti Vaibhava Purī (#1583, 7 February 1966).
//   · Kṛṣṇa-keśava Brahmacārī — śikṣā-guru of Bhakti Vallabha Tīrtha (#1808), «right hand» of Mādhava Mahārāja (#1794).
// Lines: 2437 → Nityānanda (śikṣā); Saudha, Śānta → 2439 (sannyāsa); 1583 → Giri (sannyāsa); 1808 → Kṛṣṇa-keśava (śikṣā).
// Their names in the Texto principal of #2437 (doc 7021), #2438 (7022), #2439 (7023), #1583 (3290) become links
// (one set_section_text per document). Twice = nothing new.
const args = process.argv.slice(2);
const dry = args.includes("--dry");
const port = args.find((a) => /^\d{4,5}$/.test(a)) || "9336";
const GURU = 124;
const L = (id, name, label = name) => `[[${name}#ficha-${id}|${label}]]`;
const BSS = L(124, "Śrīla Bhakti Siddhānta Sarasvatī");
const VAIK = L(2439, "Bhakti Gaurava Vaikhānasa Gosvāmī Mahārāja", "Vaikhānasa Mahārāja");
const PURI = L(1583, "Bhakti Vaibhava Purī Gosvāmī Mahārāja");
const KESAVA = L(1798, "Śrīla Bhakti Prajñāna Keśava Gosvāmī Mahārāja", "Keśava Mahārāja");
const MADHAVA = L(1794, "Śrīla Bhakti Dayita Mādhava Gosvāmī", "Mādhava Mahārāja");
const NOTE = " Ficha creada el 21-12-2026 con los textos de la app.";

const R = [
  {
    key: "saudha",
    name: "Bhakti Saudha Āśrama Mahārāja",
    fields: {
      aka: "Saudha Āśrama Mahārāja, Bhakti Saudha Ashram Maharaj",
      appearance: "", disappearance: "",
      place: "Orissa / Navadvīpa (his samādhi-kuṭīra is in Navadvīpa)",
      guru: "Śrīla Bhakti Siddhānta Sarasvatī Ṭhākura Prabhupāda (dīkṣā); tridaṇḍa-sannyāsa from Bhakti Gaurava Vaikhānasa Gosvāmī Mahārāja",
      disciples: "", works: "",
      notes: "Godbrother of Bhakti Vaibhava Purī and Vaikhānasa Mahārāja, often with them in Orissa; present at many festivals of Śrīla Bhakti Prajñāna Keśava Gosvāmī Mahārāja." + NOTE,
    },
    from: [], to: [[2439, "sannyasa"]],
    text: () => `## In short

**Śrīla Bhakti Saudha Āśrama Mahārāja** was a disciple of ${BSS}. He received tridaṇḍa-sannyāsa from his godbrother ${VAIK} (*Viraha mahotsava*, in *Mis amados maestros*), and was a close companion of ${PURI} in Orissa.

## In the texts of the app

- **1947** — with ${PURI} and ${VAIK}, he organised the tenth anniversary of Śrīla Prabhupāda's departure: seven days of festival at the Khallikote College Town Hall, Berhampur.
- **1969** — present at the installation of the Deities of the Śrī Kṛṣṇa Caitanya Āśrama, Viśākhāpaṭṭanam, founded by Purī Mahārāja (*Śrī Guru Pūjā* 2002).
- He often appears among the godbrothers invited by ${KESAVA} to his festivals, inaugurations and parikramās (*The Holy Life*, *Ācārya Kesarī*), for example in 1973.
- His **samādhi-kuṭīra** is marked on the map of Navadvīpa published by the *Harmonist* (Gaura-pūrṇimā 2010).

The texts of the app do not give his birth name or his dates.
`,
  },
  {
    key: "santa",
    name: "Bhakti Śaraṇa Śānta Mahārāja",
    fields: {
      aka: "Śaraṇa Śānta Mahārāja, Bhakti Sharan Shanta Maharaj",
      appearance: "", disappearance: "", place: "",
      guru: "Śrīla Bhakti Siddhānta Sarasvatī Ṭhākura Prabhupāda (dīkṣā); tridaṇḍa-sannyāsa from Bhakti Gaurava Vaikhānasa Gosvāmī Mahārāja",
      disciples: "", works: "",
      notes: "Speaker at the conventions of the Śrī Gauḍīya Vedānta Samiti of Śrīla Bhakti Prajñāna Keśava Gosvāmī Mahārāja (The Holy Life)." + NOTE,
    },
    from: [], to: [[2439, "sannyasa"]],
    text: () => `## In short

**Śrīla Bhakti Śaraṇa Śānta Mahārāja** was a disciple of ${BSS}. He received tridaṇḍa-sannyāsa from his godbrother ${VAIK} (*Viraha mahotsava*, in *Mis amados maestros*).

## In the texts of the app

- He spoke at the conventions of the Śrī Gauḍīya Vedānta Samiti of ${KESAVA}, together with other godbrothers (*The Holy Life*).

The texts of the app do not give his birth name, his dates or his maṭha.
`,
  },
  {
    key: "giri",
    name: "Bhakti Svarūpa Giri Mahārāja",
    fields: {
      aka: "Giri Mahārāja, Bhakti Swarup Giri Maharaj",
      appearance: "", disappearance: "", place: "",
      guru: "Śrīla Bhakti Siddhānta Sarasvatī Ṭhākura Prabhupāda",
      disciples: "Bhakti Vaibhava Purī Gosvāmī Mahārāja (sannyāsa, 7 February 1966, Māyāpura — his only disciple)",
      works: "",
      notes: "Gave sannyāsa to Bhakti Vaibhava Purī at Mahāprabhu's birthplace, Māyāpura, on 7 February 1966 (one text says «1996», a misprint). Not the same as Bhakti Vaibhava Giri (#1805)." + NOTE,
    },
    from: [[1583, "sannyasa"]], to: [],
    text: () => `## In short

**Śrīla Bhakti Svarūpa Giri Mahārāja** was a sannyāsī disciple of ${BSS}. He is remembered as the **sannyāsa-guru** of ${PURI}, «whose only disciple he was».

## The sannyāsa of Bhakti Vaibhava Purī

- The aged sannyāsīs who loved Purī Mahārāja wanted to make him their sannyāsa disciple, seeing his devotion, his service to the Vaiṣṇavas and his knowledge of the scriptures. After consulting ${VAIK}, Purī Mahārāja took sannyāsa from Giri Mahārāja on **7 February 1966**, at Śrīman Mahāprabhu's birthplace in **Māyāpura**, in the presence of his Vaiṣṇava circle.
- Afterwards Giri Mahārāja went with him to ${KESAVA}, who was angry: «Why did you give sannyāsa to him? He is ours.» Giri Mahārāja answered only: «I am your servitor.»
- The *Śrī Guru Pūjā* of 2001 praises Purī Mahārāja as «a bee at the lotus feet of Bhakti Svarūpa Giri Deva» (*bhakti-svarūpa-giri-deva-padābja-bhṛṅgam*).

Sources: the life of Bhakti Vaibhava Purī in the app (record and books), *Śrī Guru Pūjā* 2001. The texts of the app do not give his birth name or his dates. Not the same as Bhakti Vaibhava Giri.
`,
  },
  {
    key: "kk",
    name: "Kṛṣṇa-keśava Brahmacārī",
    fields: {
      aka: "Śrīpāda Kṛṣṇa-keśava Brahmacārī, Kṛṣṇa-keśava Prabhu, Keśava",
      appearance: "", disappearance: "",
      place: "Śrī Caitanya Maṭha, Māyāpura; later the Śrī Caitanya Gauḍīya Maṭha (Calcutta)",
      guru: "Śrīla Bhakti Siddhānta Sarasvatī Ṭhākura Prabhupāda (harināma and dīkṣā as a boy, at Māyāpura; the same day as Ujjvaleśvara Ratha, later Vaikhānasa Mahārāja)",
      disciples: "Śikṣā-guru of Bhakti Vallabha Tīrtha Gosvāmī Mahārāja",
      works: "",
      notes: "Son of Śrī Dīpa-rāma dāsa Gāubuḍā, the youngest of ten. Cooked for Śrīla Prabhupāda; the «right hand» of Śrīla Bhakti Dayita Mādhava Gosvāmī. Bhaktiśāstrī." + NOTE,
    },
    from: [[1808, "siksa"]], to: [],
    text: () => `## In short

**Śrīpāda Kṛṣṇa-keśava Brahmacārī** came to Māyāpura as a boy, stayed with ${BSS} and received harināma and dīkṣā from him — on the same day as ${VAIK}. He sometimes cooked for Śrīla Prabhupāda, and after his departure was the «right hand» of ${MADHAVA}. He was the **śikṣā-guru** of ${L(1808, "Bhakti Vallabha Tīrtha Gosvāmī Mahārāja")}.

## Life (Śrī Caitanya-vāṇī, in *Mis amados maestros*)

- **Boyhood** — at about eleven, in the seventh class, he went with people of his village for darśana of Navadvīpa-dhāma, met Śrīla Prabhupāda and refused to go home. Śrīla Prabhupāda gave him harināma and mantra-dīkṣā in spite of his age.
- **His father** — Śrī Dīpa-rāma dāsa Gāubuḍā (he was the youngest of ten sons) came during the Navadvīpa parikramā to take him back, was charmed by the hari-kathā of the sannyāsīs and brahmacārīs, gave up meat, fish and tobacco on the spot, shaved his head and sat with those waiting for initiation. Śrīla Prabhupāda: «Determination is the most important quality for receiving dīkṣā» — and initiated him that same day. «Keśava, I came to take you back, and the opposite happened: I have offered myself here.» In **1956**, at his death, his brother sent fifty rupees; Kṛṣṇa-keśava distributed forty kilos of rabaḍī in Vraja, and the disciples of Śrīla Prabhupāda took it gladly, as the remnants of a pure devotee's festival.
- **Cook of Śrīla Prabhupāda** — he helped the cook by cutting vegetables and washing pots; once he prepared the whole meal and Śrīla Prabhupāda did not notice the difference. «You will succeed in whatever you give your full attention to.» He said that Śrīla Prabhupāda ate very little: the same amount always seemed to remain on the plate.
- **With Mādhava Mahārāja** — after the split of the Gauḍīya Maṭha he was largely the one who persuaded Mādhava Mahārāja to accept disciples («If you begin to initiate, I will bring you the candidates»), and took him to **Assam**, where many took shelter and some became sannyāsīs. Mādhava Mahārāja considered him his right hand.
- At Sealdah station godbrothers mocked him for leaving the maṭha of Śrīla Prabhupāda; he answered that with Mādhava Mahārāja he had learned to honour everyone and not to become «an expert in vaiṣṇava-nindā».
- At a festival of the Śrī Caitanya Gauḍīya Maṭha in Calcutta he said that no one on the dais had met Bhagavān, «because they are still alive»; reproached by Bhakti Vikāsa Hṛṣīkeśa Mahārāja, he finished his point the next day with the story of the unfinished sign-painter: the great Vaiṣṇavas hide their prema, and Bhagavān keeps them alive so that they may go on serving Him.
- He explained to the young Kṛṣṇa-vallabha Brahmacārī (later Bhakti Vallabha Tīrtha Mahārāja) why Bhakti Hṛdaya Vana Mahārāja said he had «gained nothing»: rich men hide their wealth.
- He prepared a nṛsiṁha-kavaca for Bhakti Śrīrūpa Siddhāntī Mahārāja, and asked for help for the land of Bhakti Saurabha Bhaktisāra Mahārāja at Māyāpura. Bhakti Vallabha Tīrtha cooked for a great festival under his guidance, «who used to cook for Śrīla Prabhupāda».

The texts of the app do not give his dates.
`,
  },
  {
    key: "nit",
    name: "Nityānanda Dāsa Brahmacārī",
    fields: {
      aka: "Bhakti Vijñāna Nityānanda Gosvāmī Mahārāja, Nityānanda Gosvāmī Mahārāja, Śrīla Nityānanda Prabhu, Bhakti Bigyana Nityananda Goswami Maharaj",
      appearance: "7 June 1907",
      disappearance: "28 July 1988",
      place: "Orissa / Andhra (with Bhakti Vaibhava Purī Gosvāmī Mahārāja)",
      guru: "Śrīla Bhakti Siddhānta Sarasvatī Ṭhākura Prabhupāda (dīkṣā); Śrīla Prabhupāda's personal servant and cook",
      disciples: "Śikṣā-guru of Bhakti Vicāra Viṣṇu Mahārāja",
      works: "Guided the monthly «The Siddhānta»; published the Oriya «Rūpānuga Bhajan» of Bhakti Jīvana Janārdana Mahārāja",
      notes: "That Nityānanda Dāsa Brahmacārī and Bhakti Vijñāna Nityānanda Gosvāmī Mahārāja are the same person comes from Rūpānuga Bhajan («Pūjyapāda Nityānanda Gosvāmī Mahārāja (Nityānanda Dāsa Brahmacārī)»); the dates are from Śrī Guru Pūjā 2002. Probably not the same as Nakuleśvara Rāya (Nityānanda dāsa Brahmacārī), servant of Vasanta Kumāra Bhaktayāśrama, who bought the samādhi of Gaura-kiśora dāsa Bābājī in 1931." + NOTE,
    },
    from: [[2437, "siksa"]], to: [],
    text: () => `## In short

**Nityānanda Dāsa Brahmacārī**, later **Śrīla Bhakti Vijñāna Nityānanda Gosvāmī Mahārāja** (7 June 1907 – 28 July 1988), was «another prominent senior disciple of Śrīla Bhakti Siddhānta Sarasvatī… Śrīla Prabhupāda's personal servant and cook» (*Rūpānuga Bhajan*). He spent his later life with ${PURI}, and was the **śikṣā-guru** of ${L(2437, "Bhakti Vicāra Viṣṇu Mahārāja")}.

## In the texts of the app

- **Servant of Śrīla Prabhupāda** — personal servant and cook of ${BSS}.
- **1947** — he helped ${PURI} and ${VAIK} with the tenth anniversary of Śrīla Prabhupāda's departure at the Town Hall of Berhampur.
- He went on pilgrimage to the south with Purī Mahārāja and, about 1966, left the Kovvur maṭha together with him, ${L(2438, "Bhakti Jīvana Janārdana Gosvāmī Mahārāja", "Janārdana Mahārāja")}, Ānanda Prabhu and Ramamohan Prabhu. Purī Mahārāja sent him money and paper to print books.
- **1969** — present at the installation of the Deities of the Śrī Kṛṣṇa Caitanya Āśrama, Viśākhāpaṭṭanam (*Śrī Guru Pūjā* 2002).
- He guided the monthly ***The Siddhānta***.
- **1986** — he took part in the talk at Kharagpur, written down in Oriya by Janārdana Mahārāja, and published it as ***Rūpānuga Bhajan***.
- **28 July 1988** — after «the demise of Śrīla Nityānanda Prabhu», Purī Mahārāja founded in his memory the **Śrī Bhakti Vijñāna Nityānanda Book Trust**, which publishes in Telugu, Oriya, Hindi and English (*Śrī Guru Pūjā* 2000).

## Not to be confused

- **Nakuleśvara Rāya**, whose initiated name was also Nityānanda dāsa Brahmacārī, servant of Vasanta Kumāra Bhaktayāśrama, bought the samādhi of Śrīla Gaura-kiśora dāsa Bābājī on 2 October 1931 and registered it in the name of Sarasvatī Ṭhākura (*4 Ācāryas*). The texts do not say whether he is the same person.
- «Śrī Nityānanda Brahmacārī» of the Samiti of Keśava Mahārāja (*The Holy Life*, 1966) is probably another devotee.
`,
  },
];
// Names in other records' texts → links (first occurrence, once per document)
const LINKS = [
  { doc: 7021, key: "nit", find: "Nityānanda Dāsa Brahmacārī" },
  { doc: 7022, key: "nit", find: "Nityānanda Dāsa Brahmacārī" },
  { doc: 7023, key: "kk", find: "Kṛṣṇa-keśava Brahmacārī" },
  { doc: 7023, key: "saudha", find: "Bhakti Saudha Āśrama Mahārāja" },
  { doc: 7023, key: "santa", find: "Bhakti Śaraṇa Śānta Mahārāja" },
  { doc: 3290, key: "giri", find: "Bhakti Svarūpa Giri Mahārāja" },
];
if (dry) { for (const r of R) console.log(r.name, "\n", r.text()); process.exit(0); }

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
const ids = {};
const addLink = async (who, guru, kind) => {
  const rows = await inv("list_persons");
  const r = rows.find((x) => x.id === who);
  const now = (r.links || []).filter((l) => l.kind !== "family").map((l) => [l.guru, l.kind]);
  if (now.some(([g, k]) => g === guru && k === kind)) { console.log(`  #${who} → #${guru} ${kind}: ya está`); return; }
  const s = await inv("set_links", { id: who, links: [...now, [guru, kind]] });
  console.log(err(s) ? `✗ línea #${who}: ${err(s)}` : `  línea #${who} ${r.name} → #${guru} (${kind})`);
};
for (const rec of R) {
  let rows = await inv("list_persons");
  const p = rows.find((r) => r.name === rec.name);
  let id = p?.id;
  if (!id) {
    id = await inv("new_person", { fields: { name: rec.name, tags: "", ...rec.fields } });
    if (typeof id !== "number") { console.log("✗ new_person", rec.name, id); process.exit(1); }
    console.log(`+ ficha #${id} ${rec.name}`);
  } else console.log(`ya existe: #${id} ${rec.name}`);
  ids[rec.key] = id;
  if (!p?.tree) {
    const m = await inv("move_person", { id, place: { parent: GURU, before: null } });
    const k = await inv("set_tree_kind", { id, kind: "diksa" });
    console.log(err(m) || err(k) ? `✗ árbol: ${err(m) || err(k)}` : `  bajo #${GURU} (dīkṣā)`);
  }
  for (const [who, kind] of rec.from) await addLink(who, id, kind);
  for (const [guru, kind] of rec.to) await addLink(id, guru, kind);
  const docs = await inv("list_docs", {});
  if (!docs.some((d) => d.dir === "Texto principal" && d.title === rec.name)) {
    const doc = await inv("create_doc", { personId: id, title: rec.name, collection: "Texto principal" });
    const s = await inv("save_section", { docId: doc, ordinal: 0, text: rec.text() });
    console.log(err(s) ? `✗ texto: ${err(s)}` : `  Texto principal #${doc}`);
  } else console.log("  el Texto principal ya está");
}
const { DatabaseSync } = await import("node:sqlite");
const rdb = new DatabaseSync(process.env.APPDATA + "/com.whispers.biodata/biodata.db", { readOnly: true });
for (const doc of [...new Set(LINKS.map((l) => l.doc))]) {
  const old = rdb.prepare("select text from sections where doc_id=? and ordinal=0").get(doc)?.text;
  if (typeof old !== "string") { console.log(`  (${doc}: no se pudo leer)`); continue; }
  let t = old;
  for (const l of LINKS.filter((x) => x.doc === doc)) {
    const id = ids[l.key];
    if (t.includes(`#ficha-${id}|`)) { console.log(`  ${doc}: enlace a #${id} ya está`); continue; }
    if (!t.includes(l.find)) { console.log(`  ${doc}: no se encontró «${l.find}»`); continue; }
    const name = R.find((r) => r.key === l.key).name;
    t = t.replace(l.find, L(id, name, l.find));
    console.log(`  ${doc}: enlace a #${id} ${name}`);
  }
  if (t !== old) { const s = await inv("set_section_text", { docId: doc, ordinal: 0, text: t }); if (err(s)) console.log(`✗ ${doc}: ${err(s)}`); }
}
rdb.close();
ws.close();
