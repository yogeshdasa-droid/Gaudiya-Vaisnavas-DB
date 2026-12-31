import { describe, expect, it } from "vitest";
import { calm, type Chapter, type Part } from "./chapters";
import { best, fromEpub, fromHeads, fromLabels, fromSongs, goodTitle, inOnePiece, ownContents, withHand } from "./chaptersEpub";

const part = (ordinal: number, text: string): Part => ({ ordinal, heading: `pp. ${ordinal * 6 + 1}–${ordinal * 6 + 6}`, text });
/** a different text each time, as in a book */
const fill = (n: number) => Array.from({ length: 90 }, (_, i) => `word${n}x${i}`).join(" ");
const names = (l: Chapter[]) => l.map((c) => c.title);
const chapter = (title: string, level = 0): Chapter => ({ title, ord: 0, at: 0, level });

describe("a title fit to be read", () => {
  it("capitals, except the numbers and the short names", () => {
    expect(calm("THE HARE KRISHNA MANTRA")).toBe("The Hare Krishna Mantra");
    expect(calm("ĀDI-LĪLĀ: THE BIRTH OF THE LORD")).toBe("Ādi-Līlā: The Birth of the Lord");
    expect(calm("PART II ISKCON")).toBe("Part II ISKCON");
    expect(calm("Śrī Guru-tattva")).toBe("Śrī Guru-tattva");
  });
  it("its signs and numbers, tidy", () => {
    expect(goodTitle("1 / Characteristics of a Devotee")).toBe("1. Characteristics of a Devotee");
    expect(goodTitle("111 The Ontology of Māyā")).toBe("The Ontology of Māyā");
    expect(goodTitle("( The dalliance of Śiva)")).toBe("The dalliance of Śiva");
    expect(goodTitle("“Your Original Consciousness”")).toBe("Your Original Consciousness");
  });
  it("what is not a title: the contents, the credits, a line of verse, a sentence, a line badly read", () => {
    for (const s of ["Contents", "Table of Contents", "www.purebhakti.com", "Translated by Kuśakratha", "All Rights Reserved.", "ISKCON Media Vedic Library", "yasyāḥ kadāpi vasanāñcala", "S RI R ADH A K RSN A", "Preface ix", "The Holy Name ..... 12", "ot|q a}", "12"]) expect(goodTitle(s), s).toBeNull();
    expect(goodTitle("The Lord said: you will come to me and there will be no return to this world of birth and death")).toBeNull();
  });
});

describe("the chapters of an EPUB, in the text that the app has", () => {
  const parts = [
    part(0, `The Way of Bhakti\n\nTranslated by Somebody\n\n${fill(0)}`),
    part(1, `Introduction\n\n${fill(1)}`),
    part(2, `${fill(2)}\n\nCHAPTER ONE\n\nTHE PLANE OF DEDICATION\n\n${fill(3)}`),
    part(3, `Chapter Two\n\nThe Holy Name\n\n${fill(4)}`),
    part(4, `Chapter One Hundred and Thirtynine\n\n${fill(5)}`),
  ];
  const epub = [
    { title: "The Way of Bhakti", text: `The Way of Bhakti Translated by Somebody ${fill(0)}` },
    { title: "Introduction", text: `Introduction ${fill(1)}` },
    { title: "CHAPTER ONE", text: `CHAPTER ONE THE PLANE OF DEDICATION ${fill(3)}` },
    { title: "THE PLANE OF DEDICATION", text: `THE PLANE OF DEDICATION ${fill(3)}` },
    { title: "Chapter Two", text: `Chapter Two The Holy Name ${fill(4)}` },
    { title: "Chapter One Hundred and Thirtynine", text: `Chapter One Hundred and Thirtynine ${fill(5)}` },
    { title: "Not in the text at all", text: "nothing of this is read in the book of the app" },
  ];
  it("each in its place, without the cover, with its name and its number in figures", async () => {
    const l = await fromEpub(epub, parts, "The Way of Bhakti");
    expect(l.map((c) => [c.title, c.ord])).toEqual([
      ["Introduction", 1],
      ["Chapter 1 — The Plane of Dedication", 2],
      ["Chapter 2 — The Holy Name", 3],
      ["Chapter 139", 4],
    ]);
    expect(l[1].at).toBeCloseTo(parts[2].text.indexOf("CHAPTER ONE") / parts[2].text.length, 5);
  });
  it("two or three titles are no contents", async () => {
    expect(await fromEpub(epub.slice(0, 2), parts)).toEqual([]);
    expect(await fromEpub([], parts)).toEqual([]);
  });
});

