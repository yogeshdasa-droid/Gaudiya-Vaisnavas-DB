import { describe, expect, it } from "vitest";
import type { DocListItem } from "./api";
import { articleName, articlesOf, contentsOf, DIRS, findArticles, findIssues, groupsOf, issuesOf, roman, whenOf, yearsOf } from "./harmonist";

const doc = (id: number, part: keyof typeof DIRS, title: string, date: string): DocListItem => ({ id, dir: DIRS[part], title, personId: null, date });
const docs = [
  doc(5, "rays", "Rays of The Harmonist 16 · Kārtika 2006 · Śrī Dhāma", "2006-10"),
  doc(2, "old", "The Harmonist 27-02 · July 1929", "1929-07"),
  doc(1, "old", "The Harmonist 27-01 · June 1929", "1929-06"),
  doc(3, "old", "The Harmonist 30-01 · July 1932", "1932-07"),
  doc(7, "old", "The Harmonist 32-12–13 · March 4, 1936", "1936-03-04"),
  doc(6, "monthly", "Harmonist Monthly · Year 7 · 2014–2015", "2014-02"),
  { id: 9, dir: "Libros/Otro", title: "The Harmonist’s Main Theme", personId: null },
];
const all = issuesOf(docs);
const ids = (l: { id: number }[]) => l.map((i) => i.id);

describe("the issues", () => {
  it("only the three folders, in their order, with what the title says", () => {
    expect(ids(all)).toEqual([1, 2, 3, 7, 5, 6]);
    expect(all[0]).toMatchObject({ vol: "27", no: "1", when: "June 1929", years: [1929], about: "" });
    expect(all[3]).toMatchObject({ vol: "32", no: "12–13", when: "March 4, 1936", years: [1936], about: "" });
    expect(all[4]).toMatchObject({ vol: "", no: "16", when: "Kārtika 2006", years: [2006], about: "Śrī Dhāma" });
    expect(all[5]).toMatchObject({ no: "Year 7", when: "2014–2015", years: [2014, 2015] });
  });
  it("the years, and the volumes of the original", () => {
    expect(yearsOf(all)).toEqual([{ year: 1929, n: 2 }, { year: 1932, n: 1 }, { year: 1936, n: 1 }, { year: 2006, n: 1 }, { year: 2014, n: 1 }, { year: 2015, n: 1 }]);
    expect(groupsOf(all).map((g) => [g.key, g.list.length])).toEqual([["old27", 2], ["old30", 1], ["old32", 1], ["rays", 1], ["monthly", 1]]);
    expect([roman(25), roman(29), roman(34)]).toEqual(["XXV", "XXIX", "XXXIV"]);
  });
  it("the month, in the language of the window", () => {
    expect(whenOf(all[0], "es")).toBe("junio 1929");
    expect(whenOf(all[0], "en")).toBe("June 1929");
    expect(whenOf(all[3], "es")).toBe("4 de marzo de 1936");
    expect(whenOf(all[3], "en")).toBe("March 4, 1936");
    expect(whenOf(all[4], "es")).toBe("Kārtika 2006");
    const [summer] = issuesOf([doc(8, "rays", "Rays of The Harmonist 8 · Summer 2001 · Puruṣottama Vrata", "2001")]);
    expect([whenOf(summer, "es"), whenOf(summer, "en")]).toEqual(["verano 2001", "Summer 2001"]);
    expect(ids(findIssues([summer], "verano 2001"))).toEqual([8]);
    expect(ids(findIssues([summer], "summer 2001"))).toEqual([8]);
  });
  it("found by their date, in either language, by their volume and by half a year", () => {
    expect(ids(findIssues(all, "junio 1929"))).toEqual([1]);
    expect(ids(findIssues(all, "July 1929"))).toEqual([2]);
    expect(ids(findIssues(all, "193"))).toEqual([3, 7]);
    expect(ids(findIssues(all, "4 marzo 1936"))).toEqual([7]);
    expect(ids(findIssues(all, "vol 27"))).toEqual([1, 2]);
    expect(ids(findIssues(all, "xxx"))).toEqual([3]);
    expect(ids(findIssues(all, "vol XXXII"))).toEqual([7]);
    expect(ids(findIssues(all, "xxxi"))).toEqual([]);
    expect(ids(findIssues(all, "27-02"))).toEqual([2]);
    expect(ids(findIssues(all, "kartik 2006"))).toEqual([5]);
    expect(ids(findIssues(all, "vol 3"))).toEqual([]);
    expect(ids(findIssues(all, "  "))).toEqual([]);
  });
});

describe("the articles", () => {
  const headings: [number, number, string][] = [
    [1, 0, "Cover (p. 1)"],
    [1, 1, "How to Knock (pp. 4–8)"],
    [1, 2, "Taking Refuge in God (p. 9)"],
    [2, 0, "Taking Refuge in God (continued) (pp. 3–4)"],
    [2, 1, "The Divine Message of Love · pp. 5–7"],
    [2, 2, "Śrī Sajjana-toṣaṇī (in Sanskrit) (pp. 27–33)"],
    [2, 3, "Notices (pp. 35–36)"],
    [5, 0, "“Śrī Dhāma”"],
  ];
  it("the name, without its pages", () => {
    expect(articleName("How to Knock (pp. 4–8)")).toBe("How to Knock");
    expect(articleName("Taking Refuge in God (continued) (pp. 3–4)")).toBe("Taking Refuge in God");
    expect(articleName("Autobiography of Kali")).toBe("Autobiography of Kali");
    expect(articleName("The Mystery of Union and Separation (June 2008)")).toBe("The Mystery of Union and Separation");
  });
  it("by their name, without «The», and the one that goes on, once", () => {
    const a = articlesOf(all, headings);
    expect(a.map((x) => [x.letter, x.name, x.at.length])).toEqual([["D", "The Divine Message of Love", 1], ["H", "How to Knock", 1], ["S", "“Śrī Dhāma”", 1], ["T", "Taking Refuge in God", 2]]);
    expect(findArticles(a, "refuge god").map((x) => x.name)).toEqual(["Taking Refuge in God"]);
    expect(findArticles(a, "sri dham").length).toBe(1);
    expect(contentsOf(all, headings).get(1)).toEqual([{ name: "How to Knock", ordinal: 1 }, { name: "Taking Refuge in God", ordinal: 2 }]);
  });
});
