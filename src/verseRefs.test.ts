import { describe, expect, it } from "vitest";
import { byName, chapterName, chapterOf, indexName, isPlay, isWholeWork, keyOf, lastNumbers, maybeRef, pageRef, PRAYER_BOOKS, prayerName, readRef, refFrom, refNumbers, Shelf, shortRef } from "./verseRefs";

const ref = (q: string) => {
  const r = readRef(q);
  return r && [r.work, r.part, r.chapter, r.verse, r.to].map((x) => x ?? "").join("|");
};

describe("from the page of a verse to another", () => {
  it.each([
    // the numbers that are missing are those of the verse that is being read
    ["14", "SB 5.13.1", "SB 5.13.14"],
    ["3.14", "SB 5.13.1", "SB 5.3.14"],
    ["5.3.14", "SB 5.13.1", "SB 5.3.14"],
    [" 7 3 14 ", "SB 5.13.1", "SB 7.3.14"],
    ["3.14-15", "SB 5.13.1", "SB 5.3.14-15"],
    ["9", "SB 1.2.28-29", "SB 1.2.9"],
    ["2.13", "BG 18.66", "BG 2.13"],
    ["57", "CC Madhya 20.8", "CC Madhya 20.57"],
    ["2", "Īśo 1", "Īśo 2"],
    ["2.4", "Lalita-mādhava 3.1.44", "Lalita-mādhava 3.2.4"],
    // with its name, as it is typed; and of a verse with no reference, too
    ["bg 2.13", "SB 5.13.1", "bg 2.13"],
    ["14", "", "14"],
  ])("«%s» from %s", (typed, now, to) => expect(refFrom(typed, now)).toBe(to));
  it("the numbers of a list: only the last one, if all are of one chapter", () => {
    expect(lastNumbers(["5.3.1", "5.3.2-3", "5.3.14"])).toEqual(["1", "2-3", "14"]);
    expect(lastNumbers(["2.13", "18.66"])).toEqual(["2.13", "18.66"]);
    expect(lastNumbers(["1", "2"])).toEqual(["1", "2"]);
    expect(lastNumbers([""])).toEqual([""]);
  });
  it("the numbers on the arrows", () => {
    expect(["SB 5.13.2", "SB 1.2.28-29", "CC Madhya 8.128", "Īśo 1", "Stava-mālā"].map(refNumbers)).toEqual(["5.13.2", "1.2.28-29", "8.128", "1", ""]);
    const s = new Shelf(["SB 5.12.16", "SB 5.13.1", "SB 5.13.2-3", "CC Ādi 17.336", "CC Madhya 1.1", "Īśo 1"].map((heading, ordinal) => ({ docId: 1, ordinal, heading })));
    const to = (ordinal: number, by: 1 | -1) => s.next({ docId: 1, ordinal }, by);
    expect([to(1, -1), to(1, 1), to(3, 1)].map((v) => v && s.numbers(v))).toEqual(["5.12.16", "5.13.2-3", "1.1"]);
    expect(to(5, 1)).toBeNull();
  });
});

it("the works by the alphabet, with no accents and no «Śrī»", () => {
  const works = ["Śrī Īśopaniṣad", "Śrī Upadeśāmṛta", "Śikṣāṣṭaka", "Govinda-līlāmṛta", "Saṅkalpa-kalpavṛkṣa", "Ānanda-vṛndāvana-campū", "Kṛṣṇāhnika-kaumudī", "Kṛṣṇa-karṇāmṛta", "Bhakti-sandarbha", "Vṛndāvana-mahimāmṛta", "Ujjvala-nīlamaṇi"];
  expect([...works].sort(byName)).toEqual(["Ānanda-vṛndāvana-campū", "Bhakti-sandarbha", "Govinda-līlāmṛta", "Śrī Īśopaniṣad", "Kṛṣṇa-karṇāmṛta", "Kṛṣṇāhnika-kaumudī", "Saṅkalpa-kalpavṛkṣa", "Śikṣāṣṭaka", "Ujjvala-nīlamaṇi", "Śrī Upadeśāmṛta", "Vṛndāvana-mahimāmṛta"]);
});

