// node fichas-discipulos-3.mjs [puerto] [--dry]   (22-12-2026, Whisper: «haz las fichas de los 8 discípulos»)
// The eight disciples of Śrīla Bhakti Siddhānta Sarasvatī (#124, dīkṣā) left without a record on 21-12 («pocos datos»),
// searched now in the whole library (every section, diacritics folded):
//   Bhakti Kusuma Śramaṇa, Bhakti Vikāsa Hṛṣīkeśa, Bhakti Bhūdeva Śrautī, Bhakti Viveka Bhāratī,
//   Bhakti Vilāsa Gabhastinemi, Narahari Sevā-vigraha, Sundara-gopāla Brahmacārī, Bhakti Vijñāna Āśrama.
// Lines: #1808 Bhakti Vallabha Tīrtha → Kusuma Śramaṇa (śikṣā: «my śikṣā-guru», Affectionately Yours);
//        #2007 Śrīrūpa Siddhāntī → Viveka Bhāratī (śikṣā) and → Vijñāna Āśrama (sannyāsa 1941);
//        #1811 Bhakti Vilāsa Tīrtha → Vijñāna Āśrama (sannyāsa).
// Their names in the Texto principal of other records become links (first plain occurrence, once per document).
// Twice = nothing new.
const args = process.argv.slice(2);
const dry = args.includes("--dry");
const port = args.find((a) => /^\d{4,5}$/.test(a)) || "9336";
const GURU = 124;
const L = (id, name, label = name) => `[[${name}#ficha-${id}|${label}]]`;
const BSS = L(124, "Śrīla Bhakti Siddhānta Sarasvatī");
const MADHAVA = L(1794, "Śrīla Bhakti Dayita Mādhava Gosvāmī", "Mādhava Mahārāja");
const KESAVA = L(1798, "Śrīla Bhakti Prajñāna Keśava Gosvāmī Mahārāja", "Keśava Mahārāja");
const SRIDHARA = L(1802, "Śrīla Bhakti Rakṣaka Śrīdhara Deva Gosvāmī", "Śrīdhara Mahārāja");
const PURI = L(1799, "Bhakti Pramoda Purī Gosvāmī Mahārāja");
const VTIRTHA = L(1808, "Bhakti Vallabha Tīrtha Gosvāmī Mahārāja");
const VILASA = L(1811, "Bhakti Vilāsa Tīrtha Gosvāmī Mahārāja");
const SIDDHANTI = L(2007, "Bhakti Śrīrūpa Siddhāntī Gosvāmī Mahārāja");
const DAMODARA = L(1800, "Bhakti Prapanna Dāmodara Gosvāmī Mahārāja");
const VAMANA = L(1810, "Śrīla Bhaktivedānta Vāmana Gosvāmī Mahārāja", "Vāmana Mahārāja");
const NARAYANA = L(1809, "Śrīla Bhaktivedānta Nārāyaṇa Gosvāmī Mahārāja", "Bhaktivedānta Nārāyaṇa Mahārāja");
const SVAMI = L(125, "Śrīla Bhaktivedānta Svāmī Prabhupāda", "Bhaktivedānta Svāmī");
const YAYAVARA = L(1667, "Bhakti Vicāra Yāyāvara Gosvāmī Mahārāja", "Yāyāvara Mahārāja");
const KUMUDA = L(810, "Bhakti Kumuda Santa Gosvāmī Mahārāja", "Kumuda Santa Mahārāja");
const VAIK = L(2439, "Bhakti Gaurava Vaikhānasa Gosvāmī Mahārāja", "Vaikhānasa Mahārāja");
const KKESAVA = L(2443, "Kṛṣṇa-keśava Brahmacārī");
const MADHU = L(2447, "Bhakti Kamala Madhusūdana Gosvāmī Mahārāja", "Madhusūdana Mahārāja");
const PARVATA = L(2445, "Bhakti Svarūpa Parvata Gosvāmī Mahārāja", "Bhakti Svarūpa Parvata Mahārāja");
const PARAMA = L(2446, "Bhaktyāloka Paramahaṁsa Mahārāja", "Mahānanda Brahmacārī");
const GKB = L(1819, "Śrīla Gaura Kiśora Dāsa Bābājī", "Gaura Kiśora dāsa Bābājī");
const MAM = "*Mis amados maestros* (articles of *Śrī Caitanya-vāṇī*)";
const NOTE = " Ficha creada el 22-12-2026 con los textos de la app.";
const ids = {};
const ref = (key) => (ids[key] ? L(ids[key], R.find((r) => r.key === key).name) : R.find((r) => r.key === key).name);

