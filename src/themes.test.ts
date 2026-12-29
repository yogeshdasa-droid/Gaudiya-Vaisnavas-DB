import { describe, expect, it } from "vitest";
import type { SetItem, SetSection, Topics, VerseSet } from "./api";
import type { Item } from "./catalog";
import { dicts } from "./i18n";
import { allSongs } from "./songs";
import { aboutTheme, findTopics, GROUPS, indexOf, piecesOf, refsIn, songsOf, speaksOf, Theme, ThemeKey, THEMES, versesIn, versesOf } from "./themes";

const section = (ordinal: number, name: string, verses = 3, group = ""): SetSection => ({ ordinal, group, name, author: "", first: "", begins: "", verses });
const set = (doc: number, title: string, songs: boolean, parts: [string, SetSection[]][]): VerseSet => ({ doc, title, songs, verses: 0, parts: parts.map(([name, sections]) => ({ name, sections, verses: sections.reduce((n, s) => n + s.verses, 0) })) });
const theme = (k: ThemeKey) => THEMES.find((x) => x.key === k) as Theme;

const SLOK = set(1, "Śrī Ślokāmṛtam", false, [
  ["Chapter 1 – Guru-tattva", [section(4, "1) The Qualities and Qualifications of Śrī Guru", 29), section(11, "8) Dīkṣā – Divine Knowledge", 15)]],
  ["Chapter 5 – Nityānanda, Advaita, Gadādhara and Śiva tattvas", [section(42, "1) Nityānanda-tattva"), section(43, "2) Advaita-tattva"), section(44, "3) Gadādhara-tattva"), section(45, "4) Śiva tattva")]],
  ["Chapter 9 – Acintya-bhedābheda-tattva", [section(76, "", 32)]],
  ["Chapter 22A – Vipralambha-rasa-tattva", [section(154, "", 63)]],
  ["Chapter 22B – Sambhoga-rasa-tattva", [section(155, "", 20)]],
  ["Chapter 26 – Other Topics", [section(159, "1) Māyāvādism"), section(174, "14) The Holy Dhāma", 16)]],
]);
const KAN = set(2, "Gauḍīya Kaṇṭhahāra", false, [["Chapter 1 – Guru-tattva", [section(0, "", 60)]], ["Chapter 11 – Acintya-bhedābheda-tattva", [section(10, "", 9)]]]);
const SETS = [SLOK, set(3, "Śrī Gauḍīya-gīti-guccha", true, [
  ["Śrī Guru", [section(1, "Śrī Gurvāṣṭakam", 8, "Prayers for Mercy")]],
  ["Śrī Gaurāṅga", [section(2, "Śrī Śacī-tanayāṣṭakam", 8, "Śrī Gaura-tattva")]],
  ["Śrī Nāma-kīrtana", [section(3, "Hari Haraye Namaḥ Kṛṣṇa", 8, "Śrī Kṛṣṇa-nāma-kīrtana")]],
]), KAN, set(4, "Śaraṇāgati", true, [["Prayers", [section(5, "Mānasa deha geha", 4)]]])];