describe("a reference typed in any way", () => {
  it.each([
    // the examples of the help
    ["sb 11.3.21", "SB|11|3|21|"],
    ["bg2.13", "BG||2|13|"],
    ["Cc. M 20.57", "CC|Madhya|20|57|"],
    ["iso 1", "ISO|||1|"],
    ["noi 2", "NOI|||2|"],
    // other ways
    ["SB 10.14.8", "SB|10|14|8|"],
    ["sb 10 14 8", "SB|10|14|8|"],
    ["Bhāg. 10.14.8", "SB|10|14|8|"],
    ["Śrīmad-Bhāgavatam 1.2.28-29", "SB|1|2|28|29"],
    ["srimad bhagavatam 1.1.1", "SB|1|1|1|"],
    ["Bhagavad-gītā 18.66", "BG||18|66|"],
    ["gita 18:66", "BG||18|66|"],
    ["CC Ādi 1.1", "CC|Ādi|1|1|"],
    ["Caitanya-caritāmṛta, Madhya-līlā 8.63", "CC|Madhya|8|63|"],
    ["antya 6.239", "CC|Antya|6|239|"],
    ["brs 1.2.234", "BRS|1|2|234|"],
    ["BRS 1.2.255-6", "BRS|1|2|255|256"],
    ["shikshashtaka 3", "SIKS|||3|"],
    ["HBV 1.101", "HBV||1|101|"],
  ])("%s", (q, want) => expect(ref(q)).toBe(want));
  it("with less numbers it is a chapter or a canto", () => {
    expect(ref("bg 2")).toBe("BG||2||");
    expect(ref("sb 10.14")).toBe("SB|10|14||");
    expect(ref("sb 10")).toBe("SB|10|||");
    expect(ref("cc madhya 8")).toBe("CC|Madhya|8||");
  });
  it("is nothing else", () => {
    for (const q of ["#1139", "tat te nukampam", "cc 8.63", "Govardhana 2007", "1999", "a 1.1", "iso 1.2", "bg 1.2.3", "bg 2-3", "sb 1.2.29-28", "bg", '"bg 2.13"', ""]) expect(ref(q)).toBeNull();
  });
});

describe("the works that are in the index of verses", () => {
  it("may be asked for by their reference", () => {
    for (const q of ["cb madhya 28.200", "Brahma-saṁhitā 5.29", "vilapa 7", "brs 1.2.255-6", "sb 10.14.8"]) expect(maybeRef(q)).toBe(true);
    for (const q of ["ananda lila maya", "#1139", "1999", "Govardhana 2007", "28.200", "canto 10 of the Bhāgavatam"]) expect(maybeRef(q)).toBe(false);
  });
  it("have a name to be shown", () => {
    expect(pageRef("CB Madhya 28.200")).toBe("Caitanya-bhāgavata Madhya 28.200");
    expect(pageRef("SB 3.3.1")).toBe("ŚB 3.3.1");
    expect(indexName("Bhakti-rasāmṛta-sindhu")).toBe("BRS");
    expect(indexName("Padyāvalī")).toBe("Padyāvalī");
    expect(chapterName("BRS", "2", (n) => `Capítulo ${n}`)).toBe("Dakṣiṇa-vibhāga");
    expect(chapterName("BRS", "1.2", (n) => `Capítulo ${n}`)).toBe("Pūrva-vibhāga · Sādhana-bhakti");
    expect(chapterName("CB Madhya", "28", (n) => `Capítulo ${n}`)).toBe("Capítulo 28");
    expect(chapterOf("BRS 1.2.234")).toEqual({ work: "BRS", chapter: "1.2" });
    expect(chapterOf("CB Madhya 28.200-1")).toEqual({ work: "CB Madhya", chapter: "28" });
    expect(chapterOf("Caitanya-candrāmṛta 88")).toEqual({ work: "Caitanya-candrāmṛta", chapter: undefined });
    expect(chapterName("CB Madhya", "2", (n) => `Capítulo ${n}`)).toBe("Capítulo 2");
  });
});

describe("the books of prayers", () => {
  it("have their prayers with their own name", () => {
    const [stavavali] = PRAYER_BOOKS;
    expect(new Set(PRAYER_BOOKS.flatMap((b) => b.works)).size).toBe(PRAYER_BOOKS.flatMap((b) => b.works).length);
    expect(stavavali.works.map((w) => prayerName("Stavāvalī", w)).slice(0, 2)).toEqual(["Caitanyāṣṭaka", "Gaurāṅga-stava-kalpataru"]);
    expect(prayerName("Stavāvalī", "Stavāvalī")).toBe("…");
    expect(chapterOf("Rādhikāṣṭaka (Stavāvalī) 3")).toEqual({ work: "Rādhikāṣṭaka (Stavāvalī)", chapter: undefined });
    expect(["1", "2"].map((n) => chapterName("Rādhā-kṛṣṇa-gaṇoddeśa-dīpikā", n, String))).toEqual(["Bṛhad-bhāga", "Laghu-bhāga"]);
    // a play: act, scene and text
    expect(chapterOf("Lalita-mādhava 3.1.44")).toEqual({ work: "Lalita-mādhava", chapter: "3" });
    expect([isPlay("Lalita-mādhava"), isPlay("Govinda-līlāmṛta")]).toEqual([true, false]);
    // the works of two parts with chapters, and the chapters that have a name
    expect(chapterOf("Bṛhad-bhāgavatāmṛta 2.5.233")).toEqual({ work: "Bṛhad-bhāgavatāmṛta", chapter: "2.5" });
    expect(chapterName("Bṛhad-bhāgavatāmṛta", "2.5", (n) => `Capítulo ${n}`)).toBe("Prema");
    expect(chapterName("Vidagdha-mādhava", "4", (n) => `Acto ${n}`)).toBe("Acto 4 · Veṇu-haraṇa");
  });
});

