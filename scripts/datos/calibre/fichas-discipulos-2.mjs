// node fichas-discipulos-2.mjs [puerto] [--dry]   (21-12-2026, Whisper: «sigue con las fichas de otros discípulos que falten»)
// Eight more disciples of Śrīla Bhakti Siddhānta Sarasvatī (#124, dīkṣā) without a record, all with a chapter in
// «Mis amados maestros» (#6662) and entries in Navadvīpa-dhāma (#5843), Ācārya Kesarī (#5802), The Holy Life (#6124):
//   Bhakti Sarvasva Giri, Bhakti Prakāśa Araṇya, Bhakti Kamala Madhusūdana (→ Śrīdhara #1802 sannyāsa),
//   Bhakti Saurabha Bhaktisāra (→ Sāraṅga #1377 sannyāsa), Bhaktyāloka Paramahaṁsa (→ Śrīdhara #1802 sannyāsa),
//   Bhakti Svarūpa Parvata, Jagad-bandhu Bhakti Rañjana, Madana-mohana Seṭha (harināma only).
// Names in the Texto principal of Vaikhānasa (doc 7023) and Kṛṣṇa-keśava (doc 7027) become links. Twice = nothing new.
const args = process.argv.slice(2);
const dry = args.includes("--dry");
const port = args.find((a) => /^\d{4,5}$/.test(a)) || "9336";
const GURU = 124;
const L = (id, name, label = name) => `[[${name}#ficha-${id}|${label}]]`;
const BSS = L(124, "Śrīla Bhakti Siddhānta Sarasvatī");
const MADHAVA = L(1794, "Śrīla Bhakti Dayita Mādhava Gosvāmī", "Mādhava Mahārāja");
const KESAVA = L(1798, "Śrīla Bhakti Prajñāna Keśava Gosvāmī Mahārāja", "Keśava Mahārāja");
const SRIDHARA = L(1802, "Śrīla Bhakti Rakṣaka Śrīdhara Deva Gosvāmī", "Śrīdhara Mahārāja");
const SARANGA = L(1377, "Bhakti Sāraṅga Gosvāmī Mahārāja");
const VAIK = L(2439, "Bhakti Gaurava Vaikhānasa Gosvāmī Mahārāja", "Vaikhānasa Mahārāja");
const MAM = "*Mis amados maestros* (articles of *Śrī Caitanya-vāṇī*)";
const NOTE = " Ficha creada el 21-12-2026 con los textos de la app.";
const NAME_PARA = "Bhaktyāloka Paramahaṁsa Mahārāja";
const NAME_PARVATA = "Bhakti Svarūpa Parvata Gosvāmī Mahārāja";
const NAME_SARA = "Bhakti Saurabha Bhaktisāra Gosvāmī Mahārāja";
const ref = (key) => (ids[key] ? L(ids[key], R.find((r) => r.key === key).name) : R.find((r) => r.key === key).name);
const ids = {};

