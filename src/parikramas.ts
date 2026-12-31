// «Parikramā» (29-12-2026, Whisper: «go well under the section Dhama»): the round of a holy place, stop by stop. What there is
// here is the order of the stops and the path; where each one is, what it is and its pictures are those of its tīrtha, in the
// library. Nothing is made up: the order is that of the book, the path that of the map, and a stop whose place is not
// known has no point.
import type { Place } from "./api";
import { bare, matching, type InText, type Item, type Match } from "./catalog";
import { VRAJA_PATHS } from "./parikramaPaths";
import { placeCalled, placeFind, placeKeys, textKeys } from "./places";

export type Point = [lat: number, lon: number];

export interface StopRule {
  /** its tīrtha, by its name */
  place: string;
  /** how it is looked for in the library, as «Advanced search» reads it (its spellings) */
  find: string;
  /** more words that are the place in the name of a thing, but something else inside a text («yāvat», in Sanskrit, is «as long as») */
  names?: string;
  /** it is not on the path: one goes there from it */
  off?: true;
  /** in a round of several days, the one it is visited on (1 for the first) */
  day?: number;
}
export interface DayRule {
  name: string;
  says?: string;
  /** of a programme with its dates: that day, and if one went by bus */
  date?: string;
  bus?: true;
  /** a short round that is done that day: its stops are there */
  round?: ParikramaKey;
}
export type ParikramaKey = "vrndavana" | "govardhana" | "radha-kunda" | "mathura" | "nandagrama" | "varsana" | "kamyavana" | "bhandiravana" | "vraja" | "navadvipa";
export interface ParikramaRule {
  key: ParikramaKey;
  /** walked in a day, or in several */
  group: "short" | "long";
  /** the tīrtha whose picture is on its card */
  cover: string;
  /** the tīrtha that all of it goes round, when it is not where it begins */
  of?: string;
  /** what the book says it measures, if it does */
  miles?: number;
  /** where the order is told, and the path taken from */
  source: string;
  /** the book does not tell the order: it is that of the roads from one stop to the next */
  byRoad?: true;
  credit: string;
  /** the names of the things that are about it, and how the rest is looked for */
  says: RegExp;
  words: string;
  /** what each day is about, if it is of several */
  days?: DayRule[];
  /** the days set out from somewhere else later on */
  moves?: true;
  /** the first one is where it begins and ends: it has no number */
  stops: StopRule[];
  /** (of several days: that of each) */
  path: string | string[];
}

const at = (place: string, find: string, off?: true): StopRule => ({ place, find, ...(off ? { off } : {}) });
/** (a name that is also of a place somewhere else: only where Govardhana is said too) */
const HERE = ' govardhana OR giriraja OR "manasi ganga"';

export const GOVARDHANA: ParikramaRule = {
  key: "govardhana",
  group: "short",
  of: "Govardhana",
  cover: "Govardhana",
  miles: 14,
  source: "Śrī Vraja-maṇḍala Parikramā, p. 193–244",
  credit: "© OpenStreetMap contributors",
  says: /go[vb][ae]?r+dh?[ae]?n|giri ?raj/,
  words: "govardhana OR goverdhan OR giriraja",
  stops: [
    at("Rādhā-kuṇḍa", '"radha kunda" OR radhakund OR "syama kunda"'),
    at("Mukharāī", "mukharai", true),
    at("Kusuma-sarovara", '"kusuma sarovara" OR "kusum sarovar" OR "kusum sarovara"'),
    at("Nārada-kuṇḍa", '"narada kunda" OR "narad kund"', true),
    at("Ratna-siṁhāsana", '"ratna simhasana" OR "ratna vedi" OR sankhacuda' + HERE),
    at("Śyāma-kuṭī", '"syama kuti" OR "syama talaiya" OR "shyam kuti"'),
    at("Gvāla-pokharā", '"gvala pokhara" OR "gwal pokhara" OR "bala pokhara"'),
    at("Killola-kuṇḍa", '"killola kunda" OR "kilola kunda" OR "kilol kund"', true),
    at("Pālei", 'palei "kumbhana dasa"', true),
    at("Mānasī-gaṅgā", '"manasi ganga" OR "manasa ganga"'),
    at("Harideva", '"harideva"' + HERE),
    at("Brahma-kuṇḍa (Govardhana)", '"brahma kunda"' + HERE),
    at("Manasā-devī", '"manasa devi"' + HERE),
    at("Go-ghāṭa (Govardhana)", '"go ghata" OR "gau ghat"' + HERE),
    at("Cakleśvara", 'cakalesvara OR caklesvara OR cakresvara OR "cakra tirtha"' + HERE),
    at("Sanātana Gosvāmī’s bhajana-kuṭī (Govardhana)", '"sanatana gosvami" cakalesvara OR caklesvara OR cakresvara OR "cakra tirtha" OR "manasi ganga"'),
    at("Mukhāravinda (Mānasī-gaṅgā)", "mukharavinda" + HERE),
    at("Indradhvaja-vedī", '"indradhvaja" OR "indra dhvaja"'),
    at("Ṛṇa-mocana and Pāpa-mocana-kuṇḍa", '"rna mocana" OR "papa mocana"'),
    at("Dāna-ghāṭī", '"dana ghati" OR "dan ghati" OR danghati'),
    at("Dāna-nivartana-kuṇḍa", '"dana nivartana" OR "dan nivartan"'),
    at("Candra-sarovara (Paraśaulī)", '"candra sarovara" OR parasauli OR "chandra sarovar"', true),
    at("Paiṭhā-grāma", '"paitha" OR "paitha grama"', true),
    at("Bachagāon (Vatsavana)", '"bacha gaon" OR bachagaon OR "bachavana"', true),
    at("Ānyora", "anyora OR anyor"),
    at("The appearance place of Śrī Nāthajī", '"madhavendra puri" gopala OR nathaji "govinda kunda"'),
    at("Gaurī-tīrtha", '"gauri tirtha" OR "gauri kunda"'),
    at("Govinda-kuṇḍa", '"govinda kunda" OR "govind kund"'),
    at("Puñchari", "punchari OR pucchari OR puchari"),
    at("Apsarā-kuṇḍa and Navala-kuṇḍa", '"apsara kunda" OR "navala kunda" OR "naval kund"'),
    at("Rāghava Paṇḍita’s cave", '"raghava pandita" OR "raghava gosvami"' + HERE),
    at("Śyāma-ḍhāka", '"syama dhaka" OR "shyam dhak"', true),
    at("Surabhi-kuṇḍa", '"surabhi kunda" OR "surabhi kund"'),
    at("Airāvata-kuṇḍa", '"airavata kunda" OR "airavat kund"'),
    at("Rudra-kuṇḍa", '"rudra kunda" OR "rudana kunda" OR "haraji kunda"'),
    at("Mukhāravinda (Jatipura)", "jatipura OR gopalapura"),
    at("Annakūṭa-sthalī", '"annakuta sthali" OR annakuta jatipura OR anyora'),
    at("Bilachū-kuṇḍa", '"bilachu kunda" OR "vilasa vadana" OR "bilchhu kund"', true),
    at("Sakhī-sthalī", '"sakhi sthali" OR sakhisthali OR "sakhi thara" OR sakhithara', true),
    at("Sauṅkarāī", "saunkarai OR sakrava OR sakarwa", true),
    at("Uddhava-kuṇḍa", '"uddhava kunda" OR "uddhav kund"'),
  ],
  // (relation 4745103 of OpenStreetMap, «Govardhan Parikrama», with the bends of less than five metres left out)
  path:
    "27.52455,77.49202 27.52448,77.49174 27.52451,77.49121 27.52404,77.49115 27.52351,77.49094 27.52322,77.49078 " +
    "27.52261,77.49023 27.52184,77.48932 27.52069,77.48837 27.52015,77.48770 27.51782,77.48556 27.51186,77.47921 " +
    "27.51151,77.47896 27.50966,77.47800 27.50814,77.47675 27.50779,77.47625 27.50705,77.47464 27.50648,77.47366 " +
    "27.50572,77.47259 27.50509,77.47193 27.50248,77.46961 27.50128,77.46886 27.50049,77.46816 27.49974,77.46728 " +
    "27.49849,77.46617 27.49714,77.46568 27.49590,77.46540 27.49423,77.46588 27.49416,77.46521 27.49420,77.46545 " +
    "27.49405,77.46507 27.49493,77.46308 27.49222,77.46088 27.49067,77.45976 27.48801,77.45822 27.48794,77.45794 " +
    "27.48653,77.45683 27.47733,77.44865 27.47709,77.44859 27.47675,77.44868 27.47517,77.44699 27.47432,77.44622 " +
    "27.47380,77.44599 27.47203,77.44592 27.47043,77.44549 27.47026,77.44524 27.46981,77.44407 27.46908,77.44348 " +
    "27.46989,77.44240 27.46983,77.44226 27.46888,77.44147 27.46912,77.44091 27.46924,77.44037 27.46828,77.43956 " +
    "27.46763,77.43925 27.46191,77.43446 27.46126,77.43366 27.46085,77.43300 27.46007,77.43226 27.45957,77.43166 " +
    "27.45936,77.43101 27.45995,77.43109 27.46156,77.43217 27.46250,77.43271 27.46347,77.43364 27.46365,77.43410 " +
    "27.46575,77.43623 27.46867,77.43850 27.46903,77.43899 27.47275,77.44195 27.47351,77.44264 27.47432,77.44354 " +
    "27.47524,77.44416 27.47624,77.44480 27.47668,77.44517 27.47699,77.44521 27.47735,77.44513 27.47773,77.44525 " +
    "27.48521,77.45297 27.48830,77.45566 27.49000,77.45733 27.49030,77.45758 27.49078,77.45773 27.49095,77.45768 " +
    "27.49289,77.45948 27.49430,77.46046 27.49474,77.45990 27.49502,77.46003 27.49502,77.46016 27.49502,77.46003 " +
    "27.49502,77.46016 27.49600,77.46090 27.49673,77.46097 27.49818,77.46143 27.49922,77.46188 27.49934,77.46187 " +
    "27.49981,77.46145 27.50030,77.46125 27.50067,77.46243 27.50072,77.46322 27.50085,77.46350 27.50209,77.46465 " +
    "27.50276,77.46544 27.50314,77.46576 27.50358,77.46656 27.50453,77.46763 27.50721,77.47022 27.50851,77.47107 " +
    "27.51128,77.47339 27.51215,77.47454 27.51316,77.47571 27.51409,77.47649 27.51567,77.47802 27.51958,77.48101 " +
    "27.52051,77.48181 27.52415,77.48601 27.52436,77.48634 27.52462,77.48723 27.52491,77.48789 27.52466,77.48846 " +
    "27.52533,77.48931 27.52516,77.49017 27.52530,77.49062 27.52572,77.49091 27.52593,77.49154 27.52625,77.49177 " +
    "27.52626,77.49266 27.52595,77.49347 27.52522,77.49351 27.52473,77.49329 27.52471,77.49265 27.52456,77.49228 " +
    "27.52455,77.49202",
};

const KUNDA = '"radha kunda" OR radhakunda OR "radha kund" OR radhakund OR "syama kunda"';
/** (a name that is also of someone or something else: only where Rādhā-kuṇḍa is said too) */
const kunda = (place: string, find: string): StopRule => at(place, `${KUNDA} ${find}`);

/** The round of the two kuṇḍas (30-12-2026: Whisper found the maps of the book). The order is that of its map; the places of the
 *  detailed one, which are between Rādhā-kuṇḍa and Śyāma-kuṇḍa, go where the path passes by them. */