describe("the themes", () => {
  it("each one has its name in both languages, and a group", () => {
    expect(new Set(THEMES.map((x) => x.key)).size).toBe(THEMES.length);
    for (const x of THEMES) {
      expect(GROUPS).toContain(x.group);
      for (const l of ["es", "en"] as const) expect(dicts[l].themes.list[x.key]?.length, x.key).toBe(2);
    }
    expect(Object.keys(dicts.es.themes.list).length).toBe(THEMES.length);
  });
  it("no chapter of the two books is left out, and none is twice", () => {
    const slok = THEMES.flatMap((x) => x.slok), kan = THEMES.flatMap((x) => x.kan);
    expect(new Set(slok.map((c) => c.split("/")[0]))).toEqual(new Set([...Array.from({ length: 21 }, (_, i) => `${i + 1}`), "22A", "22B", "23", "24", "25", "26", "27"]));
    expect(new Set(slok).size).toBe(slok.length);
    expect([...kan].sort((a, b) => a - b)).toEqual(Array.from({ length: 19 }, (_, i) => i + 1));
  });
  it("the chapters of a theme, from the two books", () => {
    const names = (k: ThemeKey) => piecesOf(theme(k), SETS).map((p) => [p.set.doc, p.part.name.split(" – ")[0], p.sections.map((s) => s.ordinal)]);
    expect(names("guru")).toEqual([[1, "Chapter 1", [4, 11]], [2, "Chapter 1", [0]]]);
    expect(names("gadadhara")).toEqual([[1, "Chapter 5", [44, 45]]]);
    expect(names("separation").map((x) => x[1])).toEqual(["Chapter 22A", "Chapter 22B"]);
    // the section of the Dhāma is of its own theme, and not of the others too
    expect(names("dhama")).toEqual([[1, "Chapter 26", [174]]]);
    expect(names("others")).toEqual([[1, "Chapter 26", [159]]]);
    expect(versesIn(piecesOf(theme("guru"), SETS))).toBe(104);
  });
  it("the index: the sections with their topics, or the topics of a chapter that is not divided", () => {
    const topics: Topics[] = [
      { doc: 1, ordinal: 11, titles: [["", 1], ["What dīkṣā is", 2], ["In the Hari-bhakti-vilāsa:", 0], ["Without dīkṣā nothing is attained:", 12]] },
      { doc: 2, ordinal: 0, titles: [["One Must Accept a Guru", 2]] },
    ];
    const [slok, kan] = piecesOf(theme("guru"), SETS).map((p) => indexOf("guru", p, topics));
    expect(slok.map((x) => [x.n, x.name, x.verses])).toEqual([["1", "The Qualities and Qualifications of Śrī Guru", 29], ["8", "Dīkṣā – Divine Knowledge", 15]]);
    // (the title that has only other titles under it is not a place; the others keep their number among all)
    expect(slok[1].inside.map((x) => [x.name, x.spot.topic])).toEqual([["What dīkṣā is", 0], ["Without dīkṣā nothing is attained", 2]]);
    expect(kan.map((x) => [x.name, x.spot])).toEqual([["One Must Accept a Guru", { doc: 2, ordinal: 0, topic: 0 }]]);
    // looked for without signs, and half typed; what begins so, first
    expect(findTopics([...slok, ...kan], "diks").map((x) => x.name)).toEqual(["Dīkṣā – Divine Knowledge", "What dīkṣā is", "Without dīkṣā nothing is attained"]);
    expect(findTopics([...slok, ...kan], "accept guru").map((x) => x.name)).toEqual(["One Must Accept a Guru"]);
    expect(findTopics(slok, "  ")).toEqual([]);
  });
  it("the verses that a reference is of", () => {
    expect(versesOf("SB 11.3.21")).toEqual(["SB 11.3.21"]);
    expect(versesOf("BG 10.8-11")).toEqual(["BG 10.8", "BG 10.9", "BG 10.10", "BG 10.11"]);
    expect(versesOf("CC Ādi 1.45; SB 11.17.27")).toEqual(["CC Adi 1.45", "SB 11.17.27"]);
    expect(versesOf("Muṇḍaka Upaniṣad 1.2.12")).toEqual([]);
    const verse = (label: string, refs: string | null = null): SetItem => ({ kind: "verse", label, lines: "", refs, synonyms: null, translation: null, id: null });
    expect([...refsIn([verse("SB 11.3.21", "BG 4.34"), { kind: "note", text: "SB 1.1.1" }])]).toEqual(["SB 11.3.21", "BG 4.34"]);
  });
  it("which names speak of a theme", () => {
    const yes: [ThemeKey, string][] = [
      ["guru", "Śrī Guru-tattva"], ["guru", "The Importance of Dīkṣā"], ["nama", "Harināma Cintāmaṇi"], ["nama", "Śrī Śikṣāṣṭaka"], ["jiva", "Origin of the Jīva"], ["jiva", "Journey of the Soul"],
      ["krsna", "Janmāṣṭamī"], ["rasa", "Rāsa-līlā"], ["separation", "Bhramara-gīta"], ["sadhana", "The Glories of Ekādaśī"], ["prema", "Prema-pradīpa"], ["kinds", "Rāgānuga-bhakti"],
    ];
    const no: [ThemeKey, string][] = [
      ["guru", "Śrīla Gurudeva arrives in Badger"], ["jiva", "Śrīla Jīva Gosvāmī"], ["nama", "The Enchanting Flute"], ["rasa", "Ratha-yātrā"], ["gaura", "Caitanya-caritāmṛta, Madhya 8"], ["krsna", "Kṛṣṇa dāsa Kavirāja"], ["prema", "Prema Dāsa"],
    ];
    for (const [k, s] of yes) expect(speaksOf(theme(k), s), `${k}: ${s}`).toBe(true);
    for (const [k, s] of no) expect(speaksOf(theme(k), s), `${k}: ${s}`).toBe(false);
  });
  it("what there is of a theme: its name first, then one of its verses, then the texts that quote several", () => {
    const item = (key: string, title: string, x: Partial<Item> = {}): Item => ({ key, kind: "document", title, date: "", years: [], place: "", who: "", lang: "en", type: "lecture", books: [], verse: "", text: true, hay: "", all: "", open: { doc: +key }, ...x });
    const items = [
      item("1", "A talk in Mathurā"), item("2", "SB 11.3.21, Vṛndāvana", { verse: "SB 11.3.21" }), item("3", "Guru-tattva"), item("4", "What is a Guru: guru-tattva"), item("5", "Another talk"),
      item("6", "Guru-tattva", { type: "life" }), item("7", "Sri Guru-tattva", { kind: "audio", type: "song", open: { song: "x", by: "" } }), item("8", "Guru-tattva", { kind: "video", open: { rec: "video", rel: "y", playable: true } }),
    ];
    const quoted = new Map([[1, { verses: 3, at: 7, score: 1 }], [4, { verses: 9, at: 2, score: 5 }]]);
    const about = aboutTheme(theme("guru"), items, new Set(["SB 11.3.21"]), quoted);
    expect(about.document.map((x) => x.item.key)).toEqual(["4", "3", "2", "1"]);
    // (the one that only quotes them opens where it does; the one that is about it, at its beginning)
    expect(about.document.map((x) => x.inText?.at)).toEqual([undefined, undefined, undefined, 7]);
    expect(about.document[3].quotes).toBe(3);
    expect(about.video.map((x) => x.item.key)).toEqual(["8"]);
    expect(about.audio).toEqual([]);
  });
  it("the songs of a theme: by the part of the book they are in, by their name, or the whole book", () => {
    const all = allSongs(SETS);
    const names = (k: ThemeKey) => [...songsOf(theme(k), SETS, all)].map((key) => all.names.get(key));
    expect(names("guru")).toEqual(["Śrī Gurvāṣṭakam"]);
    expect(names("gaura")).toEqual(["Śrī Śacī-tanayāṣṭakam"]);
    expect(names("nama")).toEqual(["Hari Haraye Namaḥ Kṛṣṇa"]);
    expect(names("krsna")).toEqual([]);
    expect(names("sraddha")).toEqual(["Mānasa deha geha"]);
    expect(names("others")).toEqual([]);
  });
});
