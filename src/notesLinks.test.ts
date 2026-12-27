import { describe, expect, it } from "vitest";
import { asides, joinNotes, splitAbout, splitNotes } from "./notesLinks";

describe("the notes of a record", () => {
  const link = { label: "Life", target: "E:\\Books\\life.pdf" };
  it("keep the history of the record apart from what is said of the person", () => {
    const notes = joinNotes("A poet of Khaṇḍa.\n\nAbout this record:\nThe record also held Ananta the singer (07-11-2026).", [link]);
    const { body, links } = splitNotes(notes);
    expect(links).toEqual([link]);
    expect(splitAbout(body)).toEqual({ body: "A poet of Khaṇḍa.", about: "The record also held Ananta the singer (07-11-2026)." });
  });
  it("what is added after the history is notes again", () => {
    expect(splitAbout("One.\n\nAbout this record:\nTaken out of another.\n\nTwo.")).toEqual({ body: "One.\n\nTwo.", about: "Taken out of another." });
  });
  it("two records joined into one: both histories, together", () => {
    expect(splitAbout("About this record:\nFirst.\n\nOne.\n\nAbout this record:\nSecond.")).toEqual({ body: "One.", about: "First.\nSecond." });
  });
  it("without history they stay as they are, empty lines and all", () => {
    expect(splitAbout("One.\n\n\nTwo, about this record: nothing.")).toEqual({ body: "One.\n\n\nTwo, about this record: nothing.", about: "" });
  });
});

describe("the facts of a record", () => {
  it("what is between brackets goes apart, and nothing is lost", () => {
    const v = "Phālguna Śukla Tṛtīyā (Gauḍīya calendar); 1493 AD, or later (Digdarśanī)";
    expect(asides(v).filter((x) => x.aside).map((x) => x.text)).toEqual(["(Gauḍīya calendar)", "(Digdarśanī)"]);
    expect(asides(v).map((x) => x.text).join("")).toBe(v);
  });
  it("brackets inside brackets are one piece; a bracket left open is plain text", () => {
    expect(asides("Purī (at Ṭoṭā (Gopīnātha), it is said)").map((x) => x.aside)).toEqual([false, true]);
    expect(asides("Purī (at Ṭoṭā")).toEqual([{ text: "Purī (at Ṭoṭā", aside: false }]);
  });
});