export const RADHA_KUNDA: ParikramaRule = {
  key: "radha-kunda",
  group: "short",
  cover: "Rādhā-kuṇḍa",
  source: "Śrī Vraja-maṇḍala Parikramā, p. 147–181",
  credit: "© OpenStreetMap contributors",
  says: /radha ?kun?d|s(?:y|hy)ama? ?kun?d|bahulast/,
  words: KUNDA,
  stops: [
    at("Rādhā-kuṇḍa", KUNDA),
    at("Jhūlana-talā", '"jhulana tala" OR "jhulan tala" OR "jhulana ghata" OR "vyalangana"'),
    kunda("Rādhā-Kṛṣṇa Temple (Rādhā-kuṇḍa)", '"radha krsna temple" OR "temple of radha krsna"'),
    kunda("Śyāmasundara Temple (Rādhā-kuṇḍa)", "syamasundara syamananda"),
    kunda("Rādhā-Dāmodara Temple (Rādhā-kuṇḍa)", '"radha damodara"'),
    kunda("Śrīnivāsa Ācārya’s bhajana-kuṭī (Rādhā-kuṇḍa)", '"srinivasa acarya"'),
    kunda("Jāhnavā-devī’s baiṭhaka", "jahnava"),
    kunda("Gopīnātha Temple (Rādhā-kuṇḍa)", "gopinatha"),
    kunda("Raghunātha dāsa Gosvāmī’s puṣpa-samādhi", '"raghunatha dasa" OR "dasa gosvami" samadhi'),
    kunda("Govindadeva Temple (Rādhā-kuṇḍa)", '"govindadeva" OR "radha govinda" "jihva sila" OR kaviraja OR "dasa gosvami"'),
    at("Jihvā-śilā", '"jihva sila" OR "tongue of giriraja" OR "tongue of govardhana"'),
    kunda("Kṛṣṇadāsa Kavirāja Gosvāmī’s bhajana-kuṭī (Rādhā-kuṇḍa)", '"krsnadasa kaviraja" bhajana OR kuti'),
    kunda("Raghunātha dāsa Gosvāmī’s bhajana-kuṭī (Rādhā-kuṇḍa)", '"raghunatha dasa" OR "dasa gosvami" bhajana'),
    kunda("The samādhis of the three Gosvāmīs (Rādhā-kuṇḍa)", "samadhi OR samadhis kaviraja"),
    kunda("Gopāla Bhaṭṭa Gosvāmī’s bhajana-kuṭī (Rādhā-kuṇḍa)", '"gopala bhatta"'),
    at("Mānasa-pāvana-ghāṭa", '"manasa pavana" OR "manasa ghata" OR "manas pavan"'),
    kunda("Pañca-Pāṇḍava-ghāṭa", "pandavas trees OR tree"),
    kunda("Gadādhara-Caitanya Temple (Rādhā-kuṇḍa)", '"gadadhara caitanya" OR "gaura gadadhara"'),
    kunda("Bhaktivinoda Ṭhākura’s bhajana-kuṭī (Rādhā-kuṇḍa)", '"bhaktivinoda thakura" bhajana OR kuti OR kunja'),
    kunda("Lalitā-kuṇḍa (Rādhā-kuṇḍa)", '"lalita kunda"'),
    kunda("Jīva Gosvāmī’s bhajana-kuṭī and ghāṭa (Rādhā-kuṇḍa)", '"jiva gosvami"'),
    at("Gayā-ghāṭa (Rādhā-kuṇḍa)", '"gaya ghata" OR "madhava ghera"'),
    kunda("Mādhavendra Purī’s baiṭhaka (Rādhā-kuṇḍa)", '"madhavendra puri"'),
    at("Gopī-kūpa", '"gopi kupa" OR "gopi kuan" OR "gopi well"'),
    at("Aṣṭa-sakhī-ghāṭa", '"asta sakhi ghata" OR "asta sakhi ka ghata"'),
    kunda("Tamāla-talā (Rādhā-kuṇḍa)", '"tamala tala" OR "kali kheta" OR "gauri kheta" OR "kali khet" OR "gauri khet" OR "rice fields" OR "paddy fields"'),
    kunda("Bankhaṇḍī Mahādeva (Rādhā-kuṇḍa)", "bankhandi OR vankhandi"),
    kunda("Vallabha-ghāṭa", 'vallabhacarya OR "vallabha ghata"'),
    kunda("Madana-mohana Temple and ghāṭa (Rādhā-kuṇḍa)", '"madana mohana"'),
    kunda("Saṅgama-ghāṭa", '"sangama" OR yogapitha'),
    at("Kuṇḍeśvara Mahādeva", "kundesvara OR kundeshwar"),
    at("Śivakhora", "sivakhora OR shivokhar OR sivokhara", true),
    at("Mālyahāriṇī-kuṇḍa", 'malyaharini OR malyahari OR malihari OR "mukta carita"', true),
    { ...kunda("Rādhā-Kuñjabihārī Gauḍīya Maṭha", 'kunjabihari OR "kunja bihari" OR kunjavihari matha OR math'), off: true },
  ],
  // (the street round them in OpenStreetMap, 335534884, and its west side, 673308096, with the bends of less than a metre left out)
  path:
    "27.52531,77.49065 27.52539,77.49072 27.52570,77.49088 27.52575,77.49098 27.52593,77.49154 27.52599,77.49162 " +
    "27.52623,77.49173 27.52625,77.49177 27.52625,77.49225 27.52627,77.49248 27.52627,77.49258 27.52624,77.49274 " +
    "27.52607,77.49311 27.52596,77.49346 27.52593,77.49349 27.52582,77.49351 27.52551,77.49353 27.52533,77.49352 " +
    "27.52522,77.49351 27.52502,77.49345 27.52484,77.49337 27.52474,77.49331 27.52472,77.49328 27.52471,77.49309 " +
    "27.52473,77.49278 27.52471,77.49265 27.52466,77.49249 27.52460,77.49239 27.52456,77.49228 27.52455,77.49202 " +
    "27.52448,77.49174 27.52452,77.49125 27.52451,77.49121 27.52461,77.49118 27.52475,77.49111 27.52506,77.49092 " +
    "27.52531,77.49065",
};

const VRNDAVANA_WORDS = 'vrndavana OR vrndavan OR vrindavan OR vrindavana';
/** (a name that is also of someone or something else: only where Vṛndāvana is said too) */
const vrnda = (place: string, find: string, off?: true): StopRule => at(place, `${VRNDAVANA_WORDS} ${find}`, off);

/** The round of Vṛndāvana (30-12-2026). The stops are those of the map of the book and of its lists of temples, forests and ghāṭas, in the
 *  order in which its path passes by them, from its number 1; the temples inside the town go after the stop from which one goes to them. */
export const VRNDAVANA: ParikramaRule = {
  key: "vrndavana",
  group: "short",
  of: "Vṛndāvana",
  cover: "Keśī-ghāṭa",
  miles: 10,
  source: "Śrī Vraja-maṇḍala Parikramā, p. 570–666",
  credit: "© OpenStreetMap contributors",
  says: /vr[ia]?n?da?van\w*[ ,]*(?:parikram|mahim|dham|is made|the forest|going to the forest)\w*(?!\w*\/)|imli ?tal|v[ai][mn]s[ih]+ ?vat|gop[ie]sh?va?r|seva ?kunj|nid[hi]+u? ?van|k[ea]s[ih]+ ?gh|kaliya|dhira ?sam|jhadu|bank[ey]+ ?bih|sanatan gos/,
  words: `${VRNDAVANA_WORDS} parikrama OR temples OR ghata OR kunja`,
  stops: [
    at("Kāliya-daha", '"kaliya daha" OR "kaliya hrada" OR "kaliya lake" OR "kaliya ghata" OR kaliyadaha OR "keli kadamba"'),
    at("Prabodhānanda Sarasvatī’s bhajana-kuṭī and samādhi", '"prabodhananda sarasvati" samadhi OR "bhajana kuti" OR kaliya'),
    vrnda("Gopālavana and Gopāla-ghāṭa (Vṛndāvana)", '"gopalavana" OR "gopala vana" OR "gopala ghata"'),
    vrnda("Madana-mohana temple", '"madana mohana" sanatana OR tila OR temple'),
    vrnda("Sanātana Gosvāmī’s bhajana-kuṭī and samādhi (Vṛndāvana)", '"sanatana gosvami" "bhajana kuti" OR samadhi OR "aditya tila" OR "dvadasaditya tila"'),
    at("Āditya-ghāṭa and Praskandana-kṣetra", 'praskandana OR "aditya ghata" OR "surya ghata" OR dvadasaditya OR "dvadasa aditya" OR "aditya tila"'),
    at("Aṣṭa-sakhī-kuñja", '"asta sakhi kunja" OR "asta sakhi temple" OR "ashta sakhi temple"', true),
    at("Advaita-vaṭa", '"advaita vata" OR advaitavata OR "advaita vat"'),
    at("Bāṅke-bihārī temple", '"banke bihari" OR "bankey bihari" OR "banke vihari"', true),
    at("Rādhā-vallabha temple", '"radha vallabha temple" OR "radha vallabha mandira" OR "hita harivamsa" OR "hari vamsa gosvami" OR "harivamsa gosvami"', true),
    at("Yugala-ghāṭa", '"yugala ghata" OR "yugal ghat"'),
    at("Vihāra-ghāṭa and Āndhera-ghāṭa", '"vihara ghata" OR "andhera ghata" OR "bihara ghata"'),
    at("The four galīs: Dāna, Māna, Gumāna and Kuñja", '"dana gali" OR "mana gali" OR "gumana gali" OR "prema gali" OR "kunja gali" OR "dan gali"', true),
    at("Rūpa-Sanātana Gauḍīya Maṭha (Vṛndāvana)", '"rupa sanatana gaudiya" OR "rupa sanatan gaudiya"', true),
    at("Seva-kuñja", '"seva kunja" OR sevakunja OR "seva kunj" OR nikunjavana', true),
    at("Vaṅkhaṇḍī Mahādeva", "vankhandi OR bankhandi sanatana OR vrndavana", true),
    at("Imlītalā", 'imlitala OR "imli tala" OR "imli tree" OR "tamarind tree"'),
    at("Gopīnātha Bhavana (Vṛndāvana)", '"gopinatha bhavana" OR "gopinatha bhavan" OR "gopinath bhavan" OR "gopinath bhavana"'),
    vrnda("Śyāmasundara temple", '"syamasundara temple" OR "syamasundara mandira" OR "radha syamasundara" syamananda OR baladeva', true),
    vrnda("Rādhā-Dāmodara temple", '"radha damodara"', true),
    at("Śṛṅgāravaṭa", '"srngara vata" OR srngaravata OR "sringar vat" OR "nityananda vata"'),
    at("Jhāḍū-maṇḍala", '"jhadu mandala" OR jhadumandala OR syamananda anklet OR "ankle bell" OR nupura'),
    vrnda("Govinda-ghāṭa (Vṛndāvana)", '"govinda ghata"'),
    at("Cīra-ghāṭa", '"cira ghata" OR "chir ghat" OR "cira ghat"'),
    at("Nidhuvana", 'nidhuvana OR nidhivana OR nidhivan OR "nidhu vana"'),
    at("Śāhajī temple", '"sahaji temple" OR "sahaji mandira" OR "shahji temple" OR "kundanalala"'),
    vrnda("Rādhā-ramaṇa temple", '"radha ramana" "gopala bhatta" OR temple OR salagrama'),
    vrnda("Gokulānanda temple", 'gokulananda "visvanatha cakravarti" OR temple OR mandira OR lokanatha'),
    at("Bhramara-ghāṭa", '"bhramara ghata" OR "jayadeva gosvami" "radha madhava"'),
    at("Gadādhara Paṇḍita’s danta-samādhi", '"danta samadhi" OR "tooth samadhi" OR "gadadhara pandita" tooth OR danta'),
    at("Keśī-ghāṭa", '"kesi ghata" OR kesighata OR "keshi ghat" OR "kesi tirtha"'),
    vrnda("Gopīnātha temple", 'gopinatha "madhu pandita" OR "madhu pandit" OR "paramananda bhattacarya"', true),
    at("Dhīra-samīra", '"dhira samira" OR dhirasamira OR "dhira samire"'),
    at("Vaṁśīvaṭa", 'vamsivata OR "vamsi vata" OR "vamsi vat"'),
    at("Gopīśvara Mahādeva", 'gopisvara OR "gopesvara" OR gopeshwar', true),
    at("Lālā Bābū temple", '"lala babu"', true),
    at("Raṅgajī temple", '"rangaji" OR "ranganatha temple" OR "rangaji temple" vrndavana OR vrindavan', true),
    at("Veṇu-kūpa (Vṛndāvana)", '"venu kupa" OR "venukupa" OR "flute well"', true),
    vrnda("Brahma-kuṇḍa (Vṛndāvana)", '"brahma kunda"', true),
    vrnda("The samādhis of the sixty-four mahāntas (Vṛndāvana)", 'samadhi OR samadhis "sixty four" OR "64" OR "raghunatha bhatta"', true),
    vrnda("Govindajī temple", '"govinda deva" OR govindadeva OR govindaji "rupa gosvami" OR temple OR mansingh OR manasimha', true),
    at("Sākṣī-gopāla temple (Vṛndāvana)", '"saksi gopala"', true),
    at("Jñāna-gudaḍī", '"jnana gudadi" OR "jnana gudari" OR "gyan gudri" OR "jnana gudri"'),
    at("Rādhā-bāga and Ṭaṭīyā-sthāna", '"radha baga" OR "radha bagh" OR "tatiya sthana" OR "tatiya sthan"'),
    vrnda("Jhūlanavana (Vṛndāvana)", '"jhulana vana" OR jhulanavana OR "dola kadamba"'),
    at("Pānī-ghāṭa", '"pani ghata" OR "pani ghat" OR durvasa yamuna gopis cross OR crossed'),
    at("Ādi-badrī-ghāṭa (Vṛndāvana)", '"adi badri ghata" OR "adibadri ghata" OR papadavana'),
    vrnda("Rāja-ghāṭa (Vṛndāvana)", '"raja ghata"'),
    at("Aṭalavana", 'atalavana OR "atala vana" OR bhatrola OR bhatarola'),
    at("Taḍāsa temple: Rādhā-Vinoda", '"vanamali raya" OR "vanamali ray" OR tadasa OR "jamai thakura" OR "tarash"', true),
    at("Jaipura temple (Vṛndāvana)", '"jaipur temple" OR "jaipura mandira" OR "jaipura temple" OR "jaipura vala"', true),
    at("Dāvānala-kuṇḍa (Vṛndāvana)", '"davanala kunda" OR "davanal kund" OR kevarivana OR "davagni kunda"', true),
    at("Bhāgavat-nivāsa (Vṛndāvana)", '"bhagavat nivasa" OR "bhagavat nivas"', true),
    at("Rādhā-kūpa (Vṛndāvana)", '"radha kupa" OR "radha\'s well" OR viharavana'),
    at("Kṛṣṇa-Balarāma Mandira", '"krsna balarama mandira" OR "krsna balarama temple" OR "krishna balaram mandir" OR "ramana reti" OR "raman reti"'),
    at("Varāha-ghāṭa", '"varaha ghata" OR "varah ghat" OR gocaranavana OR "varaha deva" vrndavana'),
    vrnda("Gautama Ṛṣi’s āśrama (Vṛndāvana)", '"gautama muni" OR "gautama rsi"'),
    at("Sonaraka: Saubhari Ṛṣi’s āśrama", "saubhari OR sonaraka", true),
  ],
  // (the «Parikram Marg» of OpenStreetMap: 99418389, 970910718 and 16707911, and the streets that join them; bends of less than four metres left out)
  path:
    "27.57836,77.68443 27.58013,77.68681 27.58081,77.68751 27.58110,77.68820 27.58146,77.68980 27.58169,77.69048 " +
    "27.58315,77.69296 27.58329,77.69340 27.58450,77.69500 27.58490,77.69541 27.58583,77.69675 27.58569,77.69690 " +
    "27.58557,77.69690 27.58529,77.69713 27.58430,77.69739 27.58415,77.69748 27.58419,77.69761 27.58450,77.69764 " +
    "27.58501,77.69829 27.58511,77.69855 27.58626,77.69851 27.58636,77.69865 27.58654,77.69866 27.58658,77.69895 " +
    "27.58670,77.69915 27.58691,77.69919 27.58726,77.69951 27.58742,77.70013 27.58770,77.70024 27.58730,77.70097 " +
    "27.58724,77.70121 27.58694,77.70300 27.58694,77.70398 27.58689,77.70418 27.58650,77.70463 27.58622,77.70528 " +
    "27.58577,77.70598 27.58459,77.70725 27.58348,77.70795 27.58328,77.70801 27.58251,77.70783 27.58100,77.70796 " +
    "27.57949,77.70798 27.57768,77.70771 27.57504,77.70681 27.57367,77.70671 27.57201,77.70612 27.57135,77.70580 " +
    "27.57092,77.70544 27.57060,77.70543 27.56994,77.70454 27.56936,77.70351 27.56813,77.70213 27.56767,77.70187 " +
    "27.56759,77.70172 27.56736,77.70038 27.56724,77.70007 27.56697,77.69967 27.56624,77.69909 27.56556,77.69841 " +
    "27.56527,77.69819 27.56421,77.69766 27.56323,77.69749 27.56288,77.69724 27.56282,77.69697 27.56295,77.69664 " +
    "27.56352,77.69610 27.56371,77.69562 27.56406,77.69542 27.56449,77.69498 27.56594,77.69343 27.56663,77.69252 " +
    "27.56718,77.69152 27.56734,77.69055 27.56761,77.68986 27.56810,77.68890 27.56818,77.68829 27.56867,77.68640 " +
    "27.56888,77.68443 27.56873,77.68403 27.56878,77.68325 27.56860,77.68228 27.56884,77.68159 27.56885,77.68107 " +
    "27.56880,77.68076 27.56869,77.68054 27.56760,77.67888 27.56741,77.67854 27.56743,77.67846 27.56892,77.67690 " +
    "27.56920,77.67673 27.57146,77.67628 27.57443,77.67540 27.57531,77.67557 27.57554,77.67521 27.57644,77.67536 " +
    "27.57700,77.67561 27.57662,77.67937 27.57668,77.68007 27.57687,77.68113 27.57738,77.68257 27.57781,77.68348 " +
    "27.57836,77.68443",
};