const R = [
  {
    key: "parvata", name: NAME_PARVATA,
    fields: {
      aka: "Parvata Mahārāja, Bhakti Swarup Parvat Maharaj", appearance: "", disappearance: "Before 1957",
      place: "Śrī Vārṣabhānavī-dayita Gauḍīya Maṭha, Udālā (Mayūrabhañja, Orissa), near Kṣīra-corā Gopīnātha",
      guru: "Śrīla Bhakti Siddhānta Sarasvatī Ṭhākura Prabhupāda", disciples: "", works: "",
      notes: "Came from Svarūpa-gañj. After his departure Mahānanda Brahmacārī (Bhaktyāloka Paramahaṁsa Mahārāja) became ācārya of his maṭha." + NOTE,
    },
    from: [], to: [],
    text: () => `## In short

**Śrīla Bhakti Svarūpa Parvata Gosvāmī Mahārāja**, from Svarūpa-gañj, was a disciple of ${BSS}. He preached in Orissa and founded the **Śrī Vārṣabhānavī-dayita Gauḍīya Maṭha** at **Udālā** (Mayūrabhañja district), near the temple of Kṣīra-corā Gopīnātha (${MAM}; *Navadvīpa-dhāma*).

## In the texts of the app

- Navadvīpa-dhāma counts him among the disciples of Śrīla Prabhupāda who «opened their own gauḍīya-maṭhas» after his departure; a disciple of his founded the Śrī Gauḍīya Āśrama in Māyāpura.
- With other godbrothers he asked ${MADHAVA} to take sannyāsa and begin his own mission (*Śrī Caitanya & His Associates*).
- After his departure many wanted his maṭha to go to Mādhava Mahārāja; instead, on the proposal of ${VAIK}, and with Yāyāvara Mahārāja, Mādhava Mahārāja and his own disciples agreeing, it was given to Mahānanda Brahmacārī, who took sannyāsa the next year, **1958**, as ${ref("para")}.

The texts of the app do not give his birth name or his dates.
`,
  },
  {
    key: "para", name: NAME_PARA,
    fields: {
      aka: "Paramahaṁsa Mahārāja, Bhakti Āloka Paramahaṁsa Mahārāja, Mahānanda Brahmacārī, Mahendra (birth name), «Kenārāma»",
      appearance: "1893, Vaiśākha śukla-pratipadā, a Sunday, under Aśvinī", disappearance: "",
      place: "Bhāgavata Press, Kṛṣṇanagara; Śrī Caitanya Maṭha, Māyāpura; Śrī Vārṣabhānavī-dayita Gauḍīya Maṭha, Udālā (Orissa); Śrī Paramahaṁsa Gauḍīya Maṭha (Calcutta / Māyāpura, founded by his disciples)",
      guru: "Śrīla Bhakti Siddhānta Sarasvatī Ṭhākura Prabhupāda (dīkṣā; title «Bhaktyāloka»); tridaṇḍa-sannyāsa from Śrīla Bhakti Rakṣaka Śrīdhara Deva Gosvāmī (1958)",
      disciples: "", works: "",
      notes: "Manager of the Bhāgavata Press at Kṛṣṇanagara and for a time of the Śrī Caitanya Maṭha estate in Māyāpura. After 1937 with Keśava Mahārāja and Madhusūdana Mahārāja in the Śrī Gauḍīya Vedānta Samiti. Ācārya of the Udālā maṭha after Bhakti Svarūpa Parvata Mahārāja." + NOTE,
    },
    from: [], to: [[1802, "sannyasa"]],
    text: () => `## In short

**Śrīla Bhaktyāloka Paramahaṁsa Mahārāja** (born 1893), first **Mahendra**, then **Mahānanda Brahmacārī**, was a disciple of ${BSS}, who gave him the title «Bhaktyāloka» — «illumined by the effulgence of devotion». In **1958** he took sannyāsa from ${SRIDHARA} and became ācārya of the Śrī Vārṣabhānavī-dayita Gauḍīya Maṭha at Udālā (${MAM}).

## Life

- **Birth** — 1893, on Vaiśākha śukla-pratipadā, a Sunday, under the star Aśvinī: «the first constellation, in the first month of the year, on the first day of the week and the first lunar day».
- **Bhāgavata Press** — in Śrīla Prabhupāda's time he managed the press at **Kṛṣṇanagara** that printed Śrīla Prabhupāda's Śrīmad-Bhāgavatam, the *Nadiyā-prakāśa* and other works; the king of Nadīyā, pleased with a flawless job, sent all his printing there. He also bought land and goods for the maṭha, so he was called «Kenārāma», «the one who buys everything». Later he looked after the **Śrī Caitanya Maṭha** estate in Māyāpura.
- Taking a passing remark of Śrīla Prabhupāda («How will they maintain themselves?») as an order, he went to court at Rāṇāghāṭa and won the inheritance of two widows of Campaka-haṭṭa. By Śrīla Prabhupāda's order he looked after for many years the family of Niśikānta Sanyāla, who gave all his salary to the maṭha, without ever visiting them himself.
- **After 1937** — with ${KESAVA} and ${ref("madhu")} he preached under the Śrī Gauḍīya Vedānta Samiti, founded by the three of them (Keśava Mahārāja accepted disciples). When differences arose, ${MADHAVA} settled them, and Paramahaṁsa Mahārāja received funds to buy land in Māyāpura, near Kṣetra-pāla Śiva. He later gave half of it to ${ref("sara")}.
- **Udālā** — after the departure of ${ref("parvata")}, on the proposal of ${VAIK}, he was installed as ācārya of the Vārṣabhānavī-dayita Gauḍīya Maṭha; the next year, 1958, he accepted sannyāsa from Śrīdhara Mahārāja.
- He lent Bhakti Sundara Sāgara Mahārāja, an Oriya devotee, to Mādhava Mahārāja to recover the birthplace of Śrīla Prabhupāda in Purī: «I am not so selfish as to obstruct such an important service.» He embraced everyone, even those who were like his disciples.
- **Departure** — the night before leaving this world he called out again and again the names of Mādhava Mahārāja and of Bhakti Vallabha Tīrtha Mahārāja. The **Śrī Paramahaṁsa Gauḍīya Maṭha** was founded by his disciples and named after him (*Navadvīpa-dhāma*).

The texts of the app do not give the date of his departure.
`,
  },
  {
    key: "madhu", name: "Bhakti Kamala Madhusūdana Gosvāmī Mahārāja",
    fields: {
      aka: "Madhusūdana Mahārāja, Narottamānanda Brahmacārī, Narottamānanda Bhakti-kamala, Nṛpendra Sanyāla (birth name)",
      appearance: "1899, Vājitapura, Magārīpura subdivision, East Bengal (Bangladesh)", disappearance: "1991, Gaura-daśamī",
      place: "Śrī Kṛṣṇa-Caitanya Maṭha, Īśodyāna, Māyāpura (his samādhi); maṭha at Vardhamāna (Bardhamān)",
      guru: "Śrīla Bhakti Siddhānta Sarasvatī Ṭhākura Prabhupāda (harināma and dīkṣā; title «Bhakti Kamala»); tridaṇḍa-sannyāsa from Śrīla Bhakti Rakṣaka Śrīdhara Deva Gosvāmī",
      disciples: "Through his preaching Rādhānātha Vanacārī (Bhaktivedānta Trivikrama Mahārāja) and Gaura-nārāyaṇa (Bhaktivedānta Nārāyaṇa Mahārāja) came to Keśava Mahārāja",
      works: "Editor of the Gauḍīya Patrikā (Śrī Gauḍīya Vedānta Samiti); articles, e.g. «Contemplating Śrīla Prabhupāda in separation» (Rays of the Harmonist)",
      notes: "Father Pārvatīnātha Sanyāla, mother Svarṇamayī-devī. Reporter (co-editor) of the Amṛta Bāzār Patrikā before joining. Preached in Bombay under Śrīdhara Mahārāja; in 1945 in Bihār (Sāhibagañja) with Bhakti Kuśala Nārasiṁha Mahārāja and Rādhānātha." + NOTE,
    },
    from: [], to: [[1802, "sannyasa"]],
    text: () => `## In short

**Śrīla Bhakti Kamala Madhusūdana Gosvāmī Mahārāja** (1899 – 1991), born **Nṛpendra Sanyāla**, initiated **Narottamānanda Brahmacārī**, was a disciple of ${BSS} and a famous speaker on Śrīmad-Bhāgavatam. It was through his preaching that ${L(1552, "Śrīla Bhaktivedānta Trivikrama Gosvāmī Mahārāja", "Bhaktivedānta Trivikrama Mahārāja")} and ${L(1809, "Śrīla Bhaktivedānta Nārāyaṇa Gosvāmī Mahārāja")} came to ${KESAVA} — «engraved in golden letters in the chronicles of the Sārasvata Gauḍīya Vaiṣṇavas» (${MAM}).

## Life

- **Birth** — 1899, in the village of **Vājitapura** (Magārīpura subdivision, East Bengal), son of Śrī Pārvatīnātha Sanyāla and Svarṇamayī-devī; studied in Vājitapura and Calcutta (*Navadvīpa-dhāma*).
- **Journalist** — a reporter of the *Amṛta Bāzār Patrikā*, he went to cover the **Sat-śikṣā Pradarśinī** at the Bāgbāzār Gauḍīya Maṭha, asked so many questions that the devotees took him to Śrīla Prabhupāda, and decided: «I will take shelter at the lotus feet of this great personality.» He received harināma and dīkṣā as **Narottamānanda Brahmacārī**.
- **Bombay** — expert in English, he was sent to Bombay with ${SRIDHARA}; when M. P. Engineer, president of the Theosophical Society, asked for a branch there, Śrīla Prabhupāda put him in charge, and sent him a set of the twelve cantos of the Bhāgavatam with his name. For his preaching he received the certificate «Śrī Gaura Āśīrvāda» and the title **«Bhakti Kamala»**, «the lotus of devotion».
- **Śrī Gauḍīya Vedānta Samiti** — after 1937 he joined ${KESAVA} and ${ref("para")}; he edited the *Gauḍīya Patrikā*. In **1945** he preached in Bihār (Dumkā, Sāhibagañja, Rājmahal, Bhāgalpur) with Bhakti Kuśala Nārasiṁha Mahārāja, Rādhānātha dāsa and Prema-prayojana Brahmacārī (*Ācārya Kesarī*). His Bhāgavatam talks drew Rādhānātha and the young Gaura-nārāyaṇa to Keśava Mahārāja.
- **Sannyāsa** from Śrīdhara Mahārāja, who kept the title: **Bhakti Kamala Madhusūdana Mahārāja**.
- **His own maṭhas** — when the Samiti divided, ${MADHAVA} arranged that he keep the maṭha at **Vardhamāna** and helped him get land in Māyāpura (through Śrīmatī Pannā Mā): the **Śrī Kṛṣṇa-Caitanya Maṭha** at Īśodyāna. Bhakti Pramoda Purī Mahārāja installed its Deities.
- Śrīdhara Mahārāja, Yāyāvara Mahārāja, Kṛṣṇadāsa Bābājī Mahārāja and Mādhava Mahārāja delighted in his Bhāgavatam classes.
- **Departure** — on **Gaura-daśamī, 1991**; his samādhi is at the Śrī Kṛṣṇa-Caitanya Maṭha, Māyāpura (*Navadvīpa-dhāma*).
`,
  },
  {
    key: "sara", name: NAME_SARA,
    fields: {
      aka: "Bhaktisāra Mahārāja, Bhakti Saurabha Sāra Mahārāja, Nanda-dulāla (birth name), Nani-gopāla Brahmacārī",
      appearance: "Khulna district, East Bengal (Bangladesh)", disappearance: "",
      place: "Imlitalā, Vṛndāvana (president for a long time); maṭha at Siuḍi (West Bengal); Śrī Gaurāṅga Gauḍīya Maṭha, Māyāpura",
      guru: "Śrīla Bhakti Siddhānta Sarasvatī Ṭhākura Prabhupāda (harināma and dīkṣā at Māyāpura, with his parents, 1930); tridaṇḍa-sannyāsa from Bhakti Sāraṅga Gosvāmī Mahārāja",
      disciples: "", works: "Editor of the monthly Śrī Sārasvata Gauḍīya (Śrī Gauḍīya Saṅgha); many articles",
      notes: "Ācārya of the Śrī Gauḍīya Saṅgha for a short time after Sāraṅga Mahārāja's departure; resigned." + NOTE,
    },
    from: [], to: [[1377, "sannyasa"]],
    text: () => `## In short

**Śrīla Bhakti Saurabha Bhaktisāra Gosvāmī Mahārāja**, born **Nanda-dulāla** in the Khulna district (East Bengal), initiated **Nani-gopāla Brahmacārī** in 1930, was a disciple of ${BSS}. He took sannyāsa from ${SARANGA}, edited the *Śrī Sārasvata Gauḍīya*, and for many years was president of the maṭha at **Imlitalā**, Vṛndāvana (${MAM}; *Navadvīpa-dhāma*).

## Life

- **Cuttack** — while studying engineering at Ravenshaw College he met **Vraja-bihārī dāsa Bābājī**, who ran the local maṭha and, though unlettered, gave daily classes on the Caitanya-caritāmṛta that moved professors to join.
- **1930** — his parents themselves took him to Māyāpura, and Śrīla Prabhupāda initiated all three. His father told him: «Forget me and never come home.» The same year he taught at the Ṭhākura Bhaktivinoda Institute in Māyāpura and joined the staff of the daily *Nadiyā-prakāśa*; later he preached in many cities.
- **Śrī Gauḍīya Saṅgha** — after 1937 he stayed with ${SARANGA}, who gave him sannyāsa; he edited the monthly *Śrī Sārasvata Gauḍīya*. After Sāraṅga Mahārāja's departure he was made ācārya of the Saṅgha but soon resigned, handing in his letter in person, and founded a maṭha at **Siuḍi** (West Bengal).
- **Imlitalā** — its beautiful preservation is largely his work; whenever ${MADHAVA} came to Vṛndāvana he took him and his party there for prasāda.
- **Māyāpura** — ${ref("para")} gave him half of his land; when refugees camped on it he would not fight («I will just stay with a godbrother»), until ${L(2443, "Kṛṣṇa-keśava Brahmacārī")} asked Bhakti Vijñāna Bhāratī Mahārāja to help. *Navadvīpa-dhāma* names his **Śrī Gaurāṅga Gauḍīya Maṭha** there.
- **1964** — seated with Bhaktivedānta Svāmī Mahārāja and Bhakti Sāraṅga Gosvāmī Mahārāja at the opening of the Śrī Indraprastha Gauḍīya Maṭha, Delhi (photo in *Navadvīpa-dhāma*).
- His godbrothers asked Śrīla Prabhupāda whose service was highest; the answer: «The more love one has for the Vaiṣṇavas, the more exalted the service.» His five last instructions: «I have spoken much; you have heard much; stay engaged; in this way you will reach something; one day you will obtain what you seek.»

The texts of the app do not give his dates.
`,
  },
  {
    key: "giri", name: "Bhakti Sarvasva Giri Gosvāmī Mahārāja",
    fields: {
      aka: "Sarvasva Giri Mahārāja, Bhakti Sarvasva Giri Maharaj, Indu Bābū (birth name), Gaurendu Brahmacārī",
      appearance: "1899, Ḍhākā, East Bengal (Bangladesh), in an aristocratic family", disappearance: "After January 1967, in Vṛndāvana (Śrī Caitanya Gauḍīya Maṭha)",
      place: "Preached all over India and in Burma (Rangoon); Lucknow (1938), Haridvāra, Naimiṣāraṇya; Śrī Vinoda-vāṇī Gauḍīya Maṭha",
      guru: "Śrīla Bhakti Siddhānta Sarasvatī Ṭhākura Prabhupāda (met him at Ḍhākā, November 1921; dīkṣā and sannyāsa from him)",
      disciples: "Sannyāsī disciples (not named); gave the Śrī Vinoda-vāṇī Gauḍīya Maṭha to Mādhava Mahārāja", works: "",
      notes: "An expert in spoken and written English; received certificates from the Viceroy Lord Willingdon (letter of Śrīla Prabhupāda, Kārtika 1926). Member of the governing body after 1937. Not the same as Bhakti Svarūpa Giri Mahārāja (#2442)." + NOTE,
    },
    from: [], to: [],
    text: () => `## In short

**Śrīla Bhakti Sarvasva Giri Gosvāmī Mahārāja** (born 1899, Ḍhākā), first **Indu Bābū**, then **Gaurendu Brahmacārī**, received sannyāsa from ${BSS} himself. A thundering speaker who needed no microphone and a master of English, he won governors and the Viceroy for his guru's mission, and gave away almost everything he received to his godbrothers (${MAM}).

## Life

- **Birth** — 1899, in an aristocratic family of **Ḍhākā**; detached from childhood.
- **November 1921** — during Kārtika, Śrīla Prabhupāda spoke on the Bhāgavatam in the house of Sanātana dāsa at Ḍhākā (with ${L(122, "Bhakti Pradīpa Tīrtha Mahārāja")}); Indu Bābū came to hear and took shelter.
- **Preacher** — he was the first to bring Śrīla Prabhupāda's message to the Viceroy, **Lord Willingdon**, who gave him certificates and wrote to him by hand; Śrīla Prabhupāda wrote (Kārtika 1926): «My joy knows no bounds when I see our sannyāsīs and brahmacārīs going from place to place…». In **Burma** he drove a horse-carriage into the governor's residence with three letters of the Governor General, and was the driving force of the Gauḍīya Maṭha in **Rangoon**. He showed the Sat-śikṣā Pradarśinī at Māyāpura, Calcutta, Ḍhākā, Paṭnā, Allahabad and Kurukṣetra.
- **Maṭhas** — in **1938** he made the Lucknow centre permanent; he bought the land of the Śrī Sārasvata Gauḍīya Maṭha at **Haridvāra** and served the Śrī Paramahaṁsa Maṭha at **Naimiṣāraṇya**. Through him Rāya Bāhādura Madana-gopāla Sardānā took shelter of Śrīla Prabhupāda.
- **Generosity** — he gave 45 of his 50 rupees for the bail of ${KESAVA} and Kṛṣṇadāsa Bābājī; sent Keśava Mahārāja (then Vinoda-bihārī Brahmacārī) a hundred rupees when he left the Śrī Caitanya Maṭha with nothing; and sent money to ${SARANGA} preaching in the West.
- **After 1937** — a member of the governing body formed at the Bāgbāzār Gauḍīya Maṭha; a friend of ${MADHAVA}, on the committee of his Sanskrit school at Īśodyāna and president of the Caitanya-vāṇī Pracāriṇī Sabhā. He chaired an assembly of Keśava Mahārāja's Navadvīpa parikramā (*Ācārya Kesarī*) and came to Mādhava Mahārāja's Calcutta functions of 1961–64 and to the opening of the temple at 35 Satish Mukherjee Road, **25 January 1967** (*The Holy Life*).
- **Departure** — he gave the **Śrī Vinoda-vāṇī Gauḍīya Maṭha** to Mādhava Mahārāja although he had sannyāsī disciples. He left this world at the Śrī Caitanya Gauḍīya Maṭha of **Vṛndāvana**, served by Bhakta Nitai dāsa, hearing the Bhagavad-gītā and the mahā-mantra, after crying out: «Prabhupāda! Please protect me…» The texts of the app do not give the date.
`,
  },
  {
    key: "aranya", name: "Bhakti Prakāśa Araṇya Gosvāmī Mahārāja",
    fields: {
      aka: "Araṇya Mahārāja, Bhakti Prakash Aranya Maharaj", appearance: "Gaṅgārāmapura village, Yaśohara (Jessore) district, Bengal",
      disappearance: "On a Saphalā Ekādaśī, at Dhalatikhā near Basirhāṭ (West Bengal), while speaking hari-kathā",
      place: "Preacher and collector for the Gauḍīya Maṭha in Bengal", guru: "Śrīla Bhakti Siddhānta Sarasvatī Ṭhākura Prabhupāda",
      disciples: "", works: "",
      notes: "Unlettered, yet a powerful speaker; a married man who renounced his family. Among the godbrothers who asked Bhakti Dayita Mādhava to take sannyāsa." + NOTE,
    },
    from: [], to: [],
    text: () => `## In short

**Śrīla Bhakti Prakāśa Araṇya Gosvāmī Mahārāja**, from **Gaṅgārāmapura** (Yaśohara district), left his wife and children to follow ${BSS}. He could neither read nor write, yet scholars bowed to his hari-kathā: «a living mṛdaṅga» of Śrīla Prabhupāda's saṅkīrtana (${MAM}).

## In the texts of the app

- He asked a question on Gauḍīya philosophy of everyone he met, and gave newcomers his bulletin to correct; «Araṇya Mahārāja is unlettered», Uddhāraṇa Prabhu explained.
- By Śrīla Prabhupāda's order he collected monthly donations: «Those who do not use Kṛṣṇa's wealth in His service are demons… Do not think you please me by giving: be grateful that I take the responsibility of using it in Bhagavān's service.»
- He scolded ${MADHAVA}, then a rich young man living in a rented house, for having a Brāhmaṇa cook: «Have crocodiles eaten your hands?» Mādhava Mahārāja bought new pots and cooked for the Lord himself ever after, grateful all his life. He preached with Bhakti Hṛdaya Vana Mahārāja and Mādhava Mahārāja (Hayagrīva Brahmacārī) at Bārīpada.
- With Kuñja-vihārī Vidyābhūṣaṇa, Sarvasva Giri, Svarūpa Parvata, Bhakti-prasūna Bodhāyana, ${L(2443, "Kṛṣṇa-keśava Brahmacārī")} and Sundara-gopāla he urged Mādhava Mahārāja to take sannyāsa (*Śrī Caitanya & His Associates*).
- **Departure** — even when he could hardly walk or see he kept preaching. He left his body on a **Saphalā Ekādaśī** at **Dhalatikhā**, near Basirhāṭ, seated on the vyāsāsana, explaining *sarva-dharmān parityajya* (Gītā 18.66) and *tava kathāmṛtam* (Bhāgavatam 10.31.9) — the gopīs' verse was his last breath. The elegy appeared in *Śrī Caitanya-vāṇī*, year 6.

The texts of the app do not give his birth name or his dates.
`,
  },
  {
    key: "jb", name: "Jagad-bandhu Bhakti Rañjana",
    fields: {
      aka: "Śreṣṭhārya Śrī Jagad-bandhu Bhakti Rañjana, Jagad-bandhu dāsa, Jagadbandhu Prabhu", appearance: "Vānarīpāḍā village, Bariśāla (Variśāla) district, East Bengal",
      disappearance: "At the end of the month-long festival for the opening of the Bāgbāzār Gauḍīya Maṭha (1930)",
      place: "Bāgbāzār, Calcutta (a merchant)", guru: "Śrīla Bhakti Siddhānta Sarasvatī Ṭhākura Prabhupāda (title «Śreṣṭhārya»)",
      disciples: "", works: "", notes: "Paid for the whole Śrī Gauḍīya Maṭha at Bāgbāzār (land, temple, kīrtana hall, rooms). Brought to it by Vinoda-bihārī Brahmacārī (Keśava Mahārāja), whose family were his landlords." + NOTE,
    },
    from: [], to: [],
    text: () => `## In short

**Śreṣṭhārya Śrī Jagad-bandhu Bhakti Rañjana**, a householder disciple of ${BSS}, paid for the whole **Śrī Gauḍīya Maṭha at Bāgbāzār**, Calcutta: land, temple, kīrtana hall and rooms for Śrīla Prabhupāda and the devotees (${MAM}; *Ācārya Kesarī*).

## In the texts of the app

- From **Vānarīpāḍā** (Bariśāla district, East Bengal), he became rich in business in Calcutta and lived in a palace on the Gaṅgā at Bāgbāzār. ${KESAVA}, then Vinoda-bihārī Brahmacārī, came begging with Mukunda-vinoda Bābājī, and saw «The house of Śrī Jagad-bandhu dāsa of Variśāla» — a tenant of his family. Jagad-bandhu ran barefoot to meet his landlord, and after hearing him said: «Is it right that one gives the plate and another serves the food? I shall carry the entire cost of both the maṭha and the temple.»
- The foundation was laid on **26 September 1928**; in **1930** Śrī Śrī Gaura-Rādhā-Vinodānanda-jīu came in procession from 1 Ultadāṅgā Road, and he also paid for a month-long festival.
- When a judge called him «a generous donor», he, who had never spoken in public, asked Śrīla Prabhupāda's permission: «I am not a thief, but I am not a donor either: everything is Bhagavān's.» Śrīla Prabhupāda gave him the title **«Śreṣṭhārya»**, «the best of the āryas who serve Bhagavān».
- **Departure** — a ghee lamp burned on the temple spire through the festival; when its glass broke at the end, Śrīla Prabhupāda sent brahmacārīs to his house: he had left his body. «He should have left a month ago, but I kept him here until the festival was over.»
`,
  },
  {
    key: "mms", name: "Madana-mohana Seṭha",
    fields: {
      aka: "Śrī Madana-mohana Seṭha, Madan-mohan Seth", appearance: "Peḍo village, Kānpura, Howrah district (West Bengal)", disappearance: "",
      place: "Peḍo, Howrah; business in the 24 Parganas", guru: "Śrīla Bhakti Siddhānta Sarasvatī Ṭhākura Prabhupāda (harināma only, 1936)",
      disciples: "", works: "", notes: "Heard of Śrīla Prabhupāda from Bhakti Vaibhava Sāgara Mahārāja. Never took mantra-dīkṣā from anyone else. His wife was initiated by Bhakti Dayita Mādhava in 1966." + NOTE,
    },
    from: [], to: [],
    text: () => `## In short

**Śrī Madana-mohana Seṭha**, a householder from **Peḍo** (Kānpura, Howrah district), received **harināma** from ${BSS} in **1936**. Śrīla Prabhupāda left the world before giving him mantra-dīkṣā, and he never took it from anyone else: «Harināma brings all perfection by itself» (${MAM}).

## In the texts of the app

- Travelling on business to the 24 Parganas he met ${L(1807, "Bhakti Vaibhava Sagar", "Bhakti Vaibhava Sāgara Mahārāja")}: «My heart trembled with joy when I first heard of Śrīla Prabhupāda's glories — as if someone had started a generator that shook the earth.»
- At his harināma Śrīla Prabhupāda told him to eat only food cooked by initiated devotees. For about **thirty-five years** he ate only what he himself cooked and offered, and accepted food from his wife only after ${MADHAVA} initiated her during the Vraja-maṇḍala parikramā of **1966**.
- He had heard Śrīla Prabhupāda tell another: «In giving you harināma I have given you Śrī Hari Himself. What more is there to give?»
- He would make no worldly effort, not even to arrange the marriages of his many daughters: «Śrīla Prabhupāda forbade me to approach anyone in that way.»
`,
  },
];
// Names in other records' texts → links (first occurrence, once per document)
const LINKS = [
  { doc: 7023, key: "para", find: "Mahānanda Brahmacārī" },
  { doc: 7027, key: "sara", find: "Bhakti Saurabha Bhaktisāra Mahārāja" },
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
}
for (const rec of R) {
  const id = ids[rec.key];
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