describe("the books of songs", () => {
  const song = (n: number, line: string) => `Song ${n}\n\n(prabhu he!)\n\n${line}\n\n${fill(n)}`;
  const parts = [
    part(0, `First Principle of Surrender: Dainya Humility - Two Songs -\n\n${song(1, "bhuliyā tomāre, saṁsāre āsiyā, peye nānā-vidha byathā")}\n\n${song(2, "vidyāra vilāse, kāṭāinu kāla")}`),
    part(1, `Second Principle: Self-Surrender - Two Songs -\n\n${song(1, "mānasa, deho, geho, yo kichu mor")}\n\n${song(2, "'āmāra' bolite prabhu! āre kichu nāi")}`),
  ];
  it("under the name of their group, with the line each one begins with", () => {
    const l = fromSongs(parts);
    expect(l.map((c) => [c.level, c.ord])).toEqual([[0, 0], [1, 0], [1, 0], [0, 1], [1, 1], [1, 1]]);
    expect(l[0].title).toMatch(/Dainya/);
    expect(l[1].title).toBe("Song 1 — Bhuliyā tomāre, saṁsāre āsiyā, peye nānā-vidha");
  });
  it("three songs named in a book do not make it a book of songs", () => {
    expect(fromSongs([part(0, `Song 1\n\n${fill(1)}\n\nSong 2\n\n${fill(2)}`)])).toEqual([]);
  });
});

describe("the books kept in one piece", () => {
  it("their parts say nothing of their chapters", () => {
    const toc = (l: (string | null)[]) => l.map((heading, ordinal) => ({ heading, ordinal }));
    expect(inOnePiece(toc(["Krsna Book", "Krsna Book (2)", "Krsna Book (3)"]))).toBe(true);
    expect(inOnePiece(toc([null]))).toBe(true);
    expect(inOnePiece(toc(["Chapter 1", "Chapter 2", "Chapter 3"]))).toBe(false);
    // (it is not known yet)
    expect(inOnePiece([])).toBe(false);
  });
  it("the number in words, with the name beside it or under it", () => {
    const l = fromLabels([
      part(0, `Chapter Three Potent Forms of Devotional Service\n\n${fill(0)}\n\n**Chapter 4**\n\n**Devotional Qualifications**\n\n${fill(1)}`),
      part(1, `${fill(2)}\n\nChapter Five\n\nSpontaneous Devotional Service\n\n${fill(3)}\n\nChapter Seven\n\nThis chapter says that ${fill(4)}`),
    ]);
    expect(l.map((c) => [c.title, c.ord])).toEqual([["Chapter 3 — Potent Forms of Devotional Service", 0], ["Chapter 4 — Devotional Qualifications", 0], ["Chapter 5 — Spontaneous Devotional Service", 1], ["Chapter 7", 1]]);
  });
  it("«Chapter Thirteen Five Potent Forms» is the thirteenth, and «Eighty-nine» one number", () => {
    const words = ["One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen"];
    const l = fromLabels(words.map((w, i) => part(i, `Chapter ${w} Five Potent Forms\n\n${fill(i)}`)));
    expect(names(l).slice(-1)).toEqual(["Chapter 13 — Five Potent Forms"]);
    const far = fromLabels(["Eighty-six", "Eighty-seven", "Eighty-eight"].map((w, i) => part(i, `Chapter ${w}\n\nThe End\n\n${fill(i)}`)));
    expect(names(far)).toEqual([]);
  });
  it("the contents printed at the beginning are not the chapters, but they know their names", () => {
    const contents = ["At Dawn (3:36 a.m.)", "In the Forest", "The End of the Day"].map((s, i) => `**Chapter ${i + 1}** ${s}`).join("\n\n");
    const text = `${contents}\n\nChapter 1\n\n${fill(0)} ${fill(1)}\n\nChapter 2\n\n${fill(2)} ${fill(3)}`;
    const l = fromLabels([part(0, text), part(1, `Chapter 3 The End of the DayThe End of the Day\n\n${fill(4)}`)]);
    expect(l.map((c) => [c.title, c.ord])).toEqual([["Chapter 1 — At Dawn", 0], ["Chapter 2 — In the Forest", 0], ["Chapter 3 — The End of the Day", 1]]);
    expect(l[0].at).toBeCloseTo(text.lastIndexOf("Chapter 1\n") / text.length, 5);
  });
  it("a sentence that begins with a chapter is not one; the Caitanya-caritāmṛta, by the names the app knows", () => {
    const parts = ["Five", "Six", "Seven"].map((w, i) => part(i, `Chapter ${["One", "Two", "Three"][i]}\n\n${fill(i)}\n\nChapter ${w} of the Bhagavad-gita says that ${fill(i + 5)}`));
    expect(names(fromLabels(parts))).toEqual(["Chapter 1", "Chapter 2", "Chapter 3"]);
    expect(names(fromLabels(parts, "Caitanya-caritamrita Adi Lila"))[0]).toBe("Chapter 1 — The Spiritual Masters");
  });
});