const NAV = 'navadvipa OR navadvip OR nabadwip OR mayapura OR mayapur';
/** (a name that is also of someone or something else: only where Navadvīpa or Māyāpura is said too) */
const nav = (place: string, find: string, off?: true): StopRule => at(place, `${NAV} ${find}`, off);
const onDay = (day: number, stops: StopRule[]) => stops.map((s) => ({ ...s, day }));

/** The five days of Śrī Navadvīpa-dhāma (30-12-2026), in the order of the Pocket Guide, the one walked before Gaura-pūrṇimā from the
 *  Keśavajī Gauḍīya Maṭha. Each island is one of the nine limbs of bhakti. The first day begins across the river, and the first, the
 *  third and the fifth end where their last place is. */
export const NAVADVIPA: ParikramaRule = {
  key: "navadvipa",
  group: "long",
  of: "Navadvīpa-dhāma",
  cover: "Yogapīṭha (Māyāpura)",
  source: "Śrī Navadvīpa-dhāma, p. 13–197, and its Pocket Guide, p. 3, 55–59",
  credit: "© OpenStreetMap contributors",
  says: /navad(?:vi|iv|wi)pa? ?(?:dham|parikram|maha?tm|mahim|and kola|and dif)|(?:puri (?:and )?|of )navad|antar ?dvi|simanta ?dvi|godrum|madhya ?dvi|kola ?dvi|r[iu]?tu ?dvi|jahnu ?dvi|mod(?:ad)?rum|rudra ?dvi|[ck]h?amp[ak]+ ?hat|mama?gach|samudra ?ga[rd]|mayapur|gaura ?dham|gaura ?mandal/,
  words: `${NAV} parikrama OR dhama OR mahatmya OR antardvipa OR godruma OR koladvipa`,
  days: [
    { name: "Antardvīpa · Sīmantadvīpa", says: "ātma-nivedanam · śravaṇam" },
    { name: "Godrumadvīpa · Madhyadvīpa", says: "kīrtanam · smaraṇam" },
    { name: "Koladvīpa · Rudradvīpa", says: "pāda-sevanam · sakhyam" },
    { name: "Koladvīpa · Ṛtudvīpa", says: "pāda-sevanam · arcanam" },
    { name: "Jahnudvīpa · Modadrumadvīpa", says: "vandanam · dāsyam" },
  ],
  stops: [
    nav("Keśavajī Gauḍīya Maṭha (Navadvīpa)", '"kesavaji gaudiya matha" OR "kesavaji gaudiya math" OR "keshavaji gaudiya math"'),
    ...onDay(1, [
      nav("Gopīnātha Gauḍīya Maṭha (Māyāpura)", '"gopinatha gaudiya matha" OR "gopinath gaudiya math" OR "bhakti pramoda puri"'),
      nav("Caitanya Gauḍīya Maṭha (Māyāpura)", '"caitanya gaudiya matha" OR "caitanya gaudiya math" OR "dayita madhava"'),
      at("Nandana Ācārya’s house and Gaura-Nityānanda Mandira", '"nandana acarya" OR "nandan acarya" OR isodyana'),
      at("Caitanya-Candrodaya Mandira (Māyāpura)", '"candrodaya mandira" OR "candrodaya mandir" OR "chandrodaya mandir" OR iskcon mayapura OR mayapur'),
      at("Vṛddha-Śiva (Māyāpura)", '"vrddha siva" OR "vriddha siva" OR "siva dova"'),
      at("Mahāprabhu-ghāṭa (Māyāpura)", '"mahaprabhu ghata" OR "mahaprabhu ghat"', true),
      at("Mādhāi-ghāṭa (Māyāpura)", "jagai madhai", true),
      at("Bārakonā-ghāṭa (Māyāpura)", '"barakona ghata" OR "barkona ghat" OR "kesava kasmiri" OR "keshava kashmiri" OR digvijayi', true),
      at("Nāgariyā-ghāṭa and Gaṅgā-nagara", '"nagariya ghata" OR "ganga nagara" OR ganganagara OR "gangadasa pandita" OR "gangadas pandit"', true),
      nav("Yogapīṭha (Māyāpura)", 'yogapitha OR "yoga pitha" OR yogapith OR "yoga pith"'),
      at("Gaura-kuṇḍa (Māyāpura)", '"gaura kunda" OR "gaura kund" OR "gaur kund"'),
      at("Śrīvāsa-aṅgana (Māyāpura)", '"srivasa angana" OR srivasangana OR "srivas angan" OR "srivasa pandita" OR "srivas pandit"'),
      at("Advaita-bhavana (Māyāpura)", '"advaita bhavana" OR "advaita bhavan"'),
      nav("Gadādhara-aṅgana (Māyāpura)", '"gadadhara angana" OR "gadadhara pandita" OR "gadadhar pandit"'),
      at("Murāri Gupta’s house (Māyāpura)", '"murari gupta"', true),
      at("Caitanya Maṭha and Candraśekhara-bhavana (Māyāpura)", '"caitanya matha" OR "chaitanya math" OR "caitanya math" OR "candrasekhara bhavana" OR "candrasekhara acarya" OR "vraja pattana"'),
      at("Śrīla Bhaktisiddhānta Sarasvatī Ṭhākura’s samādhi (Māyāpura)", '"bhaktisiddhanta sarasvati" OR "sarasvati thakura" OR "sarasvati prabhupada" samadhi OR disappearance OR tirobhava'),
      nav("Rādhā-kuṇḍa, Śyāma-kuṇḍa and Gaura-kiśora dāsa Bābājī’s samādhi (Māyāpura)", '"gaura kisora" OR gaurakisora OR "gaura kishora" samadhi OR disappearance'),
      at("Pṛthu-kuṇḍa, or Ballāla-dīghi", '"prthu kunda" OR "ballala dighi" OR "ballala dirghi" OR ballaladighi OR "ballal dighi" OR "ballala sena"'),
      at("Chānd Kāzī's samādhi", '"chand kazi" OR "cand kazi" OR "chand kaji" OR "cand kaji" OR "canda kazi"'),
      at("Śrīdhara-aṅgana", 'kholaveca OR kholavecha OR "khola veca" OR "sridhara angana"', true),
      at("Jagannātha temple of Sīmantadvīpa", 'jagannatha simantadvipa OR "simanta dvipa" OR saradanga OR "savara ksetra"', true),
      at("Sīmantadvīpa", 'simantadvipa OR "simanta dvipa" OR simuliya', true),
      at("Belpukur", 'belpukur OR bilvapuskarini OR bilvapaksa OR "bela pokhariya" OR "nilambara cakravarti"', true),
      at("Bhāradvāja-ṭilā", '"bharadvaja tila" OR bharuidanga OR bharaidanga', true),
    ]),
    ...onDay(2, [
      at("Godrumadvīpa", 'godrumadvipa OR "godruma dvipa" OR godruma'),
      at("Surabhī-kuñja", '"surabhi kunja" OR "surabhi kunj"'),
      at("Svānanda-sukhada-kuñja", '"svananda sukhada" OR "svananda sukhad" OR "bhaktivinoda thakura" samadhi OR godruma OR kunja'),
      at("Harihara-kṣetra", '"harihara ksetra" OR "harihara kshetra" OR "hari hara ksetra" OR "maha varanasi"'),
      at("Suvarṇa-vihāra", '"suvarna vihara" OR "suvarna bihar" OR suvarnavihara OR "suvarna sena"'),
      at("Nṛsiṁhapallī (Devapallī)", 'nrsimhapalli OR "nrsimha palli" OR narasimhapalli OR "narasimha palli" OR devapalli OR "deva palli"'),
      at("Madhyadvīpa", 'madhyadvipa OR "madhya dvipa" OR "saptarsi tila" OR majida', true),
      nav("Naimiṣāraṇya and Haṁsavāhana Śiva (Navadvīpa)", 'hamsavahana OR "hamsa vahana" OR naimisaranya', true),
      at("Brāhmaṇa-puṣkara (Navadvīpa)", '"brahmana puskara" OR "brahmana puskarini" OR "vamana pokhara" OR "vamana pukura"', true),
      at("Uccahaṭṭa", 'uccahatta OR "ucca hatta" OR hatadanga OR "hata danga"', true),
      at("Pañcaveṇī (Navadvīpa)", 'pancaveni OR "panca veni" OR "pancha veni"', true),
    ]),
    ...onDay(3, [
      at("Devānanda Gauḍīya Maṭha (Navadvīpa)", '"devananda gaudiya matha" OR "devananda gaudiya math" OR "devananda matha" OR "devananda math"'),
      at("Kuliyā", 'kuliya OR koladvipa OR "kola dvipa" OR "aparadha bhanjana"'),
      at("Prauḍhāmāyā and Vṛddha-Śiva (Poḍā-mā-talā)", 'praudhamaya OR "praudha maya" OR "poda ma" OR "pora ma" OR "paudha ma"'),
      at("Mālañcapāḍā", 'malancapada OR malancapara OR "sanatana misra"', true),
      at("Jagannātha dāsa Bābājī’s bhajana-kuṭī and samādhi (Navadvīpa)", '"jagannatha dasa babaji" OR "jagannath das babaji" OR "jagannatha das babaji"'),
      at("Kuliyā-dharmaśālā (Navadvīpa)", '"gaura kisora" OR gaurakisora OR "gaura kishora" dharmasala OR latrine OR toilet OR kuliya', true),
      at("Vaṁśī dāsa Bābājī’s bhajana-kuṭī (Navadvīpa)", '"vamsi dasa babaji" OR "vamsi das babaji" OR "vamsidasa babaji"', true),
      at("Caitanya Sārasvata Gauḍīya Maṭha (Navadvīpa)", '"caitanya sarasvata" OR "caitanya saraswat" OR "chaitanya saraswat"', true),
      at("Rudradvīpa", 'rudradvipa OR "rudra dvipa"', true),
      at("Nidayā-ghāṭa", '"nidaya ghata" OR "nidaya ghat" OR "nirdaya ghata" OR "nirdaya ghat"'),
    ]),
    ...onDay(4, [
      at("Samudragaḍa", 'samudragada OR samudragadha OR samudragarh OR "samudra gada" OR "samudra sena"'),
      at("Cāṁpāhāṭi", 'campahati OR "campa hati" OR "campaka hatta" OR campakahatta OR champahati OR "champa hati"'),
      at("Vidyānagara", 'vidyanagara OR "vidya nagara" navadvipa OR rtudvipa OR sarvabhauma'),
      at("The hidden Rādhā-kuṇḍa of Ṛtudvīpa", 'rtudvipa OR "rtu dvipa" OR ritudvipa OR ratupura'),
    ]),
    ...onDay(5, [
      at("Jānnagara", 'jahnudvipa OR "jahnu dvipa" OR jannagara OR "jahnu muni"', true),
      at("Bhīṣma-ṭilā (Navadvīpa)", '"bhisma tila" OR bhismatila', true),
      at("Sāraṅga Murāri’s house (Māmagāchi)", '"saranga murari" OR "saranga thakura" OR sarangadeva OR "saranga deva"'),
      at("Vṛndāvana dāsa Ṭhākura’s house (Māmagāchi)", '"vrndavana dasa thakura" OR "vrndavan das thakur" mamagachi OR birthplace OR narayani OR modadruma'),
      at("Māmagāchi", 'mamagachi OR mamgachi OR "mama gachi" OR modadruma OR modadrumadvipa'),
      nav("Vaikuṇṭhapura", 'vaikunthapura OR "vaikuntha pura"', true),
      at("Mahatpura", 'mahatpura OR matapura OR "mahat pura"', true),
    ]),
  ],
  // (the five maps of the guide laid over the streets of OpenStreetMap; where it has no street, the line of the guide)
  path: [
    // day 1
    "23.41398,88.38309 23.41435,88.38309 23.41501,88.38331 23.41919,88.38504 23.42008,88.38563 23.42009,88.38579 " +
    "23.42008,88.38563 23.42168,88.38655 23.42331,88.38718 23.42453,88.38780 23.42558,88.38813 23.42764,88.38831 " +
    "23.42912,88.38819 23.43003,88.38801 23.43031,88.38811 23.43082,88.38850 23.43256,88.38872 23.43275,88.38882 " +
    "23.43407,88.39019 23.43510,88.39110 23.43876,88.39280 23.43913,88.39311 23.43974,88.39389 23.44136,88.39521 " +
    "23.44177,88.39589 23.44231,88.39736 23.44272,88.39918 23.44342,88.40063 23.44353,88.40131 23.44352,88.40212 " +
    "23.44332,88.40401 23.44343,88.40432 23.44355,88.40444 23.44419,88.40457 23.44602,88.40466 23.44628,88.40502 " +
    "23.44625,88.40531",
    // day 2
    "23.39145,88.36075 23.39316,88.36279 23.39410,88.36313 23.39525,88.36323 23.39560,88.36314 23.39616,88.36332 " +
    "23.39955,88.36380 23.40074,88.36433 23.40316,88.36572 23.40473,88.36630 23.40502,88.36681 23.40542,88.36777 " +
    "23.40599,88.36834 23.40738,88.36883 23.40825,88.36929 23.40903,88.36959 23.41049,88.36992 23.41021,88.37096 " +
    "23.40995,88.37145 23.40986,88.37200 23.41032,88.37210 23.41048,88.37244 23.41047,88.37281 23.41055,88.37293 " +
    "23.41030,88.37360 23.40976,88.37436 23.40947,88.37527 23.40894,88.37635 23.40845,88.37991 23.40792,88.38116 " +
    "23.41127,88.38317 23.41176,88.38333 23.41186,88.38343 23.41304,88.38663 23.41306,88.38736 23.41252,88.38831 " +
    "23.41253,88.38841 23.41302,88.38882 23.41357,88.38909 23.41374,88.39084 23.41497,88.39160 23.41518,88.39203 " +
    "23.41552,88.39444 23.41490,88.39455 23.40968,88.40160 23.40883,88.40627 23.40890,88.41561 23.40711,88.41688 " +
    "23.40657,88.41773 23.40548,88.41764 23.40555,88.41917 23.40594,88.42070 23.40602,88.42047 23.40616,88.42063 " +
    "23.40649,88.42077 23.40849,88.42104 23.40873,88.42070 23.40926,88.42048 23.40986,88.42058 23.41065,88.42059 " +
    "23.41206,88.42043 23.41230,88.42049 23.41264,88.42085 23.41069,88.42613 23.41261,88.42691 23.41325,88.42703 " +
    "23.41331,88.42702 23.41335,88.42677 23.41349,88.42669 23.41335,88.42677 23.41331,88.42702 23.41325,88.42703 " +
    "23.41261,88.42691 23.41069,88.42613 23.40899,88.43069 23.40805,88.43300 23.40624,88.43675 23.40573,88.43928 " +
    "23.40546,88.44019 23.40525,88.44053 23.40426,88.44130 23.40378,88.44182 23.40341,88.44254 23.40244,88.44547 " +
    "23.39683,88.44235 23.38981,88.44082 23.38880,88.44082 23.38787,88.44346 23.38644,88.44318 23.38565,88.44207 " +
    "23.38250,88.43723 23.38216,88.43667 23.38204,88.43613 23.37941,88.41386 23.37903,88.41148 23.37885,88.40943 " +
    "23.37790,88.40142 23.37805,88.40080 23.38112,88.39555 23.38157,88.39445 23.38104,88.38934 23.38059,88.38611 " +
    "23.38141,88.37895 23.38180,88.37640 23.38227,88.37457 23.38342,88.37202 23.38394,88.37065 23.38459,88.36941 " +
    "23.38842,88.36099 23.38893,88.36003 23.39098,88.36160 23.39145,88.36075",
    // day 3
    "23.39078,88.36027 23.39052,88.36063 23.39159,88.36130 23.39306,88.36270 23.39308,88.36348 23.39516,88.36327 " +
    "23.39552,88.36313 23.39616,88.36332 23.39955,88.36380 23.40074,88.36433 23.40316,88.36572 23.40473,88.36630 " +
    "23.40502,88.36681 23.40536,88.36768 23.40578,88.36818 23.40622,88.36845 23.40738,88.36883 23.40825,88.36929 " +
    "23.40903,88.36959 23.41061,88.36996 23.41296,88.37028 23.41457,88.37067 23.41537,88.37099 23.41627,88.37111 " +
    "23.41745,88.37203 23.41792,88.37227 23.41952,88.37204 23.41996,88.37174 23.42047,88.37152 23.42444,88.37450 " +
    "23.42466,88.37472 23.42473,88.37574 23.42512,88.37604",
    // day 4
    "23.39080,88.36035 23.39041,88.36061 23.38895,88.35998 23.39075,88.35759 23.39071,88.35752 23.39211,88.35503 " +
    "23.39316,88.35335 23.39352,88.35231 23.39434,88.34918 23.39193,88.34778 23.38878,88.34648 23.38785,88.34556 " +
    "23.38588,88.33995 23.38268,88.33670 23.38146,88.33584 23.37997,88.33507 23.37955,88.33478 23.37394,88.32857 " +
    "23.37366,88.32842 23.37182,88.32796 23.37126,88.32873 23.37136,88.32783 23.37318,88.32830 23.37326,88.32787 " +
    "23.37351,88.32730 23.37360,88.32671 23.37381,88.32667 23.37376,88.32600 23.37461,88.32688 23.37451,88.32794 " +
    "23.37446,88.32786 23.37458,88.32817 23.37496,88.32775 23.37577,88.32777 23.37590,88.32745 23.37635,88.32733 " +
    "23.37665,88.32697 23.37697,88.32689 23.37736,88.32648 23.37795,88.32646 23.37806,88.32639 23.37871,88.32582 " +
    "23.37885,88.32556 23.37958,88.32479 23.38042,88.32418 23.38146,88.32582 23.38185,88.32757 23.38166,88.32926 " +
    "23.38266,88.33018 23.38330,88.33027 23.38567,88.33005 23.38736,88.32962 23.39088,88.32861 23.39245,88.32827 " +
    "23.39492,88.32699 23.39625,88.32685 23.39702,88.32654 23.39694,88.32646 23.39707,88.32665 23.39669,88.32809 " +
    "23.39634,88.32875 23.39585,88.32900 23.39468,88.33011 23.39138,88.33424 23.39148,88.33588 23.39128,88.33747 " +
    "23.39089,88.33906 23.39075,88.34091 23.39133,88.34277 23.39221,88.34435 23.39308,88.34563 23.39333,88.34577 " +
    "23.39396,88.34648 23.39372,88.34686 23.39357,88.34827 23.39269,88.34817 23.39434,88.34918 23.39352,88.35231 " +
    "23.39316,88.35335 23.39211,88.35503 23.39071,88.35752 23.38895,88.35998 23.39041,88.36061 23.39080,88.36035",
    // day 5
    "23.39064,88.36025 23.39045,88.36053 23.38978,88.36022 23.38889,88.35997 23.39126,88.35656 23.39211,88.35503 " +
    "23.39316,88.35335 23.39352,88.35231 23.39434,88.34918 23.39523,88.34951 23.39565,88.34957 23.39640,88.34952 " +
    "23.39689,88.34941 23.39852,88.34860 23.40019,88.34851 23.40348,88.34805 23.40743,88.34706 23.40824,88.34709 " +
    "23.40973,88.34766 23.41023,88.34772 23.41081,88.34759 23.41116,88.34810 23.41231,88.34931 23.41266,88.34992 " +
    "23.41300,88.35029 23.41446,88.35151 23.41453,88.35195 23.41396,88.35396",
  ],
};