const R = [
  {
    key: "kusuma", name: "Bhakti Kusuma Śramaṇa Gosvāmī Mahārāja",
    fields: {
      aka: "Śramaṇa Mahārāja, Bhakti Kusum Shraman Maharaj, Bhaktikusum Sraman Maharaja, Bhakti Kusuma Śravaṇa (misprint)",
      appearance: "1900, Dacca (Ḍhākā), East Bengal", disappearance: "1986, Mokṣadā Ekādaśī",
      place: "Cuḍāin (Ḍhākā district); Śrī Caitanya Maṭha, Māyāpura; Śrī Sārasvata Gauḍīya Śramaṇa Āśrama (Yogapīṭha, Māyāpura)",
      guru: "Śrīla Bhakti Siddhānta Sarasvatī Ṭhākura Prabhupāda; sannyāsa 1948",
      disciples: "", works: "Prabhupāda Śrīla Sarasvatī Ṭhākura (biography, Śrī Caitanya Maṭha, 1983); editor of the monthly Gauḍīya; Bengali Padyāvalī (publisher); the Navadvīpa calendar",
      notes: "Ācārya of the Śrī Caitanya Maṭha from 1976. Śikṣā-guru of Bhakti Vallabha Tīrtha Mahārāja, who learned from him proofreading and composing the calendar." + NOTE,
    },
    from: [[1808, "siksa"]], to: [],
    text: () => `## In short

**Śrīla Bhakti Kusuma Śramaṇa Gosvāmī Mahārāja** (1900–1986), from Ḍhākā, was a disciple and secretary of ${BSS}, editor of the monthly *Gauḍīya*, author of the biography *Prabhupāda Śrīla Sarasvatī Ṭhākura*, and from **1976** ācārya of the **Śrī Caitanya Maṭha** of Māyāpura (*Rays of the Harmonist*, Kārttika 2005, «About the author»).

## In the texts of the app

- **1900** — born in Dacca; after school he studied medicine, and there met a disciple of Śrīla Prabhupāda who brought him to the Gauḍīya Maṭha. *The Holy Life* calls him «Śramaṇa Mahārāja **of Cuḍāin**» (Ḍhākā district).
- **1928** — publication manager of the daily *Nadia Prakāśa*, edited by Praṇavānanda Brahmacārī (later ${PURI}); by Śrīla Prabhupāda's order he worked in the publications department with Praṇavānanda (*Bhagavata Dharma*, November 2019). He often travelled with Śrīla Prabhupāda as his **secretary**.
- **1948** — tridaṇḍi-sannyāsa; soon after, editor of the monthly *Gauḍīya*. He wrote *Prabhupāda Śrīla Sarasvatī Ṭhākura* (Māyāpura, Śrī Caitanya Maṭha, 1983) — the life and preaching principles of Śrīla Prabhupāda, quoted for his visits to Bhubaneswar (22 June 1922) and Ālālanātha (*Śrī Kṛṣṇa-kathāmṛta*) — and thousands of articles.
- He trained Kṛṣṇa-vallabha Brahmacārī (later ${VTIRTHA}) in proofreading and composing the calendar, and dictated articles to him; many of his articles appeared in *Śrī Caitanya-vāṇī* under a pseudonym (*The Holy Life*). Bhakti Vallabha Tīrtha Mahārāja calls him «my śikṣā-guru» (*Affectionately Yours*).
- With his pūrvāśrama acquaintances he helped ${MADHAVA} preach in Ḍhākā and Mymensingh (*The Holy Life*).
- ${VAIK} found a wrong Ekādaśī in the Navadvīpa calendar he published and wrote him a gentle letter; the calendar was corrected (${MAM}).
- **1976** — ācārya of the Śrī Caitanya Maṭha and its branches. From the Śrī Caitanya Maṭha he published the Bengali *Padyāvalī*, translated by Ānanda-gopāla Vedāntācārya, with the commentary *Rasika-raṅgadā* of Vīracandra Gosvāmī (*Śrī Padyāvalī*).
- His own āśrama in the Yogapīṭha area is the **Śrī Sārasvata Gauḍīya Śramaṇa Āśrama** (*Rays of the Harmonist*, Gaura-pūrṇimā 2010); his samādhi is in Māyāpura, beside those of his godbrothers (*Śrī Guru-darśana*).
- His offering «My Heartfelt Prayers», on Śrīla Prabhupāda's viraha-tithi, appears in *Rays of the Harmonist* (Kārttika 2005).
- **Departure** — on **Mokṣadā Ekādaśī, 1986**. The calendars of *Bhagavata Dharma* (Śrī Gopīnātha Gauḍīya Maṭha) put his day just before Mokṣadā Ekādaśī.

## Other versions

- The record of ${L(1795, "Śrīla Bhakti Hṛdaya Bon Mahārāja", "Bhakti Hṛdaya Bon Mahārāja")} says that one text makes Bon Mahārāja ācārya of the Śrī Caitanya Maṭha after Śramaṇa Mahārāja; but Bon Mahārāja left in 1982, and the *Harmonist* has Śramaṇa Mahārāja as ācārya from 1976 until 1986.
`,
  },
  {
    key: "vikasa", name: "Bhakti Vikāsa Hṛṣīkeśa Gosvāmī Mahārāja",
    fields: {
      aka: "Hṛṣīkeśa Mahārāja, Bhakti Vikāśa Hṛṣīkeśa, Bhakti Vikas Hrishikesh Maharaj", appearance: "", disappearance: "",
      place: "Calcutta; Śrī Caitanya Gauḍīya Maṭha festivals; Vraja-maṇḍala parikramā",
      guru: "Śrīla Bhakti Siddhānta Sarasvatī Ṭhākura Prabhupāda", disciples: "", works: "",
      notes: "The youngest in the assembly of godbrothers at the Keśavajī Gauḍīya Maṭha (Mathurā, 1955) whose question on the svarūpa of the jīva Keśava Mahārāja answered (book «Svarūpa of the Jīva»)." + NOTE,
    },
    from: [], to: [],
    text: () => `## In short

**Śrīla Bhakti Vikāsa Hṛṣīkeśa Gosvāmī Mahārāja**, a sannyāsī disciple of ${BSS}, is remembered above all for his question on the **svarūpa of the jīva**, which ${KESAVA} answered in Mathurā in 1955 — the origin of the book *Svarūpa of the Jīva*.

## In the texts of the app

- **1952** — at the Śrī Caitanya Sārasvata Maṭha (Navadvīpa), in an iṣṭagoṣṭhī with Keśava Mahārāja, ${SRIDHARA}, ${YAYAVARA}, Paramahaṁsa and ${MADHU} (*Ācārya Kesarī*).
- **1955** — after the Vraja-maṇḍala parikramā, at the Keśavajī Gauḍīya Maṭha of Mathurā, «the youngest in that assembly … very inquisitive about tattva» folded his hands: «For a long time I have had a doubt about the svarūpa of the jīva … I have asked my senior godbrothers, but my doubt has not been dispelled» (*Ācārya Kesarī*; *Svarūpa of the Jīva*).
- He came with his whole parikramā party, with ${ref("saudha")}, to the installation of the deities in the new temple of the Śrī Devānanda Gauḍīya Maṭha (Navadvīpa, 1963), and was among the sannyāsīs at the great festival of the Śrī Caitanya Gauḍīya Maṭha of Calcutta in January 1967 (*Ācārya Kesarī*).
- **19 October 1968** — ${VAMANA}, accepting the post of ācārya after Keśava Mahārāja, greeted «the most honourable Śrīmad Bhakti Vikāsa Hṛṣīkeśa Mahārāja» among the guru-varga present (*Rays of the Harmonist*, Kārttika 2005).
- He spoke at many festivals of ${MADHAVA} in Calcutta (1956–1967), at his appearance day in Vṛndāvana, went with him on the Vraja-maṇḍala parikramā, and was present at the opening of one of his temples in Assam (Daraṅ) (*The Holy Life*).
- After a festival he rebuked ${KKESAVA} for saying that no one on the dais had met Bhagavān: «We all accept disciples now; it was imprudent to say that before our followers.» Kṛṣṇa-keśava finished his point the next day (${MAM}).
- With ${MADHU} he teased in the old way — «It was your fault I could not do the Vraja-maṇḍala parikramā» —, but they fell silent as soon as Mādhava Mahārāja came in (${MAM}).
- He praised a young sannyāsī who had spoken in fluent English; ${YAYAVARA} interrupted: without proper conduct, eloquence is only material (${MAM}).

## Doubtful

- Among the godbrothers jailed with Keśava Mahārāja after 1937 the texts name a «pūjyapāda Hṛṣīkeśa Mahārāja» (*When Kindness and Compassion Take a Form*); they do not say if he is the same.

The texts of the app do not give his birth name or his dates.

## Not to be confused

- **Hṛṣīkeśa dāsa** (Richard Shaw Brown), who lived with Bhakti Hṛdaya Bon Mahārāja in 1968–73.
`,
  },
  {
    key: "bhudeva", name: "Bhakti Bhūdeva Śrautī Gosvāmī Mahārāja",
    fields: {
      aka: "Śrautī Mahārāja, Bhakti Bhudev Srauti Maharaj, Bhaktibhudeva Srauti", appearance: "", disappearance: "",
      place: "His maṭha at Jhāḍagrāma (Medinīpura); Sanātana Gauḍīya Maṭha, Benares; Kāśī, Prayāga, Paṭnā, Medinīpura",
      guru: "Śrīla Bhakti Siddhānta Sarasvatī Ṭhākura Prabhupāda", disciples: "", works: "Editor of the Hindi «Bhāgavata» (organ of the Śrī Paramahaṁsa Maṭha, Naimiṣāraṇya) and manager of the Bhāgavata-patrikā",
      notes: "Priest at the sannyāsa of Keśava Mahārāja (Kaṭwā, Bhādra Pūrṇimā 1941). A Sanskrit scholar, «a favourite of Śrīla Prabhupāda»." + NOTE,
    },
    from: [], to: [],
    text: () => `## In short

**Śrīla Bhakti Bhūdeva Śrautī Gosvāmī Mahārāja**, a tridaṇḍi-sannyāsī disciple of ${BSS}, was a scholar of the Vedas, Upaniṣads, Purāṇas, Bhāgavatam and Gītā, a preacher in Sanskrit, Bengali, Hindi and English, and the priest of many great ceremonies of his godbrothers, among them the sannyāsa of ${KESAVA} (*Ācārya Kesarī*).

## In the texts of the app

- In Śrīla Prabhupāda's time he preached in Kāśī, Prayāga, Paṭnā and Medinīpura, managed the Hindi *Bhāgavata-patrikā*, and was praised for editing the Hindi fortnightly *Bhāgavata*, organ of the Śrī Paramahaṁsa Maṭha of Naimiṣāraṇya, and for his service to the **Sanātana Gauḍīya Maṭha** of Benares (*The Harmonist*). He preached in Medinīpura with lantern slides of the Bhāgavatam and Gītā, and at Cuttack.
- After 1937 he went on pilgrimage with Rādhā-ramaṇa dāsa (later ${KUMUDA}); he preached in Bengal with ${MADHAVA} (then Hayagrīva Brahmacārī) and the young Sajjana-sevaka (later ${VAMANA}) (*True Servant, True Master*).
- **1940** — present at the opening of the Śrī Śyāmānanda Gauḍīya Maṭha in Medinīpura.
- **Bhādra Pūrṇimā, Kaṭwā** — at the sannyāsa of Vinoda-bihārī Brahmacārī he «performed the priestly duties and instructed the brahmacārī how to put on the kaupīna and outer cloth»; ${SRIDHARA} recited the mantra (*Ācārya Kesarī*).
- At a śrāddha in Kalyāṇapura (Medinīpura) he was the priest; Keśava Mahārāja, «his godbrother and close friend», objected in writing to the errors in the rite.
- **1950** — Keśava Mahārāja came, at his request, to a great assembly at Gehūṅkhalī (Medinīpura), about 25 000 people.
- When he read Keśava Mahārāja's āratī-song to Śrīla Prabhupāda, he came from **his maṭha in Jhāḍagrāma** to Navadvīpa to congratulate him: «We thought you were only expert in managing … we could not catch even the slightest scent of your guru-niṣṭhā.»
- **1955** — with Bhakti Vijñāna Āśrama, Bhakti Jīvana Janārdana, Trivikrama and Nārāyaṇa Mahārāja he glorified the dhāma on the Vraja-maṇḍala parikramā of the Samiti, and sat in the assembly of godbrothers at the Keśavajī Gauḍīya Maṭha of Mathurā.
- **7 March 1963** — at Keśava Mahārāja's request he officiated at the installation of the deities in the new temple of the Śrī Devānanda Gauḍīya Maṭha, helped by Nārāyaṇa Mahārāja, and spoke in the evening assembly.
- **January 1967** — with ${PURI} he installed the deities and performed the homa at the opening of the new temple of the Śrī Caitanya Gauḍīya Maṭha in Calcutta; he spoke at many festivals of ${MADHAVA} (1956–1967) and was present at the opening of one of his temples in Assam (*The Holy Life*).
- *Prabandha-pañcakam* names him among the especially notable sannyāsīs of Śrīla Sarasvatī Ṭhākura. ${NARAYANA} remembered him in 1996 as «a good Sanskrit scholar».

The texts of the app do not give his birth name or his dates; *Ācārya Kesarī* calls him «nitya-līlā-praviṣṭa».
`,
  },
  {
    key: "viveka", name: "Bhakti Viveka Bhāratī Gosvāmī Mahārāja",
    fields: {
      aka: "Bhāratī Mahārāja, Bhakti Vivek Bharati Maharaj, Bhaktiviveka Bhāratī, Nayanābhirāma Prabhu (brahmacārī name), «Auli-rāṇī sannyāsī»",
      appearance: "", disappearance: "1947, Vasanta Pañcamī",
      place: "Śrī Puruṣottama Maṭha, Purī; Śrī Caitanya Maṭha, Māyāpura; Śrī Sārasvata Gauḍīya Āsana and Mission (Calcutta, Koladvīpa-Navadvīpa, Purī)",
      guru: "Śrīla Bhakti Siddhānta Sarasvatī Ṭhākura Prabhupāda", disciples: "Śikṣā: Bhakti Śrīrūpa Siddhāntī Gosvāmī Mahārāja",
      works: "Bengali Gurvāṣṭakam («dāvānala-sama saṁsāra dahane»); Bengali Gītā with the commentaries of Viśvanātha Cakravartī and Bhaktivinoda (with Siddhāntī Mahārāja)",
      notes: "Co-founder with Bhakti Śrīrūpa Siddhāntī Mahārāja of the Śrī Sārasvata Gauḍīya Āsana and Mission. Leaves the world on the same tithi as Bhakti Svarūpa Parvata Mahārāja." + NOTE,
    },
    from: [[2007, "siksa"]], to: [],
    text: () => `## In short

**Śrīla Bhakti Viveka Bhāratī Gosvāmī Mahārāja** — **Nayanābhirāma Prabhu** before sannyāsa — was one of the early sannyāsī disciples of ${BSS}, a popular preacher and kīrtana singer, śikṣā-guru of ${SIDDHANTI} and co-founder with him of the **Śrī Sārasvata Gauḍīya Āsana and Mission**. His Bengali *Gurvāṣṭakam* («dāvānala-sama saṁsāra dahane») is still sung.

## In the texts of the app

- As Nayanābhirāma Prabhu he helped Śrīla Prabhupāda preach at Daulatpur; Śrīla Prabhupāda engaged him to speak to the public: «he would sometimes make them laugh and sometimes make them cry … they would come by the thousands» (record of Bhakti Siddhānta Sarasvatī).
- **1927** — he signed with Atul Candra Bandyopādhyāya (Bhakti-sāraṅga) the invitation of the Puruṣottama Maṭha, Purī, to the festivals of Śrī Kṣetra and Ālālanātha (*The Harmonist*).
- **1931–1932** — Darjeeling (a two-hour lecture on Sanātana-dharma, 1931); the Navadvīpa-dhāma Pracāriṇī Sabhā praised his preaching «all over Bhārata»: Delhi, Darjeeling, Bhojji in the Punjab, all Bengal and Medinīpura; «by settling down as a permanent resident in Śrīdhāma Māyāpura he has dedicated himself to the service of Śrīdhāma» (*The Harmonist*).
- *The Harmonist* also shows him garlanding the Governor of Bengal at the Śrī Caitanya Maṭha, leading the reading of the Lord's appearance at Gaura-pūrṇimā, and preaching in Dacca, Cuttack, Purī, Baliati, Chakdah, Dum Dum and Bharatpur (Vraja).
- Siddha-svarūpa Brahmacārī (later Siddhāntī Mahārāja) first heard the message of Mahāprabhu from him while at college, and preached with him (*Rays of the Harmonist*, Kārttika 2006; ${MAM}).
- Rādhā-ramaṇa Brahmacārī (later ${KUMUDA}) asked him to be spared from the Ḍhākā exhibition to go on with his grammar studies (${MAM}).
- ${PURI} remembers the affection of his aunt, the «Mother» of the Ṭhākura-bāḍī temple (*Lectures*).
- **After 1937** — with Siddhāntī Mahārāja he founded the **Śrī Sārasvata Gauḍīya Āsana and Mission**, with branches in Calcutta, Koladvīpa (Navadvīpa) and Purī. They republished the Gītā, Brahma-sūtra, *Sindhu-bindu-kiraṇa* and Upaniṣads, and the Bengali Gītā with Viśvanātha Cakravartī's commentary and Bhaktivinoda's *Rasika-rañjana*, which ${NARAYANA} studied and calls «these two śikṣā-gurus» (*Bhagavad-gītā*, preface; *Navadvīpa-dhāma*).
- **Departure** — in **1947** (*Rays of the Harmonist*, Kārttika 2006); his tithi is **Vasanta Pañcamī**, the same as that of ${PARVATA} (${SRIDHARA}, *Sermons*; *Bhagavata Dharma*; *Śrīmatī Viṣṇupriyā Devī*). Śrīdhara Mahārāja: «Śrī Bhāratī Mahārāja was very popular; his preaching style was very charming and engaging.»

## Stories in one text of the app

The record of Bhakti Siddhānta Sarasvatī (a collection of memories) tells that Śrīla Prabhupāda called him the «Auli-rāṇī sannyāsī» after he wanted a ripe mango given only to the Queen of Auli at Cuttack; that he chided him for printing his own picture in a book; that he and ${ref("gabhasti")} were sent to stay in the maṭha for fifteen days after saying «Unless we collect, Guru Mahārāja cannot preach»; and that at Purī he asked his guru what his svarūpa was.
`,
  },
  {
    key: "gabhasti", name: "Bhakti Vilāsa Gabhastinemi Mahārāja",
    fields: {
      aka: "Gabhastinemi Mahārāja, Nemi Mahārāja, Bhakti Vilas Gavastinemi Maharaj, Gabhastanemi, Gaura-govinda Vidyābhūṣaṇa (brahmacārī name)",
      appearance: "", disappearance: "After 1937",
      place: "Preaching in Bengal (Khulna, Badge Budge, Kiśoragañja), Poona, Allahabad (Śrī Rūpa Gauḍīya Maṭha), Bombay; after 1937 his own bhajana-āśrama",
      guru: "Śrīla Bhakti Siddhānta Sarasvatī Ṭhākura Prabhupāda", disciples: "", works: "",
      notes: "Went with Vinoda-bihārī Brahmacārī to Gaura Kiśora dāsa Bābājī, who opened his door to them. After Śrīla Prabhupāda's departure he left the Gauḍīya Maṭha and lived in his own bhajana-āśrama." + NOTE,
    },
    from: [], to: [],
    text: () => `## In short

**Śrīla Bhakti Vilāsa Gabhastinemi Mahārāja** — **Śrī Gaura-govinda Vidyābhūṣaṇa** before sannyāsa — was a sannyāsī disciple of ${BSS}. *Gabhastinemi* is one of the hundred and eight Vedic names of tridaṇḍi-sannyāsīs (*Gauḍīya Kaṇṭhahāra*).

## In the texts of the app

- On Śrīla Prabhupāda's instruction he went with Vinoda-bihārī Brahmacārī (later ${KESAVA}), Sarojinī-devī and Priyatamā-devī to ${GKB}, who had locked himself in. Gaura-govinda Prabhu said humbly: «Śrīla Sarasvatī Ṭhākura mercifully accepted us as his disciples; we have come on his instruction»; Bābājī Mahārāja opened at once: «You are the object of Sarasvatī Ṭhākura's grace. Come in» (*Ācārya Kesarī*).
- As a sannyāsī he preached at Baradal (Khulna), Badge Budge, at the Agnihotra Mandir of **Poona** («The Duty of Mankind»), and came from **Bombay** to the Śrī Rūpa Gauḍīya Maṭha of **Allahabad**, explaining the Bhāgavatam there every day; he also thanked the patrons for the Navadvīpa-dhāma Pracāriṇī Sabhā (*The Harmonist*).
- With Siddha-svarūpa Brahmacārī (later ${SIDDHANTI}) he preached at Kiśoragañja (Mymensingh), where Siddha-svarūpa's attack on Vivekānanda caused the uproar that delighted Śrīla Prabhupāda (*Rays of the Harmonist*, Kārttika 2006).
- When the community of the householder Sanātana Prabhu shamed him at his daughter's wedding, he said angrily: «If Sanātana Prabhu's daughter is not married by the day after tomorrow, I will take birth again and marry her!» The next day a young man asked for her hand (*Ācārya Kesarī*).
- **After 1937** — in the troubles of the Gauḍīya Maṭha he left it and set up a **bhajana-āśrama**, where Sanātana Prabhu used to visit him and preach with him; after his departure Sanātana Prabhu took shelter of Keśava Mahārāja's teachings (*Ācārya Kesarī*).
- In 1996 ${NARAYANA} still asked a godbrother's disciple: «Have you seen Nemi Mahārāja?» (*Anthology*, West Coast 1996).
- The record of Bhakti Siddhānta Sarasvatī tells that he and ${ref("viveka")} were once made to stay in the maṭha for fifteen days for saying «Unless we help Guru Mahārāja he cannot preach».

The texts of the app do not give his dates.
`,
  },
  {
    key: "narahari", name: "Narahari Sevā-vigraha Brahmacārī",
    fields: {
      aka: "Narahari Sevā-vigraha Prabhu, Ṭhākura Narahari, Narahari Dā, Narahari Brahmacārī, «the mother of the Gauḍīya Maṭha»",
      appearance: "Vasu family, Deyāḍā village, Yaśohara district (East Bengal)", disappearance: "30 January 1948, brāhma-muhūrta, Navadvīpa (Mādhava Kṛṣṇa Pañcamī)",
      place: "Śrī Caitanya Maṭha, Māyāpura (manager); Śrī Devānanda Gauḍīya Maṭha, Navadvīpa (its gate: «Śrī Narahari Toraṇa»)",
      guru: "Śrīla Bhakti Siddhānta Sarasvatī Ṭhākura Prabhupāda (who gave him the title «Sevā-vigraha»)", disciples: "", works: "",
      notes: "Manager of the Śrī Caitanya Maṭha in Śrīla Prabhupāda's time; with Keśava Mahārāja founded the Śrī Devānanda Gauḍīya Maṭha. Keśava Mahārāja wrote his praṇāma (13 verses) and the essay «Viraha-maṅgalya» on him." + NOTE,
    },
    from: [], to: [],
    text: () => `## In short

**Śrīla Narahari Sevā-vigraha Prabhu** — «Narahari Dā» to everyone — was one of the foremost disciples and intimate servants of ${BSS}, the manager of the **Śrī Caitanya Maṭha** of Māyāpura, and the inseparable friend of ${KESAVA}. For his care of the young brahmacārīs he was called **«the mother of the Gauḍīya Maṭha»** (*The Departure of Śrīla Narahari Sevā-vigraha Prabhu*, 2020; *Ācārya Kesarī*).

## In the texts of the app

- Born in the **Vasu** family of **Deyāḍā**, Yaśohara district (East Bengal). His family had the śakti-mantra, then most of them took Kṛṣṇa-mantra. When his elder brother died he left home and took shelter of Śrīla Prabhupāda, who gave him the title **«Sevā-vigraha»**, «service personified», and the whole charge of the Śrī Caitanya Maṭha, so that he could preach far away with a peaceful mind.
- He woke the boys, fed them, scolded them only with a smile; no one ever saw him angry, and no one knew when he slept. At night he chanted in his bhajana-kuṭī in separation, tying his śikhā to a handle on the wall to stay awake.
- With Vinoda-bihārī Brahmacārī he saved, after days and nights of labour, the samādhi of ${GKB} from the Gaṅgā and re-established it at Rādhā-kuṇḍa, Māyāpura (*Ācārya Kesarī*).
- On his last day in this world Śrīla Prabhupāda praised him and told his disciples to be **honest like him** and do hari-bhajana without other ambition (record of Bhakti Siddhānta Sarasvatī).
- **After 1937** — he was one of the forty senior disciples jailed with Keśava Mahārāja on a false charge, served by the boy Sajjana-sevaka (later ${VAMANA}). In 1940 he lived with Vinoda-bihārī, ${PARAMA}, Narottamānanda (later ${MADHU}) and Sajjana-sevaka in a rented house at Tegharipara, Koladvīpa; with Keśava Mahārāja he left the Caitanya Maṭha and founded the **Śrī Devānanda Gauḍīya Maṭha**, whose whole charge Keśava Mahārāja gave him (*True Servant, True Master*; *Kṛti-ratna*).
- When a farmer struck Narottamānanda on the head at the maṭha gate, the young Nārāyaṇa Prabhu (later ${NARAYANA}) broke a bamboo on him; Sevā-vigraha Prabhu locked the boy in a room, faced the crowd alone and pacified them (lecture of 16 January 2020; *Śrīla Gurudeva, The Supreme Treasure*).
- **30 January 1948** — the day Gāndhī was shot, he left the world at Navadvīpa in the brāhma-muhūrta. Keśava Mahārāja, preaching in Medinīpura, got the telegram from Mahānanda Brahmacārī at Chuñcuḍā on 1 February and «became stunned like a stone».
- Keśava Mahārāja wrote on him the essay **«Viraha-maṅgalya»** in the first issue of the *Śrī Gauḍīya Patrikā* («You are the embodiment of Śrīla Prabhupāda's dear-most Śrī Caitanya Maṭha; when we lived with you, we all thought we were living in the Caitanya Maṭha»), a praṇāma of thirteen verses, «Śrīla Ṭhākura Narahari» (*Rays of the Harmonist*, Summer 2001), and put him in his āratī-song to Śrīla Prabhupāda: «sevādarśe narahari cāmara ḍhulāya». He named the great gate of the Devānanda Gauḍīya Maṭha **«Śrī Narahari Toraṇa»**.
- ${SVAMI} wrote to Keśava Mahārāja on 27 March 1949: «The affectionate and sweet behaviour of Śrīpāda Narahari Dā will remain illuminated in my heart forever. The pangs of separation from him are in no way less than the pangs of separation from Śrīla Prabhupāda.»
`,
  },
  {
    key: "sundara", name: "Sundara-gopāla Brahmacārī",
    fields: {
      aka: "Sundara-gopāla Prabhu, Sundar Gopal Brahmachari", appearance: "", disappearance: "",
      place: "Gauḍīya Maṭha (Calcutta)", guru: "Śrīla Bhakti Siddhānta Sarasvatī Ṭhākura Prabhupāda", disciples: "", works: "",
      notes: "One of the godbrothers who urged Bhakti Dayita Mādhava Gosvāmī Mahārāja to take sannyāsa (1944). Not the modern Sundara-gopāla dāsa of Rays of the Harmonist." + NOTE,
    },
    from: [], to: [],
    text: () => `## In short

**Śrī Sundara-gopāla Brahmacārī** was a brahmacārī disciple of ${BSS}. The texts of the app name him only a few times.

## In the texts of the app

- In Śrīla Prabhupāda's time the Navadvīpa-dhāma Pracāriṇī Sabhā thanked «Sundar Gopal Brahmachari», with Kṛṣṇa-keśava and other brahmacārīs, for his services (*The Harmonist*).
- **1944** — with Kuñja-vihārī Vidyābhūṣaṇa, ${ref("aranya")}, Bhakti Sarvasva Giri, ${PARVATA}, Bhakti-prasūna Bodhāyana and ${KKESAVA} he convinced ${MADHAVA} that he had to take sannyāsa to fulfil Śrīla Prabhupāda's order (*Śrī Caitanya & His Associates*; *The Holy Life*).
- He was at Sealdah station in Calcutta with ${VILASA}, Kṛṣṇadāsa Bābājī and Atulānanda Brahmacārī when they mocked Kṛṣṇa-keśava for living with Mādhava Mahārāja (${MAM}).
- *The Holy Life* lists him among the godbrothers of Mādhava Mahārāja at one of his festivals.

The texts of the app do not give his dates or more about his life.

## Not to be confused

- **Sundara-gopāla dāsa**, a disciple of Śrīla Bhaktivedānta Nārāyaṇa Gosvāmī Mahārāja, editor and consultant of *Rays of the Harmonist* and of *Navadvīpa-dhāma*.
`,
  },
  {
    key: "vijnana", name: "Bhakti Vijñāna Āśrama Mahārāja",
    fields: {
      aka: "Āśrama Mahārāja, Bhakti Vijnan Ashram Maharaj, Bhakti Vijñāna Āśrama Gosvāmī Mahārāja", appearance: "", disappearance: "",
      place: "Śrī Gauḍīya Maṭha, Sarabhoga (Kāmarūpa, Assam), in charge; Calcutta; a small maṭha in Māyāpura near Mahāprabhu's birthplace (left to Bhakti Prapanna Dāmodara Mahārāja)",
      guru: "Śrīla Bhakti Siddhānta Sarasvatī Ṭhākura Prabhupāda",
      disciples: "Sannyāsa: Bhakti Vilāsa Tīrtha Gosvāmī Mahārāja; Bhakti Śrīrūpa Siddhāntī Gosvāmī Mahārāja (1941)", works: "",
      notes: "«A good writer» (Bhaktivedānta Nārāyaṇa Mahārāja, 1996). Keśava Mahārāja filed his lawsuit for the land in Navadvīpa in his name." + NOTE,
    },
    from: [[1811, "sannyasa"], [2007, "sannyasa"]], to: [],
    text: () => `## In short

**Śrīla Bhakti Vijñāna Āśrama Mahārāja**, a tridaṇḍi-sannyāsī disciple of ${BSS}, gave sannyāsa to ${VILASA} — later ācārya of the Śrī Caitanya Maṭha — and to ${SIDDHANTI} (*Navadvīpa-dhāma*; ${MAM}).

## In the texts of the app

- In Śrīla Prabhupāda's time he was in charge of the **Śrī Gauḍīya Maṭha of Sarabhoga** (Kāmarūpa, Assam). When ${MADHAVA} came with Śrīdhara Mahārāja to prepare the installation of the deities and found nothing ready, he answered: «Since those to whom Śrīla Prabhupāda had given the responsibility had not done anything, what could I do?» — and afterwards kept asking Mādhava Mahārāja to tell Śrīla Prabhupāda about the householder who had failed (*The Holy Life*; *Śrī Caitanya & His Associates*).
- *The Harmonist* shows him preaching in Assam («knocking at every door»), reading the *Caitanya-bhāgavata* every afternoon at the Calcutta Gauḍīya Maṭha, speaking on Madhvācārya's disappearance day, and leading the devotees of the Caitanya Maṭha to the festival at Modadruma.
- **1941** — Siddha-svarūpa Brahmacārī took sannyāsa from him, on Vijayā-daśamī, as Bhakti Śrīrūpa Siddhāntī (${MAM}; *Rays of the Harmonist*, Kārttika 2006). ${NARAYANA}: «Āśrama Mahārāja was with our Guru Mahārāja also. He is the sannyāsa-guru of Bhakti Vilāsa Tīrtha Mahārāja. He was a good writer» (*Anthology*, West Coast 1996).
- ${KESAVA}, who could not use his own name after the false case against him, filed his lawsuit for a piece of land in Navadvīpa in the names of Vijñāna Āśrama Mahārāja and Khagena Prabhu (${MAM}).
- **1955** — with Bhakti Bhūdeva Śrautī, Bhakti Jīvana Janārdana, Trivikrama and Nārāyaṇa Mahārāja he spoke on the Vraja-maṇḍala parikramā of the Śrī Gauḍīya Vedānta Samiti, and sat in the assembly of godbrothers at the Keśavajī Gauḍīya Maṭha of Mathurā (*Ācārya Kesarī*).
- He preached in Calcutta with ${DAMODARA} and left him his small maṭha in **Māyāpura**, near Mahāprabhu's birthplace.
- ${YAYAVARA} mourns him in his song of separation: «kāñhā … āśrama» — «Where has Śrī Bhakti Vijñāna Āśrama Mahārāja gone?» (*Rays of the Harmonist*, Tirobhāva edition).

The texts of the app do not give his birth name or his dates.

## Not to be confused

- **Bhakti Vijñāna Nityānanda Gosvāmī Mahārāja** (${L(2444, "Nityānanda Dāsa Brahmacārī")}) and **Bhakti Vijñāna Bhāratī Mahārāja** (a disciple of Mādhava Mahārāja).
`,
  },
];
// Two not in R but named in the texts (already records): Saudha Āśrama #2440, Prakāśa Araṇya #2450
ids.saudha = 2440;
ids.aranya = 2450;
R.push({ key: "saudha", name: "Bhakti Saudha Āśrama Mahārāja", skip: true }, { key: "aranya", name: "Bhakti Prakāśa Araṇya Gosvāmī Mahārāja", skip: true });

