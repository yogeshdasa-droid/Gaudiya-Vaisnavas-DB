// node ficha-jjg.mjs [puerto] [--dry]   (21-12-2026, Whisper: «hazle también la ficha a Janārdana Gosvāmī Mahārāja»)
// New record for Śrīla Bhakti Jīvana Janārdana Gosvāmī Mahārāja (Ananta Rāma Dāsa Brahmacārī, 1917–1994), disciple of
// Śrīla Bhakti Siddhānta Sarasvatī (#124, dīkṣā), with a śikṣā line to Bhakti Prajñāna Keśava Gosvāmī Mahārāja (#1798),
// and the sannyāsa line of his disciple Bhakti Vicāra Viṣṇu Mahārāja (#2437) to him. «Texto principal» with the sources.
// NOT the same as «Bhakti Bāndhava Janārdana Mahārāja» of The Holy Life (sannyāsa 1973, Śrī Caitanya Sārasvata Maṭha).
// Sources: Rūpānuga Bhajan (#7019, «The Glorious Life of…»); Ācārya Kesarī (#5802); lectures of Śrīla Nārāyaṇa Gosvāmī
// Mahārāja (Holland, 10-06-2001, #5036; Anthology vol. 86, 2002, #5729; Ceto-darpaṇa #6695); Śrī Guru Vandana (#5873);
// When Kindness and Compassion Take a Form (#5922); True Servant – True Master (#6456); Harmonist Kārtika 2005 (#6935);
// life of Bhakti Vaibhava Purī Gosvāmī Mahārāja (#1850). Twice = nothing new.
const args = process.argv.slice(2);
const dry = args.includes("--dry");
const port = args.find((a) => /^\d{4,5}$/.test(a)) || "9336";
const NAME = "Bhakti Jīvana Janārdana Gosvāmī Mahārāja";
const GURU = 124, SIKSA = 1798, DISCIPLE = 2437;
const fields = {
  name: NAME,
  aka: "Janārdana Mahārāja, Bhakti Jivana Janardana Goswami Maharaja, Ananta Rāma Dāsa Brahmacārī (Anantarāma Brahmacārī), «purāṇa-vaktā»",
  appearance: "21 December 1917 (Agrahāyaṇa, śukla-aṣṭamī, a Friday), in a village near Bhañjanagara, Gañjām district (Orissa)",
  disappearance: "5 December 1994, 6:25 a.m., chanting «Rādhe, Rādhe», at his Gauravāṇī Vinoda Āśrama Gauḍīya Maṭha, Subhāṣapallī, Kharagpur (Medinīpur, West Bengal)",
  place: "Gauravāṇī Vinoda Āśrama Gauḍīya Maṭha, Kharagpur (founded by him); before: Śrī Caitanya Maṭha (Māyāpura), Cuttack, Puruṣottama Gauḍīya Maṭha (Purī), Bagh Bazaar Gauḍīya Maṭha (Kolkata), Śrī Śyāmānanda Gauḍīya Maṭha (Medinīpur)",
  guru: "Śrīla Bhakti Siddhānta Sarasvatī Ṭhākura Prabhupāda (initiation at Māyāpura, as Ananta Rāma Dāsa Brahmacārī); tridaṇḍa-sannyāsa from Bhakti Gaurava Vaikhānasa Gosvāmī Mahārāja; Bhakti Prajñāna Keśava Gosvāmī Mahārāja his śikṣā-guru (Ācārya Kesarī)",
  disciples: "Bhakti Vicāra Viṣṇu Mahārāja (sannyāsa)",
  works: "Rūpānuga Bhajan (Oriya; written after the talk of 1986 at Kharagpur with Bhakti Vaibhava Purī Gosvāmī Mahārāja and Nityānanda Dāsa Brahmacārī; English translation by Bhakti Vicāra Viṣṇu Mahārāja, 2022)",
  notes: "Vice-president of the Śrī Kṛṣṇa Caitanya Mission. Śrīla Nārāyaṇa Gosvāmī Mahārāja called him his svajātīya-snigdha-āśaya Vaiṣṇava. Not the same as Bhakti Bāndhava Janārdana Mahārāja (The Holy Life, sannyāsa 1973). Ficha creada el 21-12-2026 con los textos de la app.",
  tags: "",
};
const L = (id, name) => `[[${name}#ficha-${id}|${name}]]`;
const TEXT = `## In short

**Śrīla Bhakti Jīvana Janārdana Gosvāmī Mahārāja** (1917–1994), first **Ananta Rāma Dāsa Brahmacārī**, was a disciple of **${L(124, "Śrīla Bhakti Siddhānta Sarasvatī")}**, vice-president of the Śrī Kṛṣṇa Caitanya Mission and founder of the **Gauravāṇī Vinoda Āśrama Gauḍīya Maṭha** at Kharagpur. A rūpānuga Vaiṣṇava always calling «Jaya Rādhe!», he was so fond of telling the stories of the Purāṇas that his godbrothers called him **purāṇa-vaktā**, «the speaker of the Purāṇas».

## Life

- **Birth** — Friday 21 December 1917 (Agrahāyaṇa, śukla-aṣṭamī), in a village near Bhañjanagara, Gañjām district, Orissa. He never spoke of his parents or of his life before the Maṭha.
- **Māyāpura** — hearing the disciples of Śrīla Prabhupāda, he went to Śrīdhāma Māyāpura, lived at the Śrī Caitanya Maṭha and was initiated by Śrīla Bhakti Siddhānta Sarasvatī as **Śrīpād Ananta Rāma Dāsa Brahmacārī**. He learned the scriptures by heart and studied the eighteen Purāṇas.
- **Preaching** — Śrīla Prabhupāda sent him to Orissa: he stayed at the Gauḍīya Maṭha of Cuttack, at the Puruṣottama Gauḍīya Maṭha (Cātaka Parvata, Purī), and then at the Bagh Bazaar Gauḍīya Maṭha in Kolkata, where he went out every day to collect for the temple.
- **After 1 January 1937** — with other brahmacārīs and sannyāsīs he rented a house at Shiva Bazaar, Medinīpur, which became the **Śrī Śyāmānanda Gauḍīya Maṭha** (president: ${L(1667, "Bhakti Vicāra Yāyāvara Gosvāmī Mahārāja")}). There he studied the Vaiṣṇava books with Rādhā Ramaṇa Dāsa Brahmacārī (${L(810, "Bhakti Kumuda Santa Gosvāmī Mahārāja")}) and sometimes ${L(1810, "Śrīla Bhaktivedānta Vāmana Gosvāmī Mahārāja")}; Sajjana Sevaka Brahmacārī also lived there with him.
- **Sannyāsa** — from his elder godbrother **Bhakti Gaurava Vaikhānasa Gosvāmī Mahārāja**, according to the Sātvata-saṁhitā: **Tridaṇḍi-svāmī Śrīla Bhakti Jīvana Janārdana Gosvāmī Mahārāja**.
- **Kharagpur** — he founded the **Gauravāṇī Vinoda Āśrama Gauḍīya Maṭha** in Subhāṣapallī, Kharagpur, with Gaurāṅga Mahāprabhu and Śrī Śrī Rādhā-Vinodajīu, and preached all over Orissa and West Bengal; his vyāsa-pūjā for Śrīla Prabhupāda and his Rādhāṣṭamī festivals were famous. His classes lasted two hours, sometimes four. All his temples had a gośālā; he called each cow by name.
- **8 February 1958** — vyāsa-pūjā at his āśrama with ${L(1798, "Śrīla Bhakti Prajñāna Keśava Gosvāmī Mahārāja")}, whom he took as his **śikṣā-guru**. When his disciples came to offer him puṣpāñjali, he sent them first to Keśava Mahārāja; Keśava Mahārāja sent them back to worship their own guru first. «All tridaṇḍi-sannyāsīs should accept the example of the vyāsa-pūjā celebrated by Śrīpāda Janārdana Mahārāja» (*Ācārya Kesarī*).
- He spoke at the Navadvīpa and Vraja-maṇḍala parikramās of the Gauḍīya Vedānta Samiti, and he never missed these parikramās. Once, glorifying Śrīla Prabhupāda at his samādhi in Māyāpura, he wept and could not go on.
- **Rādhā-kuṇḍa** — on a Govardhana parikramā he challenged the bābājīs of Rādhā-kuṇḍa who criticised the sannyāsīs of Śrīla Bhakti Siddhānta Sarasvatī's line; no one came. Śrīla Nārāyaṇa Gosvāmī Mahārāja was with him: «About ten years ago I went on Vraja Maṇḍala Parikramā with Pūjyapāda Janārdana Mahārāja. We went to Rādhā-kuṇḍa, and there we challenged the bābājīs. We had a discussion for three hours, but no one came» (Holland, 10 June 2001).
- **1986** — at his maṭha in Kharagpur, a morning talk on rūpānuga-bhakti with ${L(1583, "Bhakti Vaibhava Purī Gosvāmī Mahārāja")} and Nityānanda Dāsa Brahmacārī; he wrote it down in Oriya: ***Rūpānuga Bhajan***.
- **Departure** — Monday 5 December 1994, 6:25 a.m., saying «Rādhe, Rādhe, Rādhe», at his āśrama in Kharagpur, with his disciples. His viraha-mahotsava there in 1994 was to be presided by Śrīla Vāmana Mahārāja (*The Harmonist*, Kārtika 2005).

## Friends

- ${L(1809, "Śrīla Bhaktivedānta Nārāyaṇa Gosvāmī Mahārāja")}: «There was a devotee of Śrīla Bhaktisiddhānta Sarasvatī, Janārdana Mahārāja. He was like my svajātīya-snigdha-āśaya Vaiṣṇava. In the whole Gauḍīya society, in the whole Sarasvatī line, I have chosen him… We used to discuss so many things, like friends» (lecture of 2002, *Anthology* vol. 86; also in *Ceto-darpaṇa*). Once in Nandagāon, when Śrīla Nārāyaṇa Mahārāja spoke of Nanda and Yaśodā, he and Trivikrama Mahārāja wept with him (*Śrī Guru Vandana*).
- Bhakti Vaibhava Purī Gosvāmī Mahārāja: they left a maṭha together, and he was one of his closest friends; Vāmana Mahārāja too (*True Servant – True Master*).

## His disciples

- ${L(2437, "Bhakti Vicāra Viṣṇu Mahārāja")} — took sannyāsa from him; present ācārya of the Śrī Kṛṣṇa Caitanya Mission. He wrote his life at the end of *Rūpānuga Bhajan*.

## Not to be confused

- **Bhakti Bāndhava Janārdana Mahārāja** (*The Holy Life*: dīkṣā name Ananta dāsa Brahmacārī, sannyāsa in 1973) is another person.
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
// extra lines: his śikṣā-guru, and the sannyāsa line of his disciple
for (const [who, guru, kind] of [[id, SIKSA, "siksa"], [DISCIPLE, id, "sannyasa"]]) {
  const r = rows.find((x) => x.id === who);
  const now = (r.links || []).filter((l) => l.kind !== "family").map((l) => [l.guru, l.kind]);
  if (now.some(([g, k]) => g === guru && k === kind)) { console.log(`  #${who} → #${guru} ${kind}: ya está`); continue; }
  const s = await inv("set_links", { id: who, links: [...now, [guru, kind]] });
  console.log(err(s) ? `✗ línea #${who} → #${guru}: ${err(s)}` : `  línea #${who} → #${guru} (${kind})`);
}
const docs = await inv("list_docs", {});
if (!docs.some((d) => d.dir === "Texto principal" && d.title === NAME)) {
  const doc = await inv("create_doc", { personId: id, title: NAME, collection: "Texto principal" });
  const s = await inv("save_section", { docId: doc, ordinal: 0, text: TEXT });
  console.log(err(s) ? `✗ texto: ${err(s)}` : `  Texto principal #${doc}`);
} else console.log("  el Texto principal ya está");
ws.close();