const MATHURA_WORDS = "mathura OR madhupuri";
/** (a name that is also of someone or something else: only where Mathurā is said too) */
const mathura = (place: string, find: string, off?: true): StopRule => at(place, `${MATHURA_WORDS} ${find}`, off);

/** The round of Mathurā (30-12-2026), in the order of the book, which is that of its map: from Viśrāma-ghāṭa to the south along the Yamunā,
 *  round the town by the west and back by the northern ghāṭas. The temples inside the town, those of the «inner» round of the book, go at the
 *  end. */
export const MATHURA: ParikramaRule = {
  key: "mathura",
  group: "short",
  of: "Mathurā",
  cover: "Viśrāma-ghāṭa",
  miles: 10,
  source: "Śrī Vraja-maṇḍala Parikramā, p. 36–88",
  credit: "© OpenStreetMap contributors",
  says: /mathura (?:parikram|mahim|mahat|dham|mandal|meets|class am parikram)|kr[is]+h?na ?in ?mathura|gokula and mathura|braj mathura|dh?ruva ?ti|d[ua]rvasa[\w ]*(?:as[hr]+am|tila|temple)|vish?ram\w* ?gh|janma ?(?:sthan|bhu)|bhut[ei]s[hvw]+ar/,
  words: `${MATHURA_WORDS} parikrama OR visrama OR ghata OR bhutesvara OR mahatmya OR "janma sthana"`,
  stops: [
    at("Viśrāma-ghāṭa", '"visrama ghata" OR "vishram ghat" OR "visrama ghat" OR "visrama tirtha" OR "visranti tirtha" OR "visranti ghata"'),
    at("Pīpaleśvara Mahādeva", "pipalesvara OR pippalesvara OR pipaleshwar"),
    mathura("Prayāga-tīrtha (Mathurā)", '"prayaga tirtha" OR "prayaga ghata" OR "veni madhava"'),
    mathura("Bengālī-ghāṭa: Tinduka-tīrtha", '"bengali ghata" OR "bengali ghat" OR "tinduka tirtha" OR "guhya tirtha" OR "dandi ghata"'),
    mathura("Sūrya-tīrtha (Mathurā)", '"surya tirtha" OR "vata svami" OR "surya ghata"'),
    at("Dhruva-ṭīlā", '"dhruva tila" OR "dhruva tirtha" OR "dhruva ghata"'),
    mathura("Ṛṣi-tīrtha and Sapta-ṛṣi-ṭīlā", '"rsi tirtha" OR "sapta rsi tila" OR "saptarsi tila"'),
    mathura("Bali Mahārāja’s ṭīlā (Mathurā)", '"bali tila" OR "bali maharaja" tila OR hill OR mound'),
    mathura("Akrūra-bhavana (Mathurā)", '"akrura bhavana" OR "akrura bhavan" OR "akrura\'s house" OR "house of akrura"'),
    mathura("Kubjā-kūpa", "kubja OR trivakra"),
    mathura("Raṅgeśvara Mahādeva", 'rangesvara OR rangabhumi OR "wrestling arena" OR kuvalayapida'),
    mathura("Śrī Keśavajī Gauḍīya Maṭha (Mathurā)", '"kesavaji gaudiya" OR "keshavaji gaudiya" OR "kesavji gaudiya" OR "kesavaji gaudiya matha"'),
    mathura("Śiva-tāla (Mathurā)", '"siva tala" OR "shiv tal" OR sivatala'),
    mathura("Kaṅkālī-devī", 'kankali OR "kamsa kali"'),
    mathura("Balabhadra-kuṇḍa (Mathurā)", '"balabhadra kunda"'),
    at("Bhūteśvara Mahādeva", 'bhutesvara OR bhuteshwar OR "patala devi"'),
    at("Potrā-kuṇḍa", '"potra kunda" OR "potara kunda" OR "potara kund" OR "pavitra kunda"'),
    mathura("Śrī Kṛṣṇa Janma-sthāna", '"krsna janma sthana" OR "krsna janmasthana" OR "krsna janma bhumi" OR "krsna janmabhumi" OR "birthplace of krsna" OR "krsna\'s birthplace" OR "kesava deva" OR kesavadeva OR "adi kesava" OR "kamsa\'s prison"'),
    mathura("Jñāna-vāpī", '"jnana vapi" OR "jnana bavadi" OR "gyan vapi"'),
    mathura("Mahāvidyā-devī", "mahavidya OR ambikavana"),
    mathura("Sarasvatī-kuṇḍa (Mathurā)", '"sarasvati kunda" OR "camunda devi" OR camunda'),
    mathura("Rajaka-badha-ṭīlā", "rajaka OR washerman"),
    mathura("Gokarṇa Mahādeva (Mathurā)", "gokarna OR gokarnesvara"),
    mathura("Ambarīṣa-ṭīlā", '"ambarisa tila" OR "ambarisa maharaja" OR "maharaja ambarisa" tila OR yamuna'),
    mathura("Cakra-tīrtha (Mathurā)", '"cakra tirtha"'),
    mathura("Kṛṣṇa-gaṅgā-ghāṭa: Sarasvatī-patana-tīrtha", '"krsna ganga" OR "sarasvati patana"'),
    mathura("Gau-ghāṭa: Soma-tīrtha (Mathurā)", '"gau ghata" OR "soma tirtha" OR "go ghata"'),
    mathura("Kaṁsa-kilā", '"kamsa kila" OR "kamsa\'s fort" OR "fort of kamsa" OR "kamsa\'s palace"'),
    mathura("Svāmī-ghāṭa: Vasudeva-ghāṭa (Mathurā)", '"svami ghata" OR "vasudeva ghata" OR "samyamana tirtha" OR "swami ghat"'),
    mathura("Asi-kuṇḍa and Nava-tīrtha", '"asi kunda" OR asikunda OR "nava tirtha" OR manikarnika'),
    mathura("Gatāśrama-Nārāyaṇa", 'gatasrama OR "gata srama" OR carcika', true),
    mathura("Sapta-sāmudrī-kūpa", '"sapta samudri" OR "sapta samudra" OR "sapta samudrika"', true),
    mathura("Dīrgha-Viṣṇu (Mathurā)", '"dirgha visnu"', true),
    mathura("Mathurā-devī", '"mathura devi"', true),
    mathura("Padmanābha (Mathurā)", 'padmanabhaji OR "padmanabha temple" OR "temple of padmanabha" OR "temple of sri padmanabha"', true),
    mathura("Ādi-varāha and Śveta-varāha (Mathurā)", '"adi varaha" OR "sveta varaha" OR "krsna varaha" temple OR mandira OR deity OR deities', true),
    mathura("Dvārakādhīśa (Mathurā)", '"dvarakadhisa temple" OR "dvarakadhisa mandira" OR "temple of dvarakadhisa" OR "temple of sri dvarakadhisa" OR "dvarakadisa temple" OR "dvarakadisa mandira" OR "dwarkadhish temple"', true),
  ],
  // (the streets of OpenStreetMap that the map of the book follows; bends of less than four metres left out)
  path:
    "27.50571,77.68555 27.50460,77.68663 27.50044,77.69162 27.49959,77.69232 27.49839,77.69372 27.49911,77.69294 " +
    "27.49917,77.69277 27.49978,77.69219 27.49896,77.69238 27.49883,77.69201 27.49903,77.69166 27.49853,77.69170 " +
    "27.49729,77.69262 27.49736,77.69138 27.49755,77.69056 27.49739,77.69054 27.49663,77.68947 27.49661,77.68805 " +
    "27.49615,77.68735 27.49643,77.68571 27.49605,77.68556 27.49621,77.68453 27.49646,77.68453 27.49643,77.68344 " +
    "27.49660,77.68215 27.49672,77.68213 27.49678,77.68174 27.49722,77.68112 27.49740,77.68032 27.49712,77.68023 " +
    "27.49730,77.67977 27.49613,77.67912 27.49656,77.67803 27.49626,77.67759 27.49637,77.67731 27.49537,77.67672 " +
    "27.49473,77.67582 27.49400,77.67517 27.49478,77.67440 27.49491,77.67444 27.49562,77.67377 27.49458,77.67159 " +
    "27.49628,77.67051 27.49662,77.66790 27.49682,77.66750 27.49743,77.66696 27.49767,77.66697 27.49777,77.66708 " +
    "27.49815,77.66700 27.49942,77.66780 27.49932,77.66795 27.49972,77.66826 27.49973,77.66851 27.49998,77.66862 " +
    "27.49994,77.66900 27.50022,77.66936 27.50113,77.66966 27.50136,77.66886 27.50240,77.66935 27.50323,77.66796 " +
    "27.50407,77.66820 27.50396,77.66972 27.50407,77.66820 27.50442,77.66824 27.50476,77.66737 27.50520,77.66726 " +
    "27.50676,77.66732 27.50723,77.66753 27.50801,77.66758 27.50869,77.66782 27.50917,77.66800 27.50923,77.66831 " +
    "27.50936,77.66833 27.50984,77.66716 27.50999,77.66641 27.51197,77.66683 27.51228,77.66721 27.51283,77.66714 " +
    "27.51341,77.66723 27.51328,77.66780 27.51322,77.67078 27.51328,77.67086 27.51320,77.67231 27.51221,77.67295 " +
    "27.51463,77.67421 27.51591,77.67337 27.51591,77.67420 27.51538,77.67594 27.51457,77.67588 27.51425,77.67599 " +
    "27.51366,77.67637 27.51315,77.67690 27.51267,77.67709 27.51191,77.67778 27.51181,77.67768 27.51155,77.67776 " +
    "27.51030,77.67951 27.51063,77.67988 27.51058,77.68013 27.50949,77.68122 27.50907,77.68194 27.50889,77.68192 " +
    "27.50718,77.68378 27.50689,77.68399 27.50571,77.68555",
};

