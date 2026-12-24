import { describe, expect, it } from "vitest";
import { partOf, Rec, readName, saysNothing, toRec, withClearTitle, withoutPart } from "./names";

const words = { date: (d: string) => d, lecture: (d: string) => `Lecture of ${d}` };
const rec = (rel: string, kind: "audio" | "video" = "video"): Rec => toRec({ rel, name: rel.split("/").pop()! } as Parameters<typeof toRec>[0], kind);

describe("the names of the recordings", () => {
  it("date, place, morning or evening and title", () => {
    expect(readName("20010524USA_ALACHUA_PM_HARI_DAS_THAKUR.mp3", "")).toEqual({ date: "2001-05-24", year: "2001", part: "PM", place: "Alachua", title: "Hari Das Thakur" });
  });
  it("the parts of a lecture go together, in their order", () => {
    const [a, b] = ["19960703 Raya Ramananda Tape6 P1.mp4", "19960703 Raya Ramananda Tape6 P2.mp4"].map((n) => partOf(n, "Year 1996")!);
    expect(a.key).toBe(b.key);
    expect(a.ord).toBeLessThan(b.ord);
    expect(partOf("20010524 Hari Das Thakur.mp3", "")).toBeNull();
  });
  it("the mark of the part goes out of the title of the lecture", () => {
    expect(withoutPart("Raya Ramananda Tape6 P1")).toBe("Raya Ramananda Tape6");
    expect(withoutPart("Bhisma Stuti-1")).toBe("Bhisma Stuti");
    expect(withoutPart("Jaiva Dharma side b2")).toBe("Jaiva Dharma");
    expect(withoutPart("Hari Das Thakur")).toBe("Hari Das Thakur");
    expect(withoutPart("P1")).toBe("P1");
  });
});

describe("titles that say nothing", () => {
  it("numbers, «class», abbreviations and the place alone", () => {
    for (const x of ["wc", "15", "Class P2", "pt2 wc", "Gov 2", "Mov101 15", "Class 4b P1", "Noi"]) expect(saysNothing(x), x).toBe(true);
    expect(saysNothing("Holland", "Holland")).toBe(true);
    expect(saysNothing("England 3 wc", "Holland")).toBe(false);
  });
  it("a title that tells something stays", () => {
    for (const x of ["Uddhava", "Gopigita P3", "Morning Walk", "Kirtan p1", "Raya Ramananda Tape6 P1", "La CC Chap 4"]) expect(saysNothing(x), x).toBe(false);
  });
  it("a verse of a book says something", () => {
    for (const x of ["Sb.11.46", "Class NOI 10", "SB 10.21.17"]) expect(saysNothing(x), x).toBe(false);
  });
  it("without place nor date there is nothing better", () => {
    const r = rec("Por escucha/Dudosos/ISK NEW RECAPTURE/ISK140B.mp3", "audio");
    expect(withClearTitle(r, words)).toBe(r);
  });
  it("the place and the date instead, and what the name said is kept", () => {
    const r = withClearTitle(rec("Por escucha/Ingles - 1 seguro/Year 1996/1996_Holland 3 pt2 wc.mp4"), words);
    expect([r.title, r.raw]).toEqual(["Holland, 1996", "pt2 wc"]);
    expect(withClearTitle(rec("Por escucha/Ingles - 1 seguro/Year 2001/20010307 Class P1.mp4"), words).title).toBe("Lecture of 2001-03-07");
    expect(withClearTitle(rec("Por escucha/Ingles - 1 seguro/Year 1997/19971031_Govardhana.mp4"), words)).toMatchObject({ title: "Govardhana, 1997-10-31", raw: "" });
    const good = rec("Por escucha/Ingles - 1 seguro/Year 1996/19960914 Towaco Darshan.mp4");
    expect(withClearTitle(good, words)).toBe(good);
  });
  it("a video the window can show, and one it cannot", () => {
    expect(rec("a/b.mp4").playable).toBe(true);
    expect(rec("a/b.wmv").playable).toBe(false);
    expect(rec("a/b.wma", "audio").playable).toBe(false);
  });
});