// Names in other records' texts → links (first plain occurrence, once per document)
const LINKS = [
  { doc: 7023, key: "kusuma", find: "Bhakti Kusuma Śramaṇa Mahārāja" },
  { doc: 3289, key: "kusuma", find: "Bhakti Kusuma Śramaṇa Mahārāja" },
  { doc: 7027, key: "vikasa", find: "Bhakti Vikāsa Hṛṣīkeśa Mahārāja" },
  { doc: 3287, key: "bhudeva", find: "Bhakti Bhūdeva Śrautī Mahārāja" },
  { doc: 3293, key: "bhudeva", find: "Bhakti Bhūdeva Śrautī Mahārāja" },
  { doc: 3297, key: "bhudeva", find: "Bhakti Bhūdeva Śrautī Mahārāja" },
  { doc: 3296, key: "viveka", find: "Bhakti Viveka Bhāratī Mahārāja" },
  { doc: 3287, key: "gabhasti", find: "Bhakti Gabhastinemi Mahārāja" },
  { doc: 7034, key: "sundara", find: "Sundara-gopāla" },
  { doc: 3294, key: "vijnana", find: "Bhakti Vijñāna Āśrama Mahārāja" },
];
if (dry) { for (const r of R.filter((r) => !r.skip)) console.log("\n=====", r.name, "\n", r.text()); process.exit(0); }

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
const addLink = async (who, guru, kind) => {
  const rows = await inv("list_persons");
  const r = rows.find((x) => x.id === who);
  const now = (r.links || []).filter((l) => l.kind !== "family").map((l) => [l.guru, l.kind]);
  if (now.some(([g, k]) => g === guru && k === kind)) { console.log(`  #${who} → #${guru} ${kind}: ya está`); return; }
  const s = await inv("set_links", { id: who, links: [...now, [guru, kind]] });
  console.log(err(s) ? `✗ línea #${who}: ${err(s)}` : `  línea #${who} ${r.name} → #${guru} (${kind})`);
};
const NEW = R.filter((r) => !r.skip);
for (const rec of NEW) {
  const rows = await inv("list_persons");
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
}
for (const rec of NEW) {
  const id = ids[rec.key];
  const docs = await inv("list_docs", {});
  if (!docs.some((d) => d.dir === "Texto principal" && d.title === rec.name)) {
    const doc = await inv("create_doc", { personId: id, title: rec.name, collection: "Texto principal" });
    const s = await inv("save_section", { docId: doc, ordinal: 0, text: rec.text() });
    console.log(err(s) ? `✗ texto: ${err(s)}` : `  Texto principal #${doc}`);
  } else console.log("  el Texto principal ya está");
}
// first occurrence of `find` that is not inside a [[link]]
const plainAt = (t, find) => {
  let from = 0;
  for (;;) {
    const i = t.indexOf(find, from);
    if (i < 0) return -1;
    const open = t.lastIndexOf("[[", i);
    const close = t.lastIndexOf("]]", i);
    if (open < 0 || close > open) return i;
    from = i + find.length;
  }
};
const { DatabaseSync } = await import("node:sqlite");
const rdb = new DatabaseSync(process.env.APPDATA + "/com.whispers.biodata/biodata.db", { readOnly: true });
for (const doc of [...new Set(LINKS.map((l) => l.doc))]) {
  const old = rdb.prepare("select text from sections where doc_id=? and ordinal=0").get(doc)?.text;
  if (typeof old !== "string") { console.log(`  (${doc}: no se pudo leer)`); continue; }
  let t = old;
  for (const l of LINKS.filter((x) => x.doc === doc)) {
    const id = ids[l.key];
    if (t.includes(`#ficha-${id}|`)) { console.log(`  ${doc}: enlace a #${id} ya está`); continue; }
    const at = plainAt(t, l.find);
    if (at < 0) { console.log(`  ${doc}: no se encontró «${l.find}»`); continue; }
    const name = R.find((r) => r.key === l.key).name;
    t = t.slice(0, at) + L(id, name, l.find) + t.slice(at + l.find.length);
    console.log(`  ${doc}: enlace a #${id} ${name}`);
  }
  if (t !== old) { const s = await inv("set_section_text", { docId: doc, ordinal: 0, text: t }); if (err(s)) console.log(`✗ ${doc}: ${err(s)}`); }
}
rdb.close();
ws.close();
