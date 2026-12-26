// Qué canción es cada grabación de «_resources» cuando su nombre no lo dice (o engaña), y cómo se llama cada cantante. La app
// las reconoce sola por el nombre (src/songAudio.ts); aquí va solo lo que se ha mirado a mano (26-12-2026).
// Escribe el JSON que la app guarda en «pref:songAudio». Uso:
//   node canciones-mp3.mjs "<carpeta _resources>" <songAudio.mjs compilado> <giti.json (secciones de #7093)> <salida.json>
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";

const [, , DIR, LIB, GITI, SALIDA] = process.argv;
const { songKey } = await import(pathToFileURL(LIB).href);

// carpeta/archivo (sin .Mp3) → canciones, por su nombre en el libro sin tildes ni «Śrī»; vacío: de ninguna
const OF = `
Acyutananda swami/Bhoga arati = madhyahna bhoga arati
Acyutananda swami/Dainya o prapatti = hari he dayala mora
Acyutananda swami/Gopinatha = gopinatha mama nivedana suno
Acyutananda swami/Gurudeva = gurudeva krpa bindu diya
Acyutananda swami/Jaya radha madhava = jaya radha madhava jaya kunja bihari
Acyutananda swami/Manah siksa = nitai pada kamala
Acyutananda swami/Nama sankirtana = hari haraye namah krsna
Acyutananda swami/Prasada-sevaya ii = bhai re eka dina santipure
Acyutananda swami/Prayer to lord nrsimha = nrsimha stuti
Acyutananda swami/Prayer to the lotus feet of krsna = krsna tava punya habe bhai
Acyutananda swami/Sakhi vrnde vijnapti = radha krsna prana mora
Acyutananda swami/Saparsada bhagavad vraha janita vilapa = je anilo prema dhana
Acyutananda swami/Savarana sri gaura mahima = gaurangera duti pada
Acyutananda swami/Savarana sri gaura = krsna caitanya prabhu daya karo more
Acyutananda swami/Siddhi lalasa = kabe gaura vane
Acyutananda swami/Sri guru vandana = guru carana padma
Acyutananda swami/Sri nama = gay gora madhura svare
Acyutananda swami/Sri nrsimha pranama = nrsimha stuti
Acyutananda swami/Sri radhika stava = radhe jaya jaya madhava dayite
Acyutananda swami/Sri sri gaura nityanander daya = parama karuna
Acyutananda swami/Sri sri gurvastakam = gurvastakam
Acyutananda swami/Sri tulasi kirtana = tulasi parikrama and arati 2
Acyutananda swami/Tulasi arati = tulasi parikrama and arati 2
Acyutananda swami/Sri vraha dhama mahimamrta = jaya radhe jaya krsna
Bhakti caru swami/Sri gurvastakam = gurvastakam
Classic iskcon tapes/Jai radha madhav = jaya radha madhava jaya kunja bihari
Damodara/Ali mene = ali mohe lage vrndavana niko
Gour govinda bajams/Karama geyana = hari he prapance podiya
Gour govinda bajams/Manahshiksha (nitaypadakamala) = nitai pada kamala
Gour govinda bajams/Nitainame = nitai ki nama enece re
Jagait singh/Radha ramana haribol (single) = jay jay radha ramana haribol
Karnamrita/Tava kathamrtam tapta jivanam = gopi gita
Krishna das/Arati-kirtans/Tulasi krsna preyasi, hari haraye = tulasi parikrama and arati 1; tulasi parikrama and arati 2; hari haraye namah krsna
Kishori mohan gaura sundara etc/Gaurasundar gurudev kabe tava karuna prakase = gurudeva kabe tava karuna prakase
Kishori mohan gaura sundara etc/Gaurasundar palya dasi kori = palya dasi kori
Kishori mohan gaura sundara etc/Gaurasundar vrsabhanu suta = vrsabhanu suta
Kishori mohan gaura sundara etc/Sri guru gaura vibhavari sesa = mangala arati; vibhavari sesa
Krishna das/2001/Emon gaur vina nahi ar = emona gauranga bina nahi ara
Krishna das/Arati-kirtans/Jaya jaya goracander jaya jaya radha krsna = gaura arati; yugala arati
Krishna das/Krishna dasa/Guruvastakam = gurvastakam
Krishna das/Krishna dasa/Sri radhe rani =
Krishna das/Mumbai 2004/Jaya radha madhava = jaya radha madhava jaya kunja bihari
Krishna das/Mumbai 2004/Namami nanda nandanam = nanda nandanastakam
Krishna das/Navadvipa 2006/Jaya radha madhava gurudev t = jaya radha madhava jaya kunja bihari
Live kirtans/Jaya radha madhava = jaya radha madhava jaya kunja bihari
Live kirtans/Srita kamala = mangala gitam
Lost gaudiya recordings/Dainya prarthana giti = kabe sri caitanya more
Lost gaudiya recordings/Nivedana =
Magala artic songs/1 Sri gurusatakam = gurvastakam
Magala artic songs/6A krsna hoite caturmukha = guru parampara
Manjari/Srita kamala = mangala gitam
Muni maharaja/Bhajanamrtam/Gopinath = gopinatha mama nivedana suno
Muni maharaja/Bhajanamrtam/Sri gaura giti = sakhe kalaya gauram udaram
Muni maharaja/Bhajanamrtam/Sri sri radhika pada padme vijnapti = radhe jaya jaya madhava dayite
Muni maharaja/Bhaktivinoda/Hari hari kabe mora = hari hari kabe mora habe heno dina
Muni maharaja/Gita govinda/Dhira samire yamuna tire = rati sukha sare
Muni maharaja/Gita govinda/Gita-govinda_song02_srita-kamala = mangala gitam
Muni maharaja/Navadvipa 2006/Srita kamala i = mangala gitam
Muni maharaja/Navadvipa 2006/Srita kamala = mangala gitam
Others/Ali mohe lage sudevi = ali mohe lage vrndavana niko
Others/Ganga devi stotram tkd = ganga stotram
Others/Gaur giti = sakhe kalaya gauram udaram
Others/Jaya jaya deva hare = mangala gitam
Others/Jaya radha madhav = jaya radha madhava jaya kunja bihari
Others/Namaminandanandana = nanda nandanastakam
Others/Vrindavana niko = ali mohe lage vrndavana niko
Radha krsna temple/Bhaja bhakata and arati = madhyahna bhoga arati
Radha krsna temple/Bhaja mana hure = bhajahu re mana
Radha krsna temple/Sri gurvastakam = gurvastakam
Sadhu maharaja/Bandhu = bandhu sange
Sadhu maharaja/Emon gaur vina nahi ar = emona gauranga bina nahi ara
Sadhu maharaja/Radhe madhava dayite - bv sadhu maharaja = radhe jaya jaya madhava dayite
Sanskrit and kartika/Gaur-giti = sakhe kalaya gauram udaram
Sanskrit and kartika/Rvb tattvastakam = radha vinoda bihari tattvastakam
Srila gurudeva/Gopi gita/Gopi-gita including invocation = gopi gita
Srila gurudeva/Gurudeva album/Hari hari kabe mora = hari hari kabe mora hoibe sudina
Srila gurudeva/Part1/Om agyana timirandhasya = mangalacarana
Srila prabhupada/Cd's/Cd 05 3  sri krsna caitanya prabhu (savarana sri gaura pada padme) = krsna caitanya prabhu daya karo more
Srila prabhupada/Cd's/Cd03 01 nama sankirtana = hari haraye namah krsna
Srila prabhupada/Sp's/Sp  ista-deve vijnapti 19 15 = hari hari biphale janama goainu
Srila prabhupada/Sri sri guruvastakam i = gurvastakam
Srila prabhupada/Sri sri guruvastakam ii = gurvastakam
Srila prabhupada/Sri sri guruvastakam iii = gurvastakam
Srila prabhupada/Sri sri guruvastakam = gurvastakam
Tamal krsna/Evening arati = gaura arati
Tamal krsna/Jayati te'dhikam = gopi gita
Tamal krsna/Mana re = mana re kaho na gaura katha
Tamal krsna/Sri guru carana ii = guru carana padma
Tamal krsna/Yasodanandana krsna = jaya yasoda nandana krsna
Vallabha thirta maharaja/Jaya radha madhava = jaya radha madhava jaya kunja bihari
Various/Kiba jaya jaya gaurachandra swarupa damodar dasa = gaura arati
Vayasaki/Bhaja hunre mana = bhajahu re mana
Vayasaki/Gopinath = gopinatha mama nivedana suno
`;