const NANDAGRAMA_WORDS = "nandagrama OR nandagaon OR nandgaon OR nandagram OR nandisvara";
/** (a name that is also of someone or something else: only where Nandagrāma is said too) */
const nanda = (place: string, find: string, off?: true): StopRule => at(place, `${NANDAGRAMA_WORDS} ${find}`, off);

/** The round of Nandagāon (30-12-2026), in the order of the book: down from the house of Nanda to the south, by the west to Caraṇa-pahāḍī, by the
 *  north to Pāvana-sarovara and back by the east. The ponds and groves away from it go after the stop from which one goes to them. */
export const NANDAGRAMA: ParikramaRule = {
  key: "nandagrama",
  group: "short",
  cover: "Nandagrāma",
  miles: 4,
  source: "Śrī Vraja-maṇḍala Parikramā, p. 357–399",
  credit: "© OpenStreetMap contributors",
  // («Nandgram Dhām» is the name of a site)
  says: /nanda? ?g(?:r?am|a[ou]n)(?! ?dh)|nandis[hvw]|pav[ae]na? ?sar|t[ei]r ?kadam|uddhava? ?ky/,
  words: NANDAGRAMA_WORDS,
  stops: [
    at("Nandagrāma", NANDAGRAMA_WORDS),
    nanda("Dadhi-manthana-sthala (Nandagrāma)", '"dadhi manthana" OR "yoghurt pot" OR "yogurt pot" OR "churning yogurt" OR "churning yoghurt" OR "churned yogurt"'),
    at("Nanda-kuṇḍa and Nanda-baiṭhaka (Nandagrāma)", '"nanda kunda" OR "nanda baithaka" OR "nanda baithak"'),
    at("Yaśodā-kuṇḍa (Nandagrāma)", '"yasoda kunda"'),
    at("Hāū-bilāū", '"hau bilau" OR haubilau OR haua OR hobgoblin yasoda OR yasodamayi'),
    at("Madhusūdana-kuṇḍa (Nandagrāma)", '"madhusudana kunda"'),
    at("Pānīhārī-kuṇḍa", '"panihari kunda" OR panihari OR "panaghata kunda"'),
    nanda("Caraṇa-pahāḍī (Nandagrāma)", '"carana pahadi" OR "carana pahari" OR "charan pahari"'),
    nanda("Vṛndā-kuṇḍa and Vṛndā-devī’s kuñja", '"vrnda kunda" OR "vrinda kund" OR "vrnda devi" OR "vrndadevi"', true),
    at("Pāvana-sarovara", '"pavana sarovara" OR "pavana sarovar" OR "pavan sarovar" OR "pavana kunda"'),
    at("Sanātana Gosvāmī’s bhajana-kuṭī (Pāvana-sarovara)", '"pavana sarovara" OR "pavana sarovar" OR "pavan sarovar" OR "pavana kunda" "sanatana gosvami"'),
    at("Taḍāga-tīrtha (Nandagrāma)", '"tadaga tirtha" OR khunnahara OR "dhovani kunda" OR "parjanya" sons OR son narada', true),
    at("Motī-kuṇḍa", '"moti kunda" OR "moti kund" OR "mukta kunda" OR "field of pearls" OR "sowed pearls" OR "planted pearls"', true),
    at("Phulvārī-kuṇḍa and Sāhasī-kuṇḍa", 'phulvari OR phulavari OR "sahasi kunda" OR "sarasi kunda" OR "vilasa vata"', true),
    at("Ṭer-kadamba", '"ter kadamba" OR terkadamba OR "ter kadamb" OR "tera kadamba" OR "teri kadamba"', true),
    at("Rūpa Gosvāmī’s bhajana-kuṭī (Ṭer-kadamba)", '"ter kadamba" OR terkadamba OR "ter kadamb" OR "tera kadamba" OR "teri kadamba" "rupa gosvami"', true),
    at("Nanda-bāga", '"nanda baga" OR "nanda bagh" OR "nanda bagica"', true),
    at("Āśeśvara Mahādeva", "asesvara OR asisesvara OR ashisheshwar OR asheshwar", true),
    at("Jogiyā-sthala", '"jogiya sthala" OR "alakha niranjana" OR "alakh niranjan" OR "alakha niranjan"', true),
    at("Chācha-kuṇḍa", '"chacha kunda" OR "chach kunda" OR "chachiya kunda" OR jhagadaki'),
    nanda("Kṛṣṇa-kuṇḍa (Nandagrāma)", '"krsna kunda"'),
    nanda("Sūrya-kuṇḍa (Nandagrāma)", '"surya kunda"'),
    nanda("Lalitā-kuṇḍa (Nandagrāma)", '"lalita kunda"', true),
    at("Uddhava-kyārī", '"uddhava kyari" OR "uddhava kiyari" OR "uddhava kiari" OR "kadamba kyari"', true),
    nanda("Paurṇamāsī’s cave (Nandagrāma)", "paurnamasi OR purnamasi cave OR gupha OR hut OR cottage OR kutira OR kunda OR domanavana", true),
  ],
  // (the roads and paths of OpenStreetMap that the map of the book follows; bends of less than four metres left out)
  path:
    "27.71120,77.38565 27.71068,77.38551 27.71004,77.38552 27.70887,77.38590 27.70877,77.38554 27.70872,77.38480 " +
    "27.70582,77.38506 27.70604,77.38396 27.70602,77.38349 27.70525,77.38191 27.70528,77.38155 27.70607,77.38052 " +
    "27.70598,77.38026 27.70651,77.37947 27.70749,77.37846 27.70751,77.37823 27.70777,77.37755 27.70781,77.37738 " +
    "27.70773,77.37710 27.70737,77.37647 27.70742,77.37594 27.70717,77.37513 27.70715,77.37487 27.71338,77.38087 " +
    "27.71368,77.38137 27.71436,77.38340 27.71456,77.38377 27.71620,77.38560 27.71583,77.38583 27.71345,77.38784 " +
    "27.71283,77.38827 27.71209,77.38857 27.71213,77.38898 27.71209,77.38857 27.70919,77.38941 27.70534,77.38856 " +
    "27.70582,77.38506 27.70872,77.38480 27.70877,77.38554 27.70887,77.38590 27.71004,77.38552 27.71068,77.38551 " +
    "27.71120,77.38565",
};

