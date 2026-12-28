import { describe, expect, it } from "vitest";
import { prettyTitle } from "./PersonLibrary";

const of = (name: string) => prettyTitle(name, null);
describe("the title and the date of a file", () => {
  it("after the name of the book, the numbers are the verse and not a date", () => {
    expect(of("01 · Srimad Bhagavatam 1.8.28, Los Angeles, 1973 (27 min).mp4")).toEqual({ title: "01 · Srimad Bhagavatam 1.8.28, Los Angeles, 1973 (27 min)", date: "" });
    expect(of("1968-08-14 Śrīmad-Bhāgavatam 7.9.10–11.md")).toEqual({ title: "1968-08-14 Śrīmad-Bhāgavatam 7.9.10–11", date: "" });
    expect(of("1968-08-17 Śrīmad-Bhāgavatam 7.9.11.md".normalize("NFD")).date).toBe("");
    expect(of("Caitanya-caritāmṛta Ādi-līlā 1.4.10.mp3").date).toBe("");
  });
  it("a real date is still taken out, also when there is a verse", () => {
    expect(of("Morning walk 7.04.94.mp3")).toEqual({ title: "Morning walk", date: "07-04-1994" });
    expect(of("Srimad Bhagavatam 9.11.27 Lord Rama 7.04.94.mp3")).toEqual({ title: "Srimad Bhagavatam 9.11.27 Lord Rama", date: "07-04-1994" });
  });
});