describe("the shelf of the books of verses", () => {
  const heads = (docId: number, ...hs: string[]) => hs.map((heading, ordinal) => ({ docId, ordinal, heading }));
  const shelf = new Shelf([
    ...heads(1, "SB 11.1.1"),
    // a canto in two texts, a chapter cut between them
    ...heads(3, "SB 10.14.2", "SB 10.15.1"),
    ...heads(2, "SB 10.13.1", "SB 10.14.1"),
    ...heads(4, "SB 1.2.27", "SB 1.2.28-29"),
    ...heads(5, "CC Antya 1.1"),
    ...heads(6, "CC Ādi 1.1"),
    ...heads(7, "Īśo 1", "Īśo 2"),
    ...heads(8, "Prologue"),
  ]);
  it("has each work with its parts and chapters in order", () => {
    expect(shelf.works.map((w) => [w.name, w.parts.map((p) => p.label), w.verses])).toEqual([
      ["Śrīmad-Bhāgavatam", ["1", "10", "11"], 7],
      ["Śrī Caitanya-caritāmṛta", ["Ādi-līlā", "Antya-līlā"], 2],
      ["Śrī Īśopaniṣad", [""], 2],
    ]);
    expect(shelf.part("SB", "10")!.chapters.map((c) => [c.n, c.title, c.verses.length])).toEqual([
      [13, "The Stealing of the Boys and Calves by Brahmā", 1],
      [14, "Brahmā’s Prayers to Lord Kṛṣṇa", 2],
      [15, "The Killing of Dhenuka, the Ass Demon", 1],
    ]);
    expect([...shelf.loose]).toEqual([8]);
    expect(shelf.total).toBe(11);
  });
  it("finds a verse, also inside a group, and the page it is on", () => {
    expect(shelf.find(readRef("sb 10.14.2")!)).toEqual([{ docId: 3, ordinal: 0, verse: 2, to: 2 }]);
    expect(shelf.find(readRef("sb 1.2.29")!)[0].ordinal).toBe(1);
    expect(shelf.find(readRef("sb 10.14.1-2")!)).toHaveLength(2);
    expect(shelf.page(readRef("sb 1.2.29")!)).toEqual({ work: "SB", part: "1", chapter: 2, verse: 28 });
    expect(shelf.page(readRef("iso 2")!)).toEqual({ work: "ISO", part: "", chapter: undefined, verse: 2 });
    expect(shelf.page(readRef("sb 10")!)).toMatchObject({ part: "10", chapter: undefined });
    expect(shelf.page(readRef("sb 10.14.99")!)).toBeNull();
    expect(shelf.page(readRef("bg 2")!)).toBeNull();
    expect(shelf.at({ docId: 3, ordinal: 1 })).toMatchObject({ part: "10", chapter: 15 });
  });
  it("goes from a chapter to the next, also of the next canto", () => {
    expect(shelf.step({ work: "SB", part: "10", chapter: 15 }, 1)).toEqual({ work: "SB", part: "11", chapter: 1 });
    expect(shelf.step({ work: "SB", part: "1", chapter: 2 }, -1)).toBeNull();
  });
  it("names a chapter", () => {
    expect(shortRef({ work: "SB", part: "10", chapter: 14 })).toBe("SB 10.14");
    expect(shortRef({ work: "CC", part: "Madhya", chapter: 8 })).toBe("CC Madhya 8");
    expect(shortRef({ work: "BG", part: "", chapter: 2 })).toBe("BG 2");
    expect(shortRef({ work: "SB", part: "10" })).toBe("SB 10");
  });
});

describe("the page of a verse", () => {
  it("is that of the work that was asked for, with its own number", () => {
    const v = { id: 7, called: null, doc_id: 3, ordinal: 1 };
    expect(keyOf(v)).toEqual({ docId: 3, ordinal: 1 });
    expect(keyOf({ ...v, called: "BRS 1.2.234" })).toEqual({ id: 7, of: "BRS" });
    expect(keyOf({ ...v, doc_id: null, ordinal: null })).toEqual({ id: 7 });
    expect(keyOf({ id: 0, called: null, doc_id: null, ordinal: null })).toBeNull();
  });
  it("tells the works that are whole in the books of verses", () => {
    expect([isWholeWork("SB"), isWholeWork("BRS"), isWholeWork("HBV")]).toEqual([true, false, false]);
  });
});
