// node ficha-bvv.mjs [puerto] [--dry]   (21-12-2026, Whisper: «hazle la ficha a Bhakti Vicāra Viṣṇu Mahārāja»)
// New record for Bhakti Vicāra Viṣṇu Mahārāja (Bhakti Vichār Bishnu Mahārāj), present ācārya of the Śrī Kṛṣṇa Caitanya
// Mission, under his dīkṣā-guru Bhakti Vaibhava Purī Gosvāmī Mahārāja (#1583) in the Guru Paramparā, with a
// «Texto principal». Name = the folder «Libros/Bhakti Vicāra Viṣṇu Mahārāja» (#7019 Rūpānuga Bhajan), so his Library finds it.
// Sources: Rūpānuga Bhajan (#7019, preface and the life of Janārdana Gosvāmī), his homage in Śrī Guru Vandana (#5873),
// Śrī Guru-vāṇī vol. II (#7018), the record text of Purī Mahārāja (#1850), Śrīla Gurudeva — The Supreme Treasure vol. 2 (#5956).
// Twice = nothing new.
const args = process.argv.slice(2);
const dry = args.includes("--dry");
const port = args.find((a) => /^\d{4,5}$/.test(a)) || "9336";
const NAME = "Bhakti Vicāra Viṣṇu Mahārāja";
const GURU = 1583;
const fields = {
  name: NAME,
  aka: "Bhakti Vichār Bishnu Mahārāj, Bhakti Vichar Bishnu Maharaj, Śrīpād Bhakti Vicāra Viṣṇu Mahārāja",
  appearance: "",
  disappearance: "",
  place: "Śrī Kṛṣṇa Caitanya Mission — Śrī Gaura Sārasvata Āśrama, Īśodyāna, Māyāpura (Nadīyā); maṭhas in Odisha and Āndhra Pradeśa",
  guru: "Bhakti Vaibhava Purī Gosvāmī Mahārāja (dīkṣā); sannyāsa from Bhakti Jīvana Janārdana Gosvāmī Mahārāja; śikṣā-guru Nityānanda Dāsa Brahmacārī (Nityānanda Gosvāmī Mahārāja) — the three, direct disciples of Śrīla Bhakti Siddhānta Sarasvatī",
  disciples: "",
  works: "Rūpānuga Bhajan (2022; English translation of the Oriya text of Bhakti Jīvana Janārdana Gosvāmī Mahārāja, with his life); Sanskrit verses of Śrī Guru-vāṇī; homage to Śrīla Nārāyaṇa Gosvāmī Mahārāja in Śrī Guru Vandana",
  notes: "Present ācārya of the Śrī Kṛṣṇa Caitanya Mission (founded by his guru). Not to be confused with Bhakti Vicāra Yāyāvara Gosvāmī Mahārāja (#1667). Ficha creada el 21-12-2026 con los textos de la app (Rūpānuga Bhajan, Śrī Guru Vandana).",
  tags: "",
};
const TEXT = `## In short

**${NAME}** (also written *Bhakti Vichār Bishnu Mahārāj*) is the present ācārya of the **Śrī Kṛṣṇa Caitanya Mission**, founded by his dīkṣā-guru **[[Bhakti Vaibhava Purī Gosvāmī Mahārāja#ficha-1583|Bhakti Vaibhava Purī Gosvāmī Mahārāja]]**. Its main āśrama is the Śrī Gaura Sārasvata Āśrama at Īśodyāna, Māyāpura.

## His gurus

In the preface of *Rūpānuga Bhajan* he names his three gurus, all of them direct disciples of **[[Śrīla Bhakti Siddhānta Sarasvatī#ficha-124|Śrīla Bhakti Siddhānta Sarasvatī Ṭhākura Prabhupāda]]**:

- **dīkṣā-guru:** Bhakti Vaibhava Purī Gosvāmī Mahārāja;
- **sannyāsa-guru:** Bhakti Jīvana Janārdana Gosvāmī Mahārāja, vice-president of the Śrī Kṛṣṇa Caitanya Mission;
- **śikṣā-guru:** Nityānanda Dāsa Brahmacārī (later Nityānanda Gosvāmī Mahārāja), Śrīla Prabhupāda's personal servant and cook.

## Life

- **1979** — travelling to Mathurā with his guru, he met **[[Śrīla Bhaktivedānta Nārāyaṇa Gosvāmī Mahārāja#ficha-1809|Śrīla Bhaktivedānta Nārāyaṇa Gosvāmī Mahārāja]]** for the first time, at Śrī Keśavajī Gauḍīya Maṭha, and saw how close he was to Purī Mahārāja (his homage in *Śrī Guru Vandana*).
- Śrīla Nārāyaṇa Mahārāja came, at Purī Mahārāja's invitation, to inaugurate their temples and install the Deities: Śrī Caitanya Candra Āśrama, Aitota, Purī (Ratha-yātrā 1982); Kovur, West Godāvarī (1984); Bhaktivinoda Āśrama, Ānanda Nagar, Brahmapura (1988); Rādhā Nagar, Lawson's Bay Colony, Viśākhāpaṭṭanam (1989).
- In Kārtika he went to Vraja-maṇḍala parikramā with hundreds of Oriya devotees, in Śrīla Nārāyaṇa Mahārāja's party; once Mahārāja spoke in Hindi and he translated into Oriya.
- **1986** — at the Śrī Gauḍīya Maṭha of Subhasapalli, Kharagpur (West Bengal), he was present when his three gurus spoke one morning on rāgānugā- and rūpānuga-bhakti; Janārdana Gosvāmī Mahārāja wrote it down in Oriya, and he later translated it as *Rūpānuga Bhajan* (2022).
- He travelled with Purī Mahārāja to New York (with Vrajendra Nandana Brahmacārī, both from India), where they did kīrtana in the Twin Towers (record text of Purī Mahārāja).
- **December 2010** — he was among the sannyāsīs who came to Jagannātha Purī for Śrīla Nārāyaṇa Mahārāja's last days (*Śrīla Gurudeva — The Supreme Treasure*, vol. 2: «from Śrī Kṛṣṇa Caitanya Mission, Śrīpad Bhakti Vicāra Viṣṇu Mahārāja and Śrīpad Bhakti Svarūpa Śrīdhara Mahārāja»; another passage of the same book puts him with the Śrī Caitanya Gauḍīya Maṭha).

## His books in the app

- *Rūpānuga Bhajan* — translation, with a short life of Bhakti Jīvana Janārdana Gosvāmī Mahārāja.
- He gave the Sanskrit verses of *Śrī Guru-vāṇī* (teachings of Purī Mahārāja), and wrote a homage in *Śrī Guru Vandana*.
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
const rows = await inv("list_persons");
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
  console.log(m?.__err || k?.__err ? `✗ árbol: ${m?.__err || k?.__err}` : `  bajo #${GURU} (dīkṣā)`);
}
const docs = await inv("list_docs", {});
if (!docs.some((d) => d.dir === "Texto principal" && d.title === NAME)) {
  const doc = await inv("create_doc", { personId: id, title: NAME, collection: "Texto principal" });
  const s = await inv("save_section", { docId: doc, ordinal: 0, text: TEXT });
  console.log(s?.__err ? `✗ texto: ${s.__err}` : `  Texto principal #${doc}`);
} else console.log("  el Texto principal ya está");
ws.close();
