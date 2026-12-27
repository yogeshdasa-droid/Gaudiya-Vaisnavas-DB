// Nine records with a guru or a work that was not theirs, and two lectures under another date (Whisper, 27-12-2026: «sí, haz estos cambios»).
// Through the app itself, so every record and text keeps its version of before. Each change looks first for what there was: run twice, it does
// nothing the second time.   node gurus-y-obras.mjs <port of the app>
const page = (await (await fetch(`http://127.0.0.1:${process.argv[2]}/json`)).json()).find((p) => p.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); let n = 0;
const send = (method, params) => new Promise((r) => { const id = ++n; const f = (m) => { const d = JSON.parse(m.data); if (d.id === id) (ws.removeEventListener("message", f), r(d.result)); }; ws.addEventListener("message", f); ws.send(JSON.stringify({ id, method, params })); });
const inv = async (cmd, args = {}) => { const r = await send("Runtime.evaluate", { expression: `window.__TAURI_INTERNALS__.invoke(${JSON.stringify(cmd)}, ${JSON.stringify(args)}).then((r) => JSON.stringify(r ?? null))`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(`${cmd}: ${JSON.stringify(r.exceptionDetails.exception?.value ?? r.exceptionDetails.exception?.description)}`); return JSON.parse(r.result.value); };
const KEYS = ["name", "aka", "appearance", "disappearance", "place", "guru", "disciples", "works", "notes", "tags"];
const person = async (id) => { const r = await inv("get_person", { id }), p = r.person ?? r; return Object.fromEntries(KEYS.map((k) => [k, Array.isArray(p[k]) ? p[k].join(", ") : (p[k] ?? "")])); };
const about = (notes, line) => (notes.includes(line) ? notes : notes.includes("About this record:\n") ? notes.replace("About this record:\n", `About this record:\n${line}\n`) : `${notes.trim()}${notes.trim() ? "\n\n" : ""}About this record:\n${line}`);
const DAY = "(27-12-2026)", log = (...a) => console.log(...a);

/** The fields of a record: { field: [what there was, what there is to be] } and a line on it for «About this record». */
async function fields(id, name, set, line) {
  const p = await person(id); if (p.name !== name) throw new Error(`#${id} se llama «${p.name}»`);
  const now = { ...p }, done = [];
  for (const [k, [was, to]] of Object.entries(set)) { if (p[k] === to) continue; if (p[k] !== was) throw new Error(`#${id} ${k}: «${p[k]}»`); now[k] = to; done.push(`${k}: «${was}» → «${to}»`); }
  if (line) now.notes = about(p.notes, line);
  if (KEYS.every((k) => now[k] === p[k])) return log(`#${id} igual`);
  await inv("update_person", { id, fields: now }); log(`#${id} ${name}: ${done.join("; ") || "nota"}`);
}
/** Pieces of a text, each one found once. */
async function text(id, swaps) {
  const secs = await inv("get_sections", { docId: id, from: 0, to: 99999 });
  for (const s of secs) { let t = s.text; for (const [a, b] of swaps) { const k = t.split(a).length - 1; if (k > 1) throw new Error(`${id}: ${k} veces «${a.slice(0, 40)}»`); if (k) t = t.replace(a, () => b); } if (t !== s.text) { await inv("set_section_text", { docId: id, ordinal: s.ordinal, text: t }); log(`texto ${id}: puesto`); } else log(`texto ${id}: igual`); }
}
/** Under another guru in the tree, and in the «disciples» and «guru» of both. */
async function under(id, from, to, kind, before = null) {
  const t = (await inv("list_persons")).find((p) => p.id === id); if (!t) throw new Error(`no hay #${id}`);
  const parent = t.tree?.parent ?? null; if (parent === to) return log(`#${id} ya está bajo #${to}`);
  if (parent !== from) throw new Error(`#${id} está bajo #${parent}`);
  await inv("move_person", { id, place: { parent: to, before } }); await inv("set_tree_kind", { id, kind }); await inv("relate", { disciple: id, guru: to, kind, oldGuru: from }); log(`#${id}: de #${from} a #${to} (${kind})`);
}

// ------------------------------------------------------------ gurus
await under(755, 1466, 274, "disciple");
await fields(755, "Kṛṣṇadāsa Brahmacārī", {}, `The record gave Śrīnivāsa Ācārya as his guru, and the lineage had him there ${DAY}.`);
await text(7139, [["This record gives Śrīnivāsa Ācārya as his guru. The *Caitanya-caritāmṛta*, the *Śākhā-nirṇayāmṛta* and the *Bhakti-ratnākara* all make him a disciple of Gadādhara Paṇḍita, already in Vṛndāvana when Śrīnivāsa came there as a young man.", "**Gadādhara Paṇḍita**: so the *Caitanya-caritāmṛta*, the *Śākhā-nirṇayāmṛta* and the *Bhakti-ratnākara* have it. He was already in Vṛndāvana when Śrīnivāsa Ācārya came there as a young man."]]);

await under(918, 759, 1851, "disciple");
await fields(918, "Mīnaketana Ramdasa", {}, `The record gave Kṛṣṇadāsa Kavirāja as his guru, and the lineage had him there ${DAY}.`);
await text(7147, [["This record gives Kṛṣṇadāsa Kavirāja as his guru. In the *Caitanya-caritāmṛta* it is rather the other way: Rāmadāsa was the servant of Nityānanda whom Kṛṣṇadāsa received in his house with reverence.", "**Nityānanda Prabhu**, whose servant he was (*Caitanya-caritāmṛta*, Ādi 5.161, 11.53). Kṛṣṇadāsa Kavirāja received him in his house with reverence."]]);

const UNKNOWN = "Not known: no old book names him";
if ((await person(1186)).guru !== UNKNOWN) await inv("unrelate", { disciple: 1186, guru: 1466 });
await fields(1186, "Rāghava Gosvāmī", { guru: ["", UNKNOWN] }, `The record gave Śrīnivāsa Ācārya as his guru ${DAY}.`);
await inv("set_line_info", { id: 1186, guru: null, note: "He took Śrīnivāsa and Narottama round Vraja; his own guru is not known.", disputed: false });
await text(7160, [["No old source names him. This record gives Śrīnivāsa Ācārya, but Rāghava was already an elder at Govardhana when Śrīnivāsa came to Vraja as a young man.", "No old source names him: in his own book he bows to his guru without giving his name (*Kṛṣṇa-bhakti-ratna-prakāśa* 1.2). He was already an elder at Govardhana when Śrīnivāsa came to Vraja as a young man."]]);

await fields(1675, "Vidyāvācaspati", { guru: ["Viṣṇudāsa", ""] }, `The record gave Viṣṇudāsa as his guru: it is his own name ${DAY}.`);

// ------------------------------------------------------------ the two Kṛṣṇānandas
const RASIKA = "Kṛṣṇānanda (disciple of Rasikānanda)", list = await inv("list_persons"); let other = list.find((p) => p.name === RASIKA)?.id;
await under(793, 1908, 1851, "associate");
if (!other) { other = await inv("new_person", { fields: { ...Object.fromEntries(KEYS.map((k) => [k, ""])), name: RASIKA, guru: "Rasikānanda Prabhu", notes: `Disciple of Rasikānanda Prabhu, named in three places of the Rasika-maṅgala (Paścima 14.132, 14.144, 14.152): perhaps more than one person.\n\nAbout this record:\nIt was in the record of Kṛṣṇānanda, the son of Ratnagarbha Ācārya, companion of Nityānanda (#793) ${DAY}.` } }); log(`ficha nueva #${other}`); }
if ((list.find((p) => p.id === other)?.tree?.parent ?? null) !== 1908) { await inv("move_person", { id: other, place: { parent: 1908, before: 972 } }); await inv("set_tree_kind", { id: other, kind: "disciple" }); await inv("relate", { disciple: other, guru: 1908, kind: "disciple", oldGuru: null }); await inv("mark_distinct", { ids: [793, other] }); }
{ const t = (await inv("get_sections", { docId: 800, from: 0, to: 99999 })).map((s) => s.text).join("\n"), end = "(Rasikamaṅgala Pascima 14.132).", i = t.indexOf(end); if (i >= 0) { const piece = t.slice(0, i + end.length); if (/Nityānanda|Ratnagarbha/.test(piece) || piece.split("Rasikānanda").length !== 4) throw new Error("800: el trozo no es el que era"); log(`texto ${await inv("move_text", { docId: 800, fragment: piece, toPerson: other, title: "Kṛṣṇānanda" })}: de la ficha #793 a la #${other}`); } }
await fields(793, "Kṛṣṇānanda", {}, `The record also held Kṛṣṇānanda the disciple of Rasikānanda, now in a record of its own (#${other}) ${DAY}.`);
await text(7140, [["- Disciples of **Rasikānanda Prabhu**, named in three places of the *Rasika-maṅgala* (Paścima 14.132, 14.144, 14.152).", `- A disciple of **Rasikānanda Prabhu**, named in three places of the *Rasika-maṅgala* (Paścima 14.132, 14.144, 14.152): he has a record of his own, #${other}.`], [" The record also keeps some others of the same name.", ""]]);

// ------------------------------------------------------------ births, works and a link
await fields(967, "Nandāi", { appearance: ["1870 Saṁvat, in Vṛndāvana (the record's text)", ""], place: ["Vṛndāvana", "Purī"], works: ["Sukaduta Mahakavya; Prema-vilāsa Kāvya", ""] }, `The record gave the birth (Vṛndāvana, 1870 Saṁvat) and two works (Śuka-dūta, Prema-vilāsa Kāvya) of Nandakiśora Candra dāsa, a later author ${DAY}.`);
await text(7151, [["- The birth in Vṛndāvana in 1870 Saṁvat, and the books *Śuka-dūta* and *Prema-vilāsa Kāvya*, given in this record, are of a later author, **Nandakiśora Candra dāsa**, whose notice stands next to this one in the source.", "- **Nandakiśora Candra dāsa**, a later author, born in Vṛndāvana in 1870 Saṁvat, who wrote the *Śuka-dūta* and the *Prema-vilāsa Kāvya*: his notice stands next to this one in the source."]]);
await fields(1279, "Rāmānanda Basu", { works: ["Murāri Gupta's Krsncaitanyacaritam; Caitanya Candrodaya-natakam", ""] }, `The record gave as his works two books that only name him: Murāri Gupta's Caitanya-carita and Kavi Karṇapūra's Caitanya-candrodaya ${DAY}.`);
await text(7163, [["The two books that the record gives as his works, Murāri Gupta's *Caitanya-carita* and Kavi Karṇapūra's *Caitanya-candrodaya*, are not by him: they are books where he is named.", "Murāri Gupta's *Caitanya-carita* and Kavi Karṇapūra's *Caitanya-candrodaya* name him; they are not works of his."]]);
await fields(1375, "Santoṣa Datta", { works: ["Sangitamadhava", ""] }, `The record gave the Saṅgīta-mādhava as his work: Govinda Kavirāja wrote it at his request ${DAY}.`);
{ const p = await person(1889), i = p.notes.indexOf("<!-- links -->"); if (i < 0) log("#1889 igual"); else { const rest = p.notes.slice(i).trim().split("\n"); if (rest.length !== 2 || !rest[1].startsWith("- [prueba](")) throw new Error("#1889: hay más enlaces"); await inv("update_person", { id: 1889, fields: { ...p, notes: p.notes.slice(0, i).trim() } }); log("#1889: sin el enlace de prueba"); } }

// ------------------------------------------------------------ the two lectures, and who quotes the first by its date
for (const [id, was, to] of [[4987, "2001-01-13", "2001-02-13"], [5161, "2002-09-09", "2002-11-09"]]) { const { doc } = await inv("get_doc", { id }); if (doc.title.startsWith(to)) { log(`charla ${id} igual`); continue; } if (!doc.title.startsWith(was + " · ")) throw new Error(`charla ${id}: ${doc.title}`); await inv("update_doc", { docId: id, meta: { title: to + doc.title.slice(was.length), date: doc.date ?? "", collection: doc.collection, personId: doc.personId ?? null } }); log(`charla ${id}: ${was} → ${to}`); }
for (const id of [5634, 5653, 5655]) for (const s of await inv("get_sections", { docId: id, from: 0, to: 99999 })) { const t = s.text.replace(/; listed under 2001-01-13/g, "").replace(/2001-01-13/g, "2001-02-13"); if (t !== s.text) { await inv("set_section_text", { docId: id, ordinal: s.ordinal, text: t }); log(`texto ${id}: la fecha de la charla`); } else log(`texto ${id}: igual`); }
process.exit(0);