// la carpeta → el cantante ("": no se sabe quién canta, sale «Otros»; las que no están salen con su nombre tal cual)
const SINGERS = {
  "Acyutananda swami": "Acyutānanda Svāmī",
  "Aindra prabhu": "Aindra Prabhu",
  "Aranya maharaja": "Śrīpāda Araṇya Mahārāja",
  "Bhajans": "",
  "Bhakti caru swami": "Bhakti Cāru Svāmī",
  "Bhakti swarup swami": "Bhakti Svarūpa Svāmī",
  "Classic iskcon tapes": "Classic ISKCON Tapes",
  "Damodara": "Dāmodara",
  "Gour govinda bajams": "Śrīla Gour Govinda Svāmī",
  "Jagait singh": "Jagjit Singh",
  "Janaki": "Jānakī",
  "Karnamrita": "Karṇāmṛta Dāsī",
  "Kesavaji": "Keśavajī",
  "Kishori mohan gaura sundara etc": "Kiśorī-mohana, Gaurasundara…",
  "Krishna das": "Kṛṣṇa Dāsa",
  "Live kirtans": "Live Kīrtanas",
  "Lost gaudiya recordings": "Lost Gauḍīya Recordings",
  "Madhavi": "Mādhavī",
  "Magala artic songs": "Maṅgala-ārati",
  "Mahatma dasa": "Mahātmā Dāsa",
  "Manjari": "Mañjarī",
  "Muni maharaja": "Śrīpāda Muni Mahārāja",
  "Others": "",
  "Pramode puri maharaja": "Śrīla Bhakti Pramoda Purī Mahārāja",
  "Radha krsna temple": "Radha Krishna Temple (London)",
  "Raksaka sridara m": "Śrīla Bhakti Rakṣaka Śrīdhara Mahārāja",
  "Rasika dasi": "Rasikā Dāsī",
  "Sadhu maharaja": "Śrīpāda Sādhu Mahārāja",
  "Sanskrit and kartika": "Sanskrit & Kārtika",
  "Seshsayi prabhu": "Śeṣaśāyī Prabhu",
  "Srila gurudeva": "Śrīla Gurudeva",
  "Srila prabhupada": "Śrīla Prabhupāda",
  "Sudarshan prabhu": "Sudarśana Prabhu",
  "Tamal krsna": "Tamāla-kṛṣṇa",
  "Vakreshvar": "Vakreśvara",
  "Vallabha thirta maharaja": "Śrīla Bhakti Ballabha Tīrtha Mahārāja",
  "Various": "",
  "Vayasaki": "Vaiyāsaki Dāsa",
};