const BHANDIRA = 'bhandiravana OR bhandiravata OR bhandirvan OR bhandirvat OR "bhandira vana" OR "bhandira vata"';
/** (a name that is also of a place somewhere else: only where Bhāṇḍīravana is said too) */
const bhandira = (place: string, find: string, off?: true): StopRule => at(place, `${BHANDIRA} ${find}`, off);

/** The round of Bhāṇḍīravana (30-12-2026): the banyan and the temples beside it, and the grove of the other Vaṁśīvaṭa, past the village. One
 *  comes back by the same way. */
export const BHANDIRAVANA: ParikramaRule = {
  key: "bhandiravana",
  group: "short",
  cover: "Bhāṇḍīravana",
  source: "Śrī Vraja-maṇḍala Parikramā, p. 478–485",
  credit: "© OpenStreetMap contributors",
  says: /bh?andir/,
  words: BHANDIRA,
  stops: [
    at("Bhāṇḍīravana", BHANDIRA),
    bhandira("Bhāṇḍīra-bihārī Temple (Bhāṇḍīravana)", 'marriage OR married OR wedding OR gandharva OR "bhandira bihari"'),
    bhandira("Veṇu-kūpa (Bhāṇḍīravana)", '"venu kupa" OR venukupa OR vatsasura well OR kupa OR tirthas'),
    bhandira("Baladeva Temple (Bhāṇḍīravana)", "baladeva OR dauji OR balarama temple OR mandira OR pralamba OR pralambasura"),
    at("Chāherī", '"chaheri" OR "chaheri gaon" OR bijauli'),
    bhandira("Vaṁśīvaṭa and the temple of Śrīdāma (Bhāṇḍīravana)", 'vamsivata OR "vamsi vata" OR sridama'),
    bhandira("Śyāma-talaiyā (Bhāṇḍīravana)", '"syama talaiya"'),
    at("Muñjāṭavī", 'munjatavi OR munjavana OR "munja forest" OR isikatavi OR agiyara', true),
  ],
  // (its road in OpenStreetMap; the lane from the village to the grove, which is not there, from the satellite)
  path:
    "27.65589,77.70690 27.65571,77.70706 27.65547,77.70725 27.65415,77.70881 27.65383,77.70901 27.65252,77.70960 " +
    "27.65237,77.70979 27.65172,77.71078 27.65155,77.71090 27.65151,77.71085 27.65139,77.71074 27.65121,77.71067 " +
    "27.65100,77.71062 27.65083,77.71051 27.65070,77.71043 27.65081,77.70993 27.65090,77.70956 27.65097,77.70924 " +
    "27.65107,77.70900 27.65117,77.70873 27.65129,77.70841 27.65134,77.70811 27.65129,77.70755 27.65137,77.70743 " +
    "27.65148,77.70721 27.65153,77.70694 27.65146,77.70673 27.65149,77.70638 27.65146,77.70673 27.65153,77.70694 " +
    "27.65148,77.70721 27.65137,77.70743 27.65129,77.70755 27.65134,77.70811 27.65129,77.70841 27.65117,77.70873 " +
    "27.65107,77.70900 27.65097,77.70924 27.65090,77.70956 27.65081,77.70993 27.65070,77.71043 27.65083,77.71051 " +
    "27.65100,77.71062 27.65121,77.71067 27.65139,77.71074 27.65151,77.71085 27.65155,77.71090 27.65172,77.71078 " +
    "27.65237,77.70979 27.65252,77.70960 27.65383,77.70901 27.65415,77.70881 27.65547,77.70725 27.65571,77.70706 " +
    "27.65589,77.70690",
};

const LUTA = '"carana pahadi" OR "carana pahari" OR "charan pahari" OR "charan pahadi"';

const VARSANA_WORDS = "varsana OR barsana OR varshana OR vrsabhanupura";
/** (a name that is also of a place somewhere else: only where Varṣāṇā is said too) */
const varsana = (place: string, find: string, off?: true): StopRule => at(place, `${VARSANA_WORDS} ${find}`, off);

/** The round of Varṣāṇā (31-12-2026), as in the map of the book: from the village to the kuṇḍas of the east, south to Sāṅkarī-khor and Cikasaulī, by
 *  Gahvaravana up to the hill, along it from peak to peak to Śrījī, and down to Pīlī-pokharā. */
export const VARSANA: ParikramaRule = {
  key: "varsana",
  group: "short",
  cover: "Varṣāṇā",
  miles: 4,
  source: "Śrī Vraja-maṇḍala Parikramā, p. 315–340",
  credit: "© OpenStreetMap contributors",
  says: /[vb]ar[sh]+ana|gah?[vb]ar? ?[vb]an|s[ae][nk]+[ai]ri ?kh|mayura? ?kuti|mor ?kuti|dana? ?gad?r?h|mana? ?gad?r?h/,
  words: VARSANA_WORDS,
  stops: [
    at("Varṣāṇā", VARSANA_WORDS),
    at("Vṛṣabhānu-kuṇḍa", '"vrsabhanu kunda" OR "vrishabhanu kund" OR "vrsabhanu kund" OR "bhanokhara" OR "bhanu kunda"'),
    varsana("Kīrtidā-kuṇḍa (Varṣāṇā)", '"kirtida kunda" OR "kirtida kund" OR "kirti sarovara" OR "kirti kunda"'),
    varsana("Vrajeśvara Mahādeva (Varṣāṇā)", '"vrajesvara mahadeva" OR "vrajesvara siva" OR "brajeshwar mahadev"'),
    at("Sāṅkarī-khor", '"sankari khor" OR "sankari khora" OR "sankari khol" OR "sakari khor" OR "sankiri khora"'),
    at("Vilāsa-garh (Varṣāṇā)", '"vilasa garh" OR "vilasa gadh" OR "vilas garh" OR "vilasa mandira"', true),
    at("Cikasaulī (Varṣāṇā)", "cikasauli OR ciksauli OR chiksauli"),
    varsana("Dohanī-kuṇḍa (Varṣāṇā)", '"dohani kunda" OR "dohni kunda" OR "dohani kund" OR "dohni kund"'),
    at("Gahvaravana (Varṣāṇā)", 'gahvaravana OR gahvarvana OR gahvaravan OR gahavaravana OR gahvarvan OR "gahvara vana"'),
    at("Mayūra-kuṭī", '"mayura kuti" OR "mayura kutir" OR "mor kuti" OR "mor kutir" OR "mora kuti"'),
    at("Māna-garh", '"mana garh" OR "mana gadh" OR "man garh" OR "mana mandira" OR "man mandir"'),
    at("Dāna-garh", '"dana garh" OR "dana gadh" OR "dan garh" OR "dana mandira"'),
    varsana("Kuśala-bihārī, the Jaipur Temple (Varṣāṇā)", '"jaipur temple" OR "jaipura temple" OR "jaipur mandir" OR "kusala bihari" OR "kushal bihari"'),
    at("Śrījī Temple (Varṣāṇā)", '"sriji temple" OR "sriji mandira" OR "sriji mandir" OR ladliji OR ladiliji OR "narayana bhatta" varsana OR barsana OR varshana'),
    at("Pīlī-pokharā", '"pili pokhara" OR "pila pokhara" OR "piri pokhara" OR "priya kunda"'),
    varsana("Muktā-kuṇḍa (Varṣāṇā)", '"mukta kunda" OR "ratna kunda"', true),
  ],
  // (the streets and paths of OpenStreetMap that the map of the book follows)
  path:
    "27.64902,77.37534 27.64887,77.37559 27.64901,77.37668 27.64897,77.37857 27.64881,77.37937 27.64883,77.37966 " +
    "27.64881,77.37937 27.64897,77.37857 27.64901,77.37668 27.64887,77.37559 27.64773,77.37486 27.64708,77.37452 " +
    "27.64681,77.37404 27.64633,77.37338 27.64622,77.37300 27.64576,77.37201 27.64544,77.37165 27.64531,77.37086 " +
    "27.64507,77.37019 27.64491,77.37009 27.64447,77.37006 27.64403,77.36984 27.64388,77.36983 27.64354,77.36965 " +
    "27.64331,77.36940 27.64290,77.36916 27.64147,77.36902 27.64118,77.36885 27.64105,77.36865 27.64118,77.36885 " +
    "27.64147,77.36902 27.64274,77.36913 27.64268,77.36843 27.64257,77.36810 27.64259,77.36765 27.64269,77.36759 " +
    "27.64343,77.36801 27.64371,77.36795 27.64378,77.36780 27.64403,77.36787 27.64378,77.36780 27.64371,77.36795 " +
    "27.64343,77.36801 27.64269,77.36759 27.64302,77.36748 27.64306,77.36731 27.64319,77.36731 27.64325,77.36702 " +
    "27.64355,77.36637 27.64340,77.36583 27.64403,77.36639 27.64495,77.36749 27.64581,77.36826 27.64603,77.36860 " +
    "27.64612,77.36900 27.64621,77.36914 27.64671,77.36970 27.64655,77.37001 27.64681,77.37021 27.64680,77.37059 " +
    "27.64728,77.37074 27.64748,77.37102 27.64791,77.37122 27.64860,77.37182 27.64905,77.37203 27.64951,77.37245 " +
    "27.64998,77.37273 27.64993,77.37291 27.64998,77.37273 27.64951,77.37245 27.64905,77.37203 27.64860,77.37182 " +
    "27.64791,77.37122 27.64748,77.37102 27.64751,77.37127 27.64746,77.37134 27.64703,77.37117 27.64697,77.37122 " +
    "27.64742,77.37182 27.64809,77.37245 27.64813,77.37256 27.64787,77.37303 27.64789,77.37337 27.64797,77.37360 " +
    "27.64782,77.37380 27.64879,77.37478 27.64894,77.37500 27.64902,77.37534 27.64934,77.37543 27.65038,77.37551 " +
    "27.65082,77.37502 27.65106,77.37495 27.65119,77.37474 27.65193,77.37517 27.65242,77.37551 27.65241,77.37560 " +
    "27.65276,77.37572 27.65310,77.37616 27.65329,77.37608 27.65310,77.37616 27.65276,77.37572 27.65241,77.37560 " +
    "27.65242,77.37551 27.65193,77.37517 27.65119,77.37474 27.65106,77.37495 27.65082,77.37502 27.65038,77.37551 " +
    "27.64934,77.37543 27.64902,77.37534",
};

const KAMYAVANA_WORDS = "kamyavana OR kamyavan OR kaman";
/** (a name that is also of a place somewhere else: only where Kāmyavana is said too) */
const kamya = (place: string, find: string, off?: true): StopRule => at(place, `${KAMYAVANA_WORDS} ${find}`, off);

/** The round of Kāmyavana (31-12-2026). The book says that it begins at Vimala-kuṇḍa and tells of each place, but not the way nor their order: here
 *  they are as the roads join them, by the south to Caraṇa-pahāḍī, by the west to Bhojana-thālī, and back through the town. */