describe("the titles marked in the text", () => {
  it("a book that numbers its texts says only them", () => {
    // (a short book, with its titles in two lines)
    expect(names(fromHeads([part(0, "## The 1st Verse.\n### (The objects of devotion)\n\ntext\n\n## The 2nd Verse (WHERE TO LIVE)\n\ntext")]))).toEqual(["The 1st Verse (The objects of devotion)", "The 2nd Verse (Where to Live)"]);
    expect(fromHeads([part(0, "## Only one\n\ntext")])).toEqual([]);
    const l = fromHeads([part(0, "## Calcutta\n\n## Preface\n\n## TEXT 1\n\n## Text 2\n\n## Text 3\n\n## Text 4\n\n## Text 5")]);
    expect(names(l)).toEqual(["Preface", "Text 1", "Text 2", "Text 3", "Text 4", "Text 5"]);
  });
  it("a thousand texts: one in so many", () => {
    const l = fromHeads([part(0, Array.from({ length: 1000 }, (_, i) => `## Text ${i + 1}`).join("\n\n"))]);
    expect(l.length).toBeLessThanOrEqual(150);
    expect(names(l).slice(0, 2)).toEqual(["Text 1", "Text 8"]);
  });
});

describe("the chapters put by hand", () => {
  const parts = [part(0, `${fill(0)}\n\n# carta de Bombay\n\n${fill(1)}`), part(1, `# Carta 2\n\n${fill(2)}\n\n## THE END\n\n${fill(3)}`)];
  it("one is enough, and it is said as it was written", () => {
    expect(withHand([], parts).map((c) => [c.title, c.ord])).toEqual([["carta de Bombay", 0], ["Carta 2", 1]]);
    expect(withHand([], parts.slice(0, 1))[0].at).toBeCloseTo(parts[0].text.indexOf("# carta") / parts[0].text.length, 5);
  });
  it("among the ones that were found, each in its place; the one that was found there gives way", () => {
    const end = { title: "The End", ord: 1, at: parts[1].text.indexOf("## THE END") / parts[1].text.length, level: 0 };
    expect(names(withHand([{ title: "Letter Two", ord: 1, at: 0, level: 0 }, end], parts))).toEqual(["carta de Bombay", "Carta 2", "The End"]);
  });
  it("without any, what was found stays as it is", () => {
    const found = [chapter("One")];
    expect(withHand(found, [part(0, "## Not by hand\n\n#hashtag\n\n# ***\n")])).toBe(found);
  });
});

describe("the books that have their own chapters", () => {
  it("«Humility › Bhuliyā Tomāre» goes under «Humility»", () => {
    const l = ownContents(["Humility › Bhuliyā Tomāre", "Humility › Vidyāra Vilāse", "Dedication › Mānasa Deho Geho"].map((heading, ordinal) => ({ heading, ordinal })));
    expect(l.map((c) => [c.level, c.title, c.ord])).toEqual([[0, "Humility", 0], [1, "Bhuliyā Tomāre", 0], [1, "Vidyāra Vilāse", 1], [0, "Dedication", 2], [1, "Mānasa Deho Geho", 2]]);
  });
  it("a part that goes on is not said again, nor the lines of the cover", () => {
    const l = ownContents(["Published by Somebody", "Chapter 1", "Chapter 1 (2)", "Chapter 2", "Chapter 3", "Chapter 4"].map((heading, ordinal) => ({ heading, ordinal })));
    expect(names(l)).toEqual(["Chapter 1", "Chapter 2", "Chapter 3", "Chapter 4"]);
  });
});

describe("which contents are shown", () => {
  const own = [1, 2, 3].map((n) => chapter(`Chapter ${n}`));
  const epub = [1, 2, 3].map((n) => chapter(`Chapter ${n} — The Holy Name`));
  it("the list inside the PDF, then the songs, then the EPUB if it says more", () => {
    expect(best(true, own, epub, epub)).toBe(own);
    expect(best(false, own, epub, [])).toBe(epub);
    expect(best(false, own, [], epub)).toBe(epub);
    expect(best(false, epub, [], own)).toBe(epub);
  });
  it("what is marked in the text, only when there is nothing else", () => {
    expect(best(false, [], [], [], own)).toBe(own);
    expect(best(false, [], [], epub, own)).toBe(epub);
  });
});