const files = readdirSync(DIR, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile() && /\.(mp3|m4a)$/i.test(e.name))
  .map((e) => relative(DIR, join(e.parentPath, e.name)).replaceAll("\\", "/"));
const byStem = new Map(files.map((f) => [f.replace(/\.(mp3|m4a)$/i, ""), f]));
const keys = new Set(JSON.parse(readFileSync(GITI, "utf8")).sections.filter((s) => /^::: verse/m.test(s.text)).map((s) => songKey(s.heading.split(" › ").at(-1))));
const of = {}, malas = [];
for (const l of OF.trim().split("\n")) {
  const i = l.indexOf(" =");
  const stem = l.slice(0, i), songs = l.slice(i + 2).split(";").map((x) => x.trim()).filter(Boolean);
  if (!byStem.has(stem)) malas.push(`no está el archivo: ${stem}`);
  for (const s of songs) if (!keys.has(s)) malas.push(`no hay canción: ${s}  (${stem})`);
  of[byStem.get(stem)] = songs;
}
for (const s of Object.keys(SINGERS)) if (!files.some((f) => f.startsWith(s + "/"))) malas.push(`no hay carpeta: ${s}`);
if (malas.length) { console.log(malas.join("\n")); process.exit(1); }
writeFileSync(SALIDA, JSON.stringify({ of, singers: SINGERS }));
console.log(`${files.length} grabaciones, ${Object.keys(of).length} puestas a mano, ${Object.keys(SINGERS).length} cantantes → ${SALIDA}`);