export const KAMYAVANA: ParikramaRule = {
  key: "kamyavana",
  group: "short",
  of: "Kāmyavana",
  cover: "Vimala-kuṇḍa",
  miles: 14,
  source: "Śrī Vraja-maṇḍala Parikramā, p. 273–290",
  byRoad: true,
  credit: "© OpenStreetMap contributors",
  says: /kam[iy]+a? ?van|vimala? ?kun|bhojan[^/]{0,3}(?:thal|sthal)|kamesh?[vw]ar/,
  words: KAMYAVANA_WORDS,
  stops: [
    at("Vimala-kuṇḍa", '"vimala kunda" OR "vimala kund" OR "vimal kund"'),
    at("Manokāmanā-kuṇḍa and Kāma-sarovara (Kāmyavana)", '"manokamana kunda" OR "manokamna kund" OR "kama sarovara" OR "gopika ramana"'),
    kamya("Yaśodā-kuṇḍa (Kāmyavana)", '"yasoda kunda" OR "yashoda kund"'),
    kamya("Setubandha-sarovara (Kāmyavana)", '"setubandha" OR "setubandh" OR "lanka kunda" OR "lanka kund" OR "ramesvara"'),
    kamya("Gayā-kuṇḍa (Kāmyavana)", '"gaya kunda" OR "gaya kund" OR "agasta ghata" OR "agasta kunda"'),
    kamya("Caraṇa-pahāḍī (Kāmyavana)", LUTA),
    at("Luk-lukī-kuṇḍa (Kāmyavana)", '"luk luki" OR "lukluki" OR "luka luki" OR "luk luk" OR "lukaluki"'),
    kamya("Vihvala-kuṇḍa and the ponds of the five sakhās (Kāmyavana)", '"vihvala kunda" OR "vihval kund" OR "rangila kunda" OR "chabila kunda"'),
    kamya("Yaśodharā-kuṇḍa (Kāmyavana)", '"yasodhara kunda" OR "ghosarani kunda" OR ghosarani'),
    kamya("Prabodhānanda Sarasvatī’s bhajana-sthalī (Kāmyavana)", '"prabodhananda sarasvati" OR prabodhananda'),
    at("Phisalanī-śilā and Vyomāsura’s cave (Kāmyavana)", 'vyomasura OR "phisalani sila" OR "pichala pahadi" OR "medhavi muni"'),
    at("Bhojana-thālī", '"bhojana thali" OR "bhojan thali" OR "bhojana sthali"'),
    kamya("Caurāsī-khambā (Kāmyavana)", '"caurasi khamba" OR "chaurasi khamba" OR "eighty four pillars" OR "84 pillars"'),
    kamya("Vṛndā-devī and Govindadeva Temple (Kāmyavana)", '"vrnda devi" OR "vrinda devi" OR govindadeva'),
    at("Kāmeśvara Mahādeva", "kamesvara OR kameshvara OR kameshwar"),
    kamya("Dharma-kuṇḍa", '"dharma kunda" OR "dharma kund" OR "dharma kupa" OR yudhisthira'),
    kamya("Prayāga-kuṇḍa, Dvārakā-kuṇḍa and Nārada-kuṇḍa (Kāmyavana)", '"prayaga kunda" OR "puskara kunda" OR "dvaraka kunda" OR "narada kunda"', true),
  ],
  // (the roads and paths of OpenStreetMap; that from the hill to Kalāvatā and that of Bhojana-thālī, which are not there, from the satellite)
  path:
    "27.64256,77.27399 27.64249,77.27374 27.64160,77.27296 27.64092,77.27206 27.64097,77.27187 27.64161,77.27141 " +
    "27.64166,77.27128 27.64158,77.27021 27.64184,77.26936 27.64281,77.27004 27.64335,77.27008 27.64392,77.26974 " +
    "27.64616,77.26884 27.64647,77.26861 27.64712,77.26848 27.64711,77.26779 27.64776,77.26243 27.64808,77.26170 " +
    "27.64760,77.26142 27.64808,77.26170 27.64910,77.25934 27.64942,77.25901 27.65018,77.25850 27.65030,77.25831 " +
    "27.65036,77.25795 27.65039,77.25720 27.65023,77.25274 27.65030,77.25045 27.65037,77.24980 27.65106,77.24787 " +
    "27.65180,77.24413 27.65166,77.24383 27.65079,77.24316 27.64896,77.24149 27.64748,77.23942 27.64686,77.23925 " +
    "27.64658,77.23934 27.64634,77.23923 27.64608,77.23952 27.64580,77.23953 27.64551,77.23970 27.64449,77.23994 " +
    "27.64415,77.24022 27.64335,77.24069 27.64328,77.24081 27.64284,77.24110 27.64282,77.24137 27.64287,77.24141 " +
    "27.64268,77.24166 27.64581,77.24371 27.64696,77.24436 27.64843,77.24454 27.65169,77.24480 27.65173,77.24459 " +
    "27.65165,77.24435 27.65364,77.24503 27.65674,77.24588 27.65877,77.24706 27.66105,77.24814 27.66305,77.24917 " +
    "27.66723,77.24953 27.66856,77.25007 27.67018,77.25125 27.67094,77.25232 27.67151,77.25372 27.67316,77.26037 " +
    "27.67378,77.26205 27.67513,77.26184 27.67558,77.26164 27.67490,77.26190 27.67545,77.26234 27.67659,77.26261 " +
    "27.67797,77.26330 27.67778,77.26357 27.67697,77.26411 27.67583,77.26465 27.67512,77.26488 27.67526,77.26513 " +
    "27.67581,77.26534 27.67591,77.26599 27.67550,77.26647 27.67521,77.26825 27.67508,77.26843 27.66755,77.26975 " +
    "27.66452,77.26994 27.66353,77.26962 27.66278,77.26951 27.66139,77.26944 27.66109,77.26913 27.66098,77.26912 " +
    "27.66053,77.26953 27.66028,77.26964 27.65948,77.26942 27.65870,77.26934 27.65784,77.26969 27.65761,77.27013 " +
    "27.65725,77.26977 27.65528,77.26881 27.65536,77.26852 27.65439,77.26819 27.65413,77.26822 27.65333,77.26868 " +
    "27.65276,77.26874 27.65279,77.26887 27.65268,77.26854 27.65276,77.26793 27.65269,77.26788 27.65271,77.26776 " +
    "27.65228,77.26762 27.65214,77.26750 27.65204,77.26728 27.65191,77.26718 27.65202,77.26706 27.65188,77.26703 " +
    "27.65163,77.26711 27.65112,77.26687 27.65132,77.26616 27.65112,77.26687 27.65071,77.26787 27.65060,77.26804 " +
    "27.65009,77.26826 27.65018,77.27343 27.64961,77.27340 27.64956,77.27400 27.64921,77.27559 27.64956,77.27400 " +
    "27.64961,77.27340 27.64940,77.27345 27.64878,77.27332 27.64869,77.27293 27.64864,77.27289 27.64852,77.27323 " +
    "27.64840,77.27329 27.64821,77.27382 27.64769,77.27436 27.64693,77.27494 27.64655,77.27486 27.64585,77.27525 " +
    "27.64551,77.27520 27.64486,77.27485 27.64444,77.27499 27.64387,77.27445 27.64360,77.27448 27.64347,77.27420 " +
    "27.64307,77.27391 27.64274,77.27376 27.64251,77.27387 27.64256,77.27399",
};

const VRAJA_ROUNDS = [VRNDAVANA, GOVARDHANA, NANDAGRAMA, VARSANA, KAMYAVANA, BHANDIRAVANA];
/** (a stop of one of the short rounds, looked for as there) */
const same = (...places: string[]) => places.map((place) => at(place, VRAJA_ROUNDS.flatMap((r) => r.stops).find((s) => s.place === place)!.find));

/** The great round of Vraja (30-12-2026), by days: those of the programme of Kārtika 2009 that Whisper keeps, with its order. The days of
 *  rest, of festival or of hari-kathā only are not here. Until the 16th of October the party set out from Vṛndāvana, and from then on from
 *  the Giridhārī Gauḍīya Maṭha of Govardhana. Of a day that is a short round, its stops are in that round. (Two names of the programme are
 *  not in the book: «Nandakhirak» and «Dohni kunda» by Śyāma-ḍhāka.) */
