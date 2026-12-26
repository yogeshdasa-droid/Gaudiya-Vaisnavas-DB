import { describe, expect, it } from "vitest";
import type { SetSection, VerseSet } from "./api";
import { findSongs, firstLine, grouped, isStanza, numbered, placeOf, readSet, setSteps, songsAZ } from "./verseSets";
import { sameVerses } from "./verseRefs";

const section = (ordinal: number, name: string, group = ""): SetSection => ({ ordinal, name, group, author: "", first: "", begins: "", verses: 3 });
const set: VerseSet = {
  doc: 7,
  title: "Śrī Ślokāmṛtam",
  songs: false,
  verses: 9,
  parts: [
    { name: "Maṅgalācaraṇa", verses: 3, sections: [section(1, "")] },
    { name: "Chapter 1 – Guru-tattva", verses: 6, sections: [section(3, "1) The Qualities", "a"), section(4, "2) The Need", "a"), section(6, "Song", "b")] },
  ],
};

describe("the books made of verses", () => {
  it("takes the number out of a name", () => {
    expect(numbered("Chapter 22A – Vipralambha-rasa-tattva")).toEqual({ n: "22A", name: "Vipralambha-rasa-tattva" });
    expect(numbered("1) Nityānanda-tattva")).toEqual({ n: "1", name: "Nityānanda-tattva" });
    expect(numbered("Śrī Guru-caraṇa-padma")).toEqual({ n: "", name: "Śrī Guru-caraṇa-padma" });
  });
  it("goes from a section to the next one, over the chapters", () => {
    const [before, after] = setSteps(set, set.parts[1].sections[0]);
    expect(before).toEqual({ at: { set: 7, part: "Maṅgalācaraṇa" }, name: "Maṅgalācaraṇa" });
    expect(after).toEqual({ at: { set: 7, part: "Chapter 1 – Guru-tattva", section: 4 }, name: "The Need" });
    expect(setSteps(set, set.parts[1].sections[2])[1]).toBeNull();
  });
  it("opens a chapter that is not divided by itself", () => {
    expect(readSet([set], { set: 7, part: "Maṅgalācaraṇa" }).section?.ordinal).toBe(1);
    expect(readSet([set], { set: 7, part: "Chapter 1 – Guru-tattva" }).section).toBeUndefined();
    expect(readSet([set], placeOf(set, set.parts[1], set.parts[1].sections[1])).section?.ordinal).toBe(4);
    expect(readSet([set], { set: 8 }).set).toBeUndefined();
    // a book that is not divided: its songs, at once
    const whole = { ...set, songs: true, parts: [set.parts[1]] };
    expect(readSet([whole], { set: 7 }).part?.name).toBe("Chapter 1 – Guru-tattva");
    expect(readSet([whole], { set: 7 }).section).toBeUndefined();
    expect(readSet([whole], { set: 7, az: true }).part).toBeUndefined();
    expect(readSet([set], { set: 7 }).part).toBeUndefined();
  });
  it("puts the songs under the name of their group", () => {
    expect(grouped(set.parts[1].sections).map((g) => [g.group, g.sections.length])).toEqual([["a", 2], ["b", 1]]);
  });
  it("tells the number of a stanza from a reference", () => {
    expect(["1", "1-2", "SB 11.3.21", ""].map(isStanza)).toEqual([true, true, false, false]);
  });
  it("knows when the page is the same", () => {
    expect(sameVerses({ set: 7, part: "x" }, { set: 7, part: "x" })).toBe(true);
    expect(sameVerses({ set: 7, part: "x", section: 1 }, { set: 7, part: "x" })).toBe(false);
    expect(sameVerses({ set: 7 }, { of: "7" })).toBe(false);
  });
});

describe("the songs by the alphabet", () => {
  const song = (ordinal: number, name: string, first: string, author = ""): SetSection => ({ ...section(ordinal, name), first, author });
  const songs: VerseSet = {
    ...set,
    songs: true,
    parts: [
      { name: "Śrī Guru", verses: 6, sections: [song(1, "Śrī Guru-caraṇa-padma", "śrī-guru-caraṇa-padma, kevala bhakati-sadma", "Śrīla Narottama dāsa Ṭhākura"), song(2, "Gurudeva! Kṛpā-bindu Diyā", "gurudeva!")] },
      { name: "Songs", verses: 9, sections: [song(3, "‘Gaurāṅga’ Bôlite Ha’be", "‘gaurāṅga’ bôlite ha’be pulaka śarīra", "Śrīla Narottama dāsa Ṭhākura"), song(4, "Śrī Dāmodarāṣṭakam", "namāmīśvaraṁ sac-cid-ānanda-rūpaṁ"), song(5, "Rādhā-bhajane Ĵadi", "rādhā-bhajane ĵadi mati nāhi bhelā", "Śrīla Bhaktivinoda Ṭhākura")] },
      { name: "Prayer to Yogamāyā", verses: 3, sections: [song(9, "", "ĵogamāyā! bhakti-devi!")] },
    ],
  };
  const az = songsAZ(songs);
  const names = (q: string) => findSongs(az, q).map((s) => s.name);
  it("are in order, and «Śrī» and the quotes do not count", () => {
    expect(az.map((s) => [s.letter, s.name])).toEqual([
      ["D", "Śrī Dāmodarāṣṭakam"],
      ["G", "‘Gaurāṅga’ Bôlite Ha’be"],
      ["G", "Śrī Guru-caraṇa-padma"],
      ["G", "Gurudeva! Kṛpā-bindu Diyā"],
      ["P", "Prayer to Yogamāyā"],
      ["R", "Rādhā-bhajane Ĵadi"],
    ]);
    expect(az[4].at).toEqual({ set: 7, part: "Prayer to Yogamāyā" });
    expect(az[1].at).toEqual({ set: 7, part: "Songs", section: 3 });
  });
  it("say how they begin only if their name does not", () => {
    expect(az.map((s) => s.first)).toEqual(["namāmīśvaraṁ sac-cid-ānanda-rūpaṁ", "", "", "", "ĵogamāyā! bhakti-devi!", ""]);
    expect(firstLine(song(1, "Kanhaiyā", "hamāre braja ke rakhavāle, kanhaiyā"))).toBe("hamāre braja ke rakhavāle, kanhaiyā");
  });
  it("are found by their name, how they begin or their author, however they are written", () => {
    expect(names("guru carana")).toEqual(["Śrī Guru-caraṇa-padma"]);
    expect(names("sri guru-charana")).toEqual(["Śrī Guru-caraṇa-padma"]);
    expect(names("namamisvaram")).toEqual(["Śrī Dāmodarāṣṭakam"]);
    expect(names("gauranga balite habe")).toEqual(["‘Gaurāṅga’ Bôlite Ha’be"]);
    expect(names("radha bhajane yadi")).toEqual(["Rādhā-bhajane Ĵadi"]);
    expect(names("narottama")).toEqual(["‘Gaurāṅga’ Bôlite Ha’be", "Śrī Guru-caraṇa-padma"]);
    expect(names("  ")).toHaveLength(6);
    expect(names("nothing of that")).toEqual([]);
  });
});
