import { describe, expect, it } from "vitest";
import type { SectionText } from "./api";
import { toFind, toMark } from "./find";
import { phraseTerm } from "./fold";

const sec = (ordinal: number, text: string) => ({ id: ordinal, ordinal, heading: null, text }) as SectionText;
const words = [
  { words: ["idam"], prefix: false },
  { words: ["namah"], prefix: false },
];

describe("what is marked in a text that is opened", () => {
  it("the whole of what was typed, when there are several words", () => {
    expect(toMark("idam acamaniyam aim guruve namah", words)[0].phrase).toBe("idam acamaniyam aim guruve namah");
    expect(toMark("krsna", words)).toBe(words);
    expect(toMark('"idam acamaniyam"', words)).toBe(words);
    expect(toMark("guru -maya", words)).toBe(words);
  });
  it("the phrase, in the part that has it", () => {
    const secs = [sec(4, "idaṁ snānīyam, idaṁ vastram"), sec(5, "*idaṁ ācamanīyaṁ* aiṁ gurave namaḥ")];
    expect(toFind(toMark("idam acamaniyam aim gurave namah", words), secs, 4).terms[0].phrase).toBe("idam acamaniyam aim gurave namah");
    const got = toFind(toMark("idam acamaniyam aim guruve namah", words), secs, 4);
    expect(got.ordinal).toBe(5);
    expect(got.terms).toEqual([{ words: [], prefix: false, phrase: "idamacamaniyamaimguravenamah", wrong: 0 }]);
  });
  it("its words, when the text does not have it so", () => {
    expect(toFind(toMark("idam something else namah", words), [sec(0, "idaṁ… namaḥ")], 0)).toEqual({ terms: words, ordinal: 0 });
  });
  it("a verse by its halves, or by its lines", () => {
    const v = "ānanda-līlāmaya-vigrahāya\nhemābha-divya-cchavi-sundarāya\ntasmai mahā-prema-rasa-pradāya\ncaitanya-candrāya namo namas te";
    const got = toFind([phraseTerm(v, 4)], [sec(2, "He prays: hemābha-divya-cchavi-sundarāya, and so on.")], 2);
    expect(got.terms[0].phrase).toBe("hemābha-divya-cchavi-sundarāya");
    expect(toFind([phraseTerm(v, 4)], [sec(2, "Nothing.")], 2)).toEqual({ terms: [], ordinal: 2 });
  });
});