export const VRAJA: ParikramaRule = {
  key: "vraja",
  group: "long",
  cover: "Mānasī-gaṅgā",
  source: "Śrī Vraja-maṇḍala Parikramā, 2009 (Kārtika)",
  credit: "© OpenStreetMap contributors",
  says: /(?:vraja?|braja?) ?(?:mandal|pari[kl]r)|kartik[^/]*parik|bah[ua]l[ua]?van|madhu ?van|tala? ?van|kumud|bh?adra ?van|loh[ae]?van|raval|brahman?da ?gh|b[ea]l[ae]?van|bilva ?van|mana? ?sarov|khadir|kokil|[jy]avat|khelan|kam[iy]+a? ?van|[vb]ar[sh]+ana|u[nc]+ha?ga|surya ?kun|candra ?sarov|prema? ?sarov|sanket|akrura? ?gh|rama? ?ghat|vihara?van|khayaro/,
  words: '"vraja mandala" OR "braja mandala" OR "vraja parikrama" OR "vraj mandal"',
  moves: true,
  days: [
    { name: "Durvāsā’s āśrama", date: "2009-10-02" },
    { name: "Keśī-ghāṭa", date: "2009-10-04", says: "saṅkalpa · Śarat-pūrṇimā" },
    { name: "Kāliya-daha · Madana-mohana", date: "2009-10-05" },
    { name: "Seva-kuñja · Śṛṅgāravaṭa", date: "2009-10-06" },
    { name: "Bilvavana", date: "2009-10-07" },
    { name: "Nidhuvana · Rādhā-ramaṇa", date: "2009-10-08" },
    { name: "Madhuvana · Bhāṇḍīravana", date: "2009-10-09", bus: true, round: "bhandiravana" },
    { name: "Vaṁśīvaṭa · Govindajī", date: "2009-10-10" },
    { name: "Gokula-Mahāvana · Dāūjī", date: "2009-10-11", bus: true },
    { name: "Khelanvana · Vatsavana", date: "2009-10-13", bus: true },
    { name: "Vṛndāvana", date: "2009-10-14", says: "parikramā · Ekādaśī", round: "vrndavana" },
    { name: "Bhātarola · Akrūra-ghāṭa", date: "2009-10-15" },
    { name: "Vṛndāvana → Govardhana", date: "2009-10-16", bus: true },
    { name: "Govardhana", date: "2009-10-17", says: "parikramā", round: "govardhana" },
    { name: "Rādhā-kuṇḍa", date: "2009-10-19", says: "parikramā · Govardhana-pūjā", round: "radha-kunda" },
    { name: "Mānasī-gaṅgā", date: "2009-10-20" },
    { name: "Gvāla-pokharā · Nārada-kuṇḍa", date: "2009-10-23" },
    { name: "Kāmyavana", date: "2009-10-24", bus: true, round: "kamyavana" },
    { name: "Śyāma-ḍhāka", date: "2009-10-25" },
    { name: "Nandagrāma", date: "2009-10-26", bus: true, says: "Gopāṣṭamī", round: "nandagrama" },
    { name: "Khadiravana · Jāvaṭa", date: "2009-10-28", bus: true },
    { name: "Varṣāṇā", date: "2009-10-31", bus: true, round: "varsana" },
  ],
  stops: [
    ...same("Gopīnātha Bhavana (Vṛndāvana)"),
    ...onDay(1, [at("Durvāsā’s āśrama (Mathurā)", 'durvasa asrama OR ashram OR asram OR tila OR "durvasa rsi" OR "durvasa muni"')]),
    ...onDay(2, same("Keśī-ghāṭa")),
    ...onDay(3, same("Kāliya-daha", "Prabodhānanda Sarasvatī’s bhajana-kuṭī and samādhi", "Sanātana Gosvāmī’s bhajana-kuṭī and samādhi (Vṛndāvana)", "Madana-mohana temple", "The four galīs: Dāna, Māna, Gumāna and Kuñja")),
    ...onDay(4, same("Seva-kuñja", "Rādhā-Dāmodara temple", "Imlītalā", "Śṛṅgāravaṭa")),
    ...onDay(5, [at("Bilvavana (Bel-vana)", 'bilvavana OR baelvana OR belvana OR belavana OR belvan OR "bel van"')]),
    ...onDay(6, same("Nidhuvana", "Rādhā-ramaṇa temple", "Gokulānanda temple", "Gopīnātha temple", "Śyāmasundara temple")),
    ...onDay(7, [
      at("Madhuvana", "madhuvana OR madhuvan OR madhuban"),
      at("Tālavana", "talavana OR talavan"),
      at("Kumudavana", "kumudavana OR kumudvana OR kumudavan OR kumudvan"),
      // (there is another one in the Himālaya, and it is named much more)
      at("Māna-sarovara (Vraja)", '"mana sarovara" OR "mana sarovar" OR "man sarovar" vraja OR braja OR radhika OR belvana OR baelvana OR bilvavana'),
      at("Māṭavana (Māṭa)", 'matavana OR mathavana OR "mata gaon" OR "matha grama"'),
      at("Bhadravana", 'bhadravana OR bhadravan OR "bhadra vana"'),
      ...same("Bhāṇḍīravana"),
    ]),
    ...onDay(8, same("Dhīra-samīra", "Vaṁśīvaṭa", "Gopīśvara Mahādeva", "Govindajī temple")),
    ...onDay(9, [
      at("Lohavana", 'lohavana OR lauhavana OR lohavan OR lauhavan OR "loha vana"'),
      at("Rāval", 'raval OR "rawal gram" OR "rawal gokul" OR "in ravel" OR "at ravel" OR "to ravel" OR "ravel india" -withdrawal'),
      at("Brahmāṇḍa-ghāṭa", '"brahmanda ghata" OR "brahmanda ghat"'),
      at("Mahāvana", "mahavana OR mahavan"),
      at("Gokula (Nanda-bhavana)", '"nanda bhavana" OR "nanda bhavan" gokula OR mahavana'),
      at("Dāūjī (Baladeva)", 'dauji OR "dau ji" OR daoji'),
    ]),
    ...onDay(10, [
      at("Khelanvana (Śergaḍh)", "khelanvana OR khelanavana OR khelanvan OR sergadh OR sergarh OR shergarh"),
      at("Rāma-ghāṭa", '"rama ghata" OR "rama ghat" OR "ram ghat"'),
      at("Vihāravana", "viharavana OR viharvana OR viharvan OR biharavana"),
      at("Cīra-ghāṭa (Siyāro)", '"cira ghata" OR "cira ghat" OR "chira ghata" OR "chir ghat" katyayani OR siyaro OR gopis'),
      at("Vatsavana (Basaī)", 'vatsavana OR bacchavana OR "vatsa vana" OR "brahma vimohana"'),
      at("Garuḍa-Govinda", '"garuda govinda" OR "garud govind" OR "garuda govind"'),
    ]),
    ...onDay(11, [at("Vṛndāvana", VRNDAVANA.words)]),
    ...onDay(12, [
      at("Bhātarola: Bhojana-sthala and Yajña-sthala", 'bhatrola OR bhatarola OR bhatrol OR bhatarol OR "yajna patnis" OR "yajna patni"'),
      at("Akrūra-ghāṭa", '"akrura ghata" OR "akrura ghat" OR "akrur ghat"'),
    ]),
    ...onDay(13, [
      at("Bahulāvana", 'bahulavana OR bahulavan OR "bahula vana"'),
      ...same("Paiṭhā-grāma", "Candra-sarovara (Paraśaulī)"),
      at("Giridhārī Gauḍīya Maṭha (Govardhana)", '"giridhari gaudiya matha" OR "giridhari gaudiya math" OR "giridhari matha" OR "giridhari math"'),
    ]),
    ...onDay(14, [at("Govardhana", GOVARDHANA.words)]),
    ...onDay(15, same("Rādhā-kuṇḍa", "Uddhava-kuṇḍa", "Kusuma-sarovara")),
    ...onDay(16, same("Harideva", "Brahma-kuṇḍa (Govardhana)", "Cakleśvara", "Mukhāravinda (Mānasī-gaṅgā)", "Sanātana Gosvāmī’s bhajana-kuṭī (Govardhana)")),
    ...onDay(17, same("Killola-kuṇḍa", "Gvāla-pokharā", "Śyāma-kuṭī", "Ratna-siṁhāsana", "Nārada-kuṇḍa")),
    ...onDay(18, [
      at("Gāṅṭholī and Gulāla-kuṇḍa", 'gantholi OR ganthuli OR gathuli OR "gulala kunda" OR "gulal kunda" OR "gulal kund"'),
      at("Ḍīg (Dīrghapura)", "dirghapura"),
      ...same("Bhojana-thālī", "Phisalanī-śilā and Vyomāsura’s cave (Kāmyavana)", "Vṛndā-devī and Govindadeva Temple (Kāmyavana)", "Kāmeśvara Mahādeva", "Vimala-kuṇḍa", "Caraṇa-pahāḍī (Kāmyavana)"),
    ]),
    ...onDay(19, same("Śyāma-ḍhāka")),
    ...onDay(20, [
      at("Prema-sarovara", '"prema sarovara" OR "prema sarovar" OR "prem sarovar"'),
      at("Saṅket", 'sanket OR "sanketa kunja" OR "sanketa vihari"'),
      ...same("Uddhava-kyārī", "Lalitā-kuṇḍa (Nandagrāma)", "Nandagrāma", "Ṭer-kadamba", "Āśeśvara Mahādeva", "Pāvana-sarovara", "Caraṇa-pahāḍī (Nandagrāma)"),
    ]),
    ...onDay(21, [
      at("Khadiravana (Khāyaro)", 'khadiravana OR khadiravan OR "khadira vana" OR khayaro'),
      at("Kokilāvana", 'kokilavana OR kokilavan OR "kokila vana"'),
      { ...at("Jāvaṭa", `javata OR javat OR ${["in", "at", "to", "from"].flatMap((w) => [`"${w} yavata"`, `"${w} yavat"`]).join(" OR ")}`), names: "yavat OR yavata" },
      at("Baiṭhana (Baḍī and Choṭī)", "baithana OR baithan"),
      at("Caraṇa-pahāḍī (Choṭī-baiṭhana)", `${LUTA} baithana OR baithan OR kokilavana OR javata OR "carana ganga"`),
    ]),
    ...onDay(22, [
      ...same("Sāṅkarī-khor", "Cikasaulī (Varṣāṇā)", "Gahvaravana (Varṣāṇā)", "Vilāsa-garh (Varṣāṇā)", "Māna-garh", "Dāna-garh", "Mayūra-kuṭī", "Śrījī Temple (Varṣāṇā)", "Varṣāṇā", "Pīlī-pokharā"),
      at("Ūñcagāṁv", 'uncagaon OR "unca gaon" OR unchagaon OR uncagrama OR uncagava OR uchagaon'),
      at("Sakhīgiri-parvata (Ūñcagāṁv)", 'sakhigiri OR "sakhi giri" OR "lalita vivaha"'),
      at("Sūrya-kuṇḍa (Choṭā Bharanā)", '"surya kunda" OR "surya kund" OR "suraj kund"'),
    ]),
  ],
  // (by the route service of OpenStreetMap; that of the days that are a short round is its own)
  path: Object.values({ ...VRAJA_PATHS, 11: VRNDAVANA.path as string, 14: GOVARDHANA.path as string }),
};

export const PARIKRAMAS = [VRNDAVANA, RADHA_KUNDA, GOVARDHANA, MATHURA, NANDAGRAMA, VARSANA, KAMYAVANA, BHANDIRAVANA, VRAJA, NAVADVIPA];

// ------------------------------------------------------------------ the path

/** the points of a path as it is kept: «27.52,77.49 27.51,77.48» */
export const pointsOf = (path: string): Point[] => path.split(" ").map((p) => p.split(",").map(Number) as Point);
/** the path of each day of a round (of a single day: one) */
export const pathsOf = (rule: ParikramaRule): Point[][] => [rule.path].flat().map(pointsOf);

/** kilometres from one point to another (near ones: as on a flat map) */
export const kmBetween = (a: Point, b: Point) => Math.hypot((a[0] - b[0]) * 111.2, (a[1] - b[1]) * 111.2 * Math.cos((((a[0] + b[0]) / 2) * Math.PI) / 180));
export const kmOf = (path: Point[]) => path.reduce((km, p, i) => (i ? km + kmBetween(path[i - 1], p) : 0), 0);

/** How far along the path each of these points is (km), one after another: where the path passes twice near one, the time that comes
 *  sooner after the one before it. (`BACK`: two places on both sides of the path may be told the other way round. A round of a few
 *  hundred metres has all its sides near: there, going back and going far count for more.) */
const BACK = 0.6;
export function kmAlong(path: Point[], points: Point[]): number[] {
  const at: number[] = [0];
  for (let i = 1; i < path.length; i++) at.push(at[i - 1] + kmBetween(path[i - 1], path[i]));
  const long = at[at.length - 1];
  const back = Math.min(BACK, long * 0.15), dear = 0.04 * Math.max(1, 5 / long);
  let far = 0;
  return points.map((p) => {
    const k = Math.cos((p[0] * Math.PI) / 180);
    let best = Infinity, km = far;
    for (let i = 1; i < path.length; i++) {
      if (at[i] < far - back) continue;
      const [a, b] = [path[i - 1], path[i]];
      const [bx, by, px, py] = [(b[1] - a[1]) * k, b[0] - a[0], (p[1] - a[1]) * k, p[0] - a[0]];
      const part = Math.min(1, Math.max(0, (px * bx + py * by) / (bx * bx + by * by || 1)));
      const here = at[i - 1] + part * (at[i] - at[i - 1]);
      const cost = Math.hypot(px - part * bx, py - part * by) * 111.2 + Math.abs(here - far) * dear;
      if (cost < best) [best, km] = [cost, here];
    }
    far = Math.max(far, km);
    return km;
  });
}

// ------------------------------------------------------------------ its stops

export interface Stop extends StopRule {
  /** its number (0: where it begins) */
  n: number;
  name: string;
  /** its tīrtha, if the library has it */
  at?: Place;
  point?: Point;
  /** its point is not sure: its tīrtha says «coordinates approximate» */
  about: boolean;
  /** how far along the path (of its day) */
  km?: number;
}

/** a name without what is said in brackets to tell it from others («Brahma-kuṇḍa (Govardhana)») */
const short = (name: string) => name.replace(/\s*\([^)]*\)/g, "").trim();

/** the tīrtha of a stop (a name with brackets is one of several that are called the same: that one or none) */
function tirthas(places: Place[]): (s: StopRule) => Place | undefined {
  const byName = new Map(places.map((p) => [p.name, p]));
  return (s) => byName.get(s.place) ?? (s.place.includes("(") ? undefined : placeCalled(s.place, places));
}

export interface RoundAt {
  rule: ParikramaRule;
  /** which of its stops it is (none: all of it goes round this one) */
  n?: number;
}
/** The rounds that pass by a tīrtha (31-12-2026: in «Tīrthas» one sees of it what is seen there). Its own is the first. */
export function roundsAt(place: Place, places: Place[]): RoundAt[] {
  const of = tirthas(places);
  const rounds = PARIKRAMAS.flatMap((rule): RoundAt[] => {
    if (rule.of === place.name) return [{ rule }];
    const n = rule.stops.findIndex((s) => of(s)?.id === place.id);
    return n < 0 ? [] : [{ rule, n }];
  });
  return rounds.sort((a, b) => Number(b.n === undefined) - Number(a.n === undefined));
}
/** a tīrtha as a stop, for what the library says of it: looked for as in its round, or by its names if it is in none */
export function asStop(place: Place, [r]: RoundAt[]): Stop {
  const rule: StopRule = !r ? { place: place.name, find: placeFind(place) } : r.n === undefined ? { place: place.name, find: r.rule.words } : r.rule.stops[r.n];
  return { ...rule, n: r?.n ?? 0, name: short(place.name), at: place, about: false };
}

export function stopsOf(rule: ParikramaRule, places: Place[]): Stop[] {
  const of = tirthas(places);
  const stops = rule.stops.map((s, n): Stop => {
    const at = of(s);
    return { ...s, n, at, name: short(at?.name ?? s.place), about: !!at && /approximate/i.test(at.location), point: at?.lat != null && at.lon != null ? [at.lat, at.lon] : undefined };
  });
  pathsOf(rule).forEach((path, i) => {
    const on = stops.filter((s) => s.point && !s.off && (!rule.days || s.day === i + 1));
    kmAlong(path, on.map((s) => s.point!)).forEach((km, k) => (on[k].km = km));
  });
  return stops;
}

// ------------------------------------------------------------------ what the library has about it

/** the recordings whose folder or file says it, and what says it in its title */
export const isAbout = (rule: ParikramaRule, x: Item) => x.type !== "song" && x.type !== "life" && x.kind !== "person" && x.kind !== "place" && rule.says.test(bare(`${x.title} ${"rel" in x.open ? x.open.rel : ""}`).replace(/[_-]/g, " "));

/** the things that name a stop, or whose text does (`texts`: where) */
export function matchesOf(stop: StopRule, items: Item[], texts: Map<string, InText> | null): Match[] {
  const all = matching(items, stop.find, texts);
  if (!stop.names) return all;
  const has = new Set(all.map((m) => m.item));
  return [...all, ...matching(items, stop.names, null).filter((m) => !has.has(m.item))];
}

/** a note written on a minute of a recording («Mark here») that names the stop */
export const marksIt = (stop: Stop, note: string) => {
  const said = textKeys(note);
  return !!stop.at && placeKeys(stop.at).some((k) => said.has(k));
};
