import { describe, expect, it } from "vitest";
import { findInPdf, isBalaram, Near, PdfFound, PdfText } from "./pdfFind";

const book = (pages: string[]) => new PdfText(pages.length, async (n) => pages[n - 1]);
const look = async (pages: string[], q: string, near: Near = { from: 1, to: 1, sure: false }) => {
  const told: PdfFound[] = [];
  await findInPdf(book(pages), q, near, (f) => told.push(f), () => true);
  return { told, last: told[told.length - 1] };
};

describe("some words in a PDF", () => {
  const pages = ["Contents: ācamana, offering", "Offer water: idam ācama-\nnīyaṁ aiṁ gurave namaḥ.", "idaṁ snānīyaṁ aiṁ gurave namaḥ", "Again, idam ācamanīyaṁ aiṁ gurave namaḥ and idam ācamanīyaṁ aiṁ gurave namaḥ"];
  it("every place that has them, across the end of a line", async () => {
    const { last } = await look(pages, "idam acamaniyam aim gurave namah");
    expect(last.hits).toEqual([
      { page: 2, nth: 0 },
      { page: 4, nth: 0 },
      { page: 4, nth: 1 },
    ]);
    expect(last.current).toBe(0);
  });
  it("in the pages it should be in, first; and it stays there", async () => {
    const { told, last } = await look(pages, "idam acamaniyam aim gurave namah", { from: 4, to: 4, sure: true });
    expect(told[0].hits).toEqual([{ page: 4, nth: 0 }]);
    expect(last.hits[last.current].page).toBe(4);
  });
  it("with a letter wrong: every place that has what the book says", async () => {
    const all = [
      { page: 2, nth: 0 },
      { page: 4, nth: 0 },
      { page: 4, nth: 1 },
    ];
    const { last } = await look(pages, "idam acamaniyam aim guruve namah", { from: 4, to: 4, sure: true });
    expect(last).toMatchObject({ hits: all, current: 1, marks: { words: ["idamacamaniyamaimguravenamah"] }, done: true });
    // typed in the PDF itself: the pages are not known
    expect((await look(pages, "idam acamaniyam aim guruve namah")).last).toMatchObject({ hits: all, current: 0 });
  });
  it("the pages with all the words, when they are not together", async () => {
    const { last } = await look(["guru and tattva", "tattva is the truth of the guru", "guru"], "tattva guru");
    expect(last.hits.map((h) => h.page)).toEqual([1, 2]);
    expect(last.marks.words).toEqual(["tattva", "guru"]);
  });
  it("a verse by its lines", async () => {
    const v = "ānanda-līlāmaya-vigrahāya\nhemābha-divya-cchavi-sundarāya\ntasmai mahā-prema-rasa-pradāya\ncaitanya-candrāya namo namas te";
    const { last } = await look(["nothing", "He said: hemābha-divya-cchavi-sundarāya, golden"], v);
    expect(last).toMatchObject({ hits: [{ page: 2, nth: 0 }], marks: { words: ["hemābha-divya-cchavi-sundarāya"] } });
  });
  it("nothing", async () => {
    expect((await look(pages, "vedanta sutra bhasya")).last.hits).toEqual([]);
  });
  it("in a book with a font of its own", async () => {
    const odd = "Çré Kåñëa-nämävalé, äcärya, Rädhä-Kåñëa, Çréla Rüpa Gosvämé, çré guru-gauräìgau";
    expect(isBalaram(odd)).toBe(true);
    expect(isBalaram("El niño y la señora caminaron por la montaña; él sonrió.")).toBe(false);
    expect((await look([odd, "oà ajïäna-timirändhasya"], "om ajnana timirandhasya")).last.hits).toEqual([{ page: 2, nth: 0 }]);
  });
});
