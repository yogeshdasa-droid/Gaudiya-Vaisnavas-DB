// The places on the round of Kāmyavana that had no page (31-12-2026). Texts: what the Śrī Vraja-maṇḍala Parikramā says of each (page of the
// 2nd edition in `p`; the 1st edition has the same chapter with all its marks), shortened; where it only names one, or does not say where it
// is, the guide «Kamyavan» of ISKCON Desire Tree, and it is said. The book has no map of Kāmyavana. Points: Wikidata, OpenStreetMap and the
// satellite; and three of them (Kāmeśvara, the cave of Vyomāsura and the temple of Vṛndā-devī), also with the ones that brajrasik.org gives.
// One that none of them has is left without a point.
// `photo`: [page of the PDF, how many-th picture of it, caption, cut (pixels: left, top, right, bottom)]. (Page of the PDF = page of the book + 22.)
const CUT = [16, 16, 16, 16];
const BOOK = "Śrī Vraja-maṇḍala Parikramā", GUIDE = "«Kamyavan» (ebooks.iskcondesiretree.com)";
export const REGION = "Kāmyavana, Vraja";
/** [tīrtha that was there, the approximate point it had, the better one, where it is] */
export const POINTS = [
  ["Phisalanī-śilā and Vyomāsura’s cave (Kāmyavana)", [27.6752, 77.2605], [27.67639, 77.26028], "On the hill Indrasena, just north of the village of Kalāvatā, Kāmyavana, in Rājasthān"],
  ["Bhojana-thālī", [27.671, 77.2612], [27.6761, 77.2658], "By Kṛṣṇa-kuṇḍa, east of the village of Kalāvatā, on the other side of the canal, north of Kāmyavana, in Rājasthān"],
  ["Vṛndā-devī and Govindadeva Temple (Kāmyavana)", [27.6526, 77.2696], [27.64908, 77.27029], "In the middle of the town of Kāmyavana (Kaman), in Rājasthān"],
  ["Kāmeśvara Mahādeva", [27.651, 77.268], [27.64944, 77.27583], "On the east side of the town of Kāmyavana, in Rājasthān"],
  ["Dharma-kuṇḍa", [27.65, 77.28], [27.6471, 77.2769], "East of Kāmyavana, south of Kāmeśvara Mahādeva, in Rājasthān (coordinates approximate)"],
];
export const PLACES = [
  { name: "Manokāmanā-kuṇḍa and Kāma-sarovara (Kāmyavana)", aka: "Manokamana-kunda, Manokamna Kund, Kama-sarovara, Kama Kunda, Gopikā-ramaṇa-sarovara, Gopikaramana-kunda", p: "282", lat: null, lon: null,
    location: "Between Vimala-kuṇḍa and Yaśodā-kuṇḍa, Kāmyavana, in Rājasthān",
    about: "Two ponds side by side. Whoever bathes here has all the desires of the heart (mano-kāmanā) fulfilled.\n\n«In Kāmyavana is Kāma-sarovara, the lake where He delights the gopīs, and there are thousands of other holy places, each with its lake» (Skanda Purāṇa).\n\nIn the books of bhakti, kāma, desire, is also the name of the love of the gopīs, who want nothing but the happiness of Kṛṣṇa. That is the desire to ask for in this forest.",
    photo: [] },
  { name: "Yaśodā-kuṇḍa (Kāmyavana)", aka: "Yasoda-kunda, Yashoda Kund", p: "281", lat: null, lon: null,
    location: "About half a kilometre south-west of Vimala-kuṇḍa, Kāmyavana, in Rājasthān",
    source: `${BOOK}, p. 281. Where it is: ${GUIDE}.`,
    about: "The father of Mother Yaśodā lived here. When Kṛṣṇa was a child He sometimes came to stay with His mother in this lovely place; and sometimes Nanda Bābā camped here with his family, his people and his cows.\n\nHere too Kṛṣṇa grazed the cows with the sakhās. «See this Yaśodā-kuṇḍa, supremely pure, where Kṛṣṇa was overwhelmed with joy as He herded the cows» (Bhakti-ratnākara).",
    photo: [], people: [["Yaśodā", "other"], ["Sumukha (Kṛṣṇa's maternal grandfather)", "lived"], ["Nanda Mahārāja", "other"]] },
  { name: "Setubandha-sarovara (Kāmyavana)", aka: "Setubandha-sarovara, Setubandha Ramesvara, Setubandh Rameshwar, Rāmeśvara, Laṅkā-kuṇḍa, Lanka-kunda, Lanka Kund", p: "282–284, 294", lat: null, lon: null,
    location: "South of the town, by the road of the Laṅkā Gate, Kāmyavana, in Rājasthān",
    about: "The lake where Kṛṣṇa built a bridge (setu), as Śrī Rāma did.\n\nHe was sitting on the northern bank with Śrī Rādhikā and the gopīs when the monkeys came down from the trees to see Him. Some of them jumped over the lake from the other side. «We have heard that Hanumān crossed the ocean in one leap», said Lalitā, «and today we see it with our own eyes.» «And do you know that I was Rāma?», said Kṛṣṇa proudly. «You are a liar», she answered; «such bravery is impossible for You.» He told them how He broke the bow of Śiva, married Sītā and destroyed Laṅkā. «We do not believe mere words. If You were Rāma, make these monkeys build a bridge over this small lake.»\n\nKṛṣṇa played His flute and all the monkeys came, thousands of them, with stones from far away; and with His own hands He built the bridge before the eyes of the gopīs. At its beginning, on the north, He installed Rāmeśvara Mahādeva.\n\nThe remains of the bridge can still be seen in the water, and Rāmeśvara is there. The mound to the south, across the lake, is Laṅkā: so it is also called Laṅkā-kuṇḍa.",
    photo: [], people: [["Lalitā-devī", "other"], ["Śrī Rādhā", "other"]] },
  { name: "Gayā-kuṇḍa (Kāmyavana)", aka: "Gaya-kunda, Gaya Kund, Agasta-kuṇḍa, Agasta-ghāṭa, Agasta-ghata", lat: 27.64767, lon: 77.26039,
    location: "On the western side of the town of Kāmyavana, in Rājasthān (coordinates approximate)",
    source: `${BOOK}, p. 281; ${GUIDE}. Map: OpenStreetMap.`,
    about: "The holy place of Gayā lives here, in Vraja, and worships Kṛṣṇa. Its southern bank is called Agasta-ghāṭa.\n\nThose who bathe here in the dark fortnight of the month of Āśvina, and make the offerings to their forefathers (tarpaṇa and piṇḍa-dāna), are highly praised. It is said that Nanda Mahārāja made them here for his own.",
    photo: [], people: [["Nanda Mahārāja", "other"]] },
  { name: "Luk-lukī-kuṇḍa (Kāmyavana)", aka: "Luk-luki-kunda, Luk Luk Kund, Luk-luka Kandarā, Jala-krīḍā-kuṇḍa, Jal-krida-kunda, Dhyāna-kuṇḍa, Dhyana-kunda", p: "284–285", lat: 27.6423, lon: 77.2419,
    location: "At the foot of Caraṇa-pahāḍī, on the south-east, Kāmyavana, in Rājasthān",
    about: "When He grazed the cows Kṛṣṇa sometimes left the game of the sakhās for a while, to meet the gopīs in this lovely and lonely place. They played in the water (jala-krīḍā), and hide-and-seek (luka-chipī).\n\nOne day the gopīs closed their eyes, and He hid in a cave of the hill near by. They looked for Him everywhere and could not find Him. «Where has He gone and left us?», they thought, and they sat down to meditate on Him: that place is Dhyāna-kuṇḍa, and the cave, Luk-luka Kandarā.\n\nThen, from the top of the hill, they heard His flute.",
    photo: [[306, 2, "Luk-lukī-kuṇḍa"]] },
  { name: "Vihvala-kuṇḍa and the ponds of the five sakhās (Kāmyavana)", aka: "Vihvala-kunda, Vihval Kund, Raṅgīlā-kuṇḍa, Chabīlā-kuṇḍa, Jakīlā-kuṇḍa, Matīlā-kuṇḍa, Datīlā-kuṇḍa, Rangila-kunda, Chabila-kunda", p: "286", lat: null, lon: null,
    location: "Near Caraṇa-pahāḍī, by the village of Agrāvalī, Kāmyavana, in Rājasthān",
    about: "When they heard the flute of Kṛṣṇa from the hill, the gopīs were overwhelmed (vihvala) with love here.\n\nNear it are the ponds of five sakhās: Raṅgīlā, Chabīlā, Jakīlā, Matīlā and Datīlā-kuṇḍa.",
    photo: [] },
  { name: "Yaśodharā-kuṇḍa (Kāmyavana)", aka: "Yasodhara-kunda, Yashodhara Kund, Ghoṣarānī-kuṇḍa, Ghosarani-kunda", p: "286", lat: null, lon: null,
    location: "In Kāmyavana, in Rājasthān; the book does not say where",
    about: "Yaśodhara Gopa gave here the hand of his daughter Ghoṣarānī in marriage: so it is also called Ghoṣarānī-kuṇḍa.\n\nIt is the pond of Pāṭalā-devī, the mother of Yaśodā and the grandmother of Kṛṣṇa.",
    photo: [], people: [["Pāṭalā", "other"], ["Yaśodhara", "other"]] },
  { name: "Prabodhānanda Sarasvatī’s bhajana-sthalī (Kāmyavana)", aka: "Prabodhananda Sarasvati’s place of bhajana, Prabodhanand Sarasvati Bhajan Kutir, Surabhī-kuṇḍa, Surabhi-kunda", lat: null, lon: null,
    location: "In a lonely place near Luk-lukī-kuṇḍa, says the book; by Surabhī-kuṇḍa, two kilometres north-west of the town, says the guide. Kāmyavana, in Rājasthān",
    source: `${BOOK}, p. 287–288; ${GUIDE}.`,
    about: "When Śrīman Mahāprabhu left Śrī Raṅgam, Śrī Prabodhānanda Sarasvatī, who had heard hari-kathā from Him and had given up the Śrī-sampradāya to follow Him, came to Vraja, and for some time performed his bhajana in this hidden and marvellous place.\n\nHe was the guru and the uncle of Śrī Gopāla Bhaṭṭa Gosvāmī, and a great poet: the Rādhā-rasa-sudhā-nidhi, the Navadvīpa-śataka and the Vṛndāvana-śataka are his. In the pastimes of Kṛṣṇa he is Tuṅgavidyā (Gaura-gaṇoddeśa-dīpikā).\n\nIn his last days he went to Kāliya-daha, in Vṛndāvana, where his bhajana-kuṭī and his samādhi are.",
    photo: [], people: [["Śrīpad Prabodhānanda Sarasvatī", "lived"]] },
  { name: "Caurāsī-khambā (Kāmyavana)", aka: "Caurasi-khamba, Chaurasi Khamba, Chaurasi Khambha, the eighty-four pillars", lat: 27.65115, lon: 77.26586,
    location: "On a mound on the west side of the town of Kāmyavana, in Rājasthān",
    source: `${BOOK}, p. 264, 266; ${GUIDE}; Wikipedia, «Chaurasi Khamba Mosque». Map: Wikipedia.`,
    about: "The «eighty-four pillars». The Viṣṇu Purāṇa says that Kāmyavana has eighty-four holy ponds, eighty-four temples and eighty-four pillars, and it is said that a famous king, Kāmasena, made them all.\n\nThe Vrajavāsīs say that this was a palace of Nanda Mahārāja, as those of Nandagrāma and Mahāvana, where he sat in council with his brothers, with Kṛṣṇa and Balarāma at his sides.\n\nThe building that is seen today is an old mosque, of about the year 1200, which has the carved pillars of Hindu temples that were there before.",
    photo: [], people: [["Nanda Mahārāja", "other"]] },
  { name: "Prayāga-kuṇḍa, Dvārakā-kuṇḍa and Nārada-kuṇḍa (Kāmyavana)", aka: "Prayaga-kunda, Puṣkara-kuṇḍa, Puskara-kunda, Dvaraka-kunda, Gomatī-kuṇḍa, Gomati-kunda, Māna-kuṇḍa, Balabhadra-kuṇḍa, Narada-kunda", p: "281–282", lat: null, lon: null,
    location: "In Kāmyavana, in Rājasthān; the book does not say where",
    about: "**Prayāga-kuṇḍa.** Prayāga, the king of the holy places, worshipped Kṛṣṇa here. Puṣkara-kuṇḍa is beside it.\n\n**Dvārakā-kuṇḍa.** When Kṛṣṇa came to Vraja from Dvārakā He camped here in tents with His queens. Four ponds are together: Dvārakā, Gomatī, Māna and Balabhadra-kuṇḍa.\n\n**Nārada-kuṇḍa.** Here Nārada worships the Lord. «See this Nārada-kuṇḍa: here Nārada lost all patience, singing the pastimes of Kṛṣṇa» (Bhakti-ratnākara).",
    photo: [], people: [["Nārada Muni", "other"]] },
].map((p) => ({ ...p, photo: (p.photo ?? []).map(([page, n, cap, cut]) => ({ page, n, cap, cut: cut ?? CUT })) }));
