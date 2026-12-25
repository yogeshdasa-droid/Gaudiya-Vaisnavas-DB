import { describe, expect, it } from "vitest";
import { densest, findPhrase, lettersOf, nearest } from "./phrase";

const found = (text: string, phrase: string) => findPhrase(lettersOf(text), phrase).map((p) => text.slice(p.from, p.to));

describe("a phrase by its letters", () => {
  const book = "Offer ācamana water into the throw-out pot, chanting:\nidam ācama-\nnīyaṁ aiṁ gurave namaḥ\nand then the next one: idaṁ snānīyam aiṁ gurave namaḥ.";
  it("is found without signs, hyphens or line breaks", () => {
    expect(found(book, "idam acamaniyam aim gurave namah")).toEqual(["idam ācama-\nnīyaṁ aiṁ gurave namaḥ"]);
  });
  it("is found with a letter wrong", () => {
    expect(found(book, "idam acamaniyam aim guruve namah")).toEqual(["idam ācama-\nnīyaṁ aiṁ gurave namaḥ"]);
  });
  it("gives every place that has it", () => {
    expect(found(book, "aim gurave namah")).toHaveLength(2);
  });
  it("is not found when it is something else, nor a short word that is only alike", () => {
    expect(found(book, "ananda lila maya vigrahaya")).toEqual([]);
    expect(found("gurave", "guruve")).toEqual([]);
  });
  it("reads the letters of a font of its own", () => {
    const own: Record<string, string> = { å: "r", ñ: "s", ë: "n", ä: "a" };
    const t = "Çré Kåñëa-nämävalé";
    expect(findPhrase(lettersOf(t, (c) => own[c] ?? c), "krsna nama").map((p) => t.slice(p.from, p.to))).toEqual(["Kåñëa-nämä"]);
  });
});

describe("the nearest piece", () => {
  it("counts letters changed, missing and too many", () => {
    expect(nearest("xxabcdefghxx", "abcdefgh", 2)).toEqual({ from: 2, to: 10, wrong: 0 });
    expect(nearest("xxabcdxfghxx", "abcdefgh", 2)).toEqual({ from: 2, to: 10, wrong: 1 });
    expect(nearest("xxabcdfghxx", "abcdefgh", 2)).toEqual({ from: 2, to: 9, wrong: 1 });
    expect(nearest("xxabcdeefghxx", "abcdefgh", 2)).toEqual({ from: 2, to: 11, wrong: 1 });
    expect(nearest("xxaxcxexgxxx", "abcdefgh", 2)).toBeNull();
  });
  it("agrees with the plain way of counting", () => {
    const plain = (s: string, q: string) => {
      let row = Array.from({ length: q.length + 1 }, (_, i) => i);
      let best = q.length;
      for (const c of s) {
        const now = [0];
        for (let i = 1; i <= q.length; i++) now[i] = Math.min(row[i - 1] + (q[i - 1] === c ? 0 : 1), row[i] + 1, now[i - 1] + 1);
        row = now;
        best = Math.min(best, row[q.length]);
      }
      return best;
    };
    let seed = 7;
    const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    const word = (n: number) => Array.from({ length: n }, () => "abc"[rnd(3)]).join("");
    for (let k = 0; k < 400; k++) {
      const [s, q] = [word(30 + rnd(40)), word(8 + rnd(12))];
      const most = 1 + rnd(5);
      const real = plain(s, q);
      const got = nearest(s, q, most);
      expect(got ? got.wrong : null).toBe(real <= most ? real : null);
    }
  });
});

it("goes where the words are together", () => {
  const marks = [
    { at: 10, word: "idam" },
    { at: 900, word: "idam" },
    { at: 5000, word: "idam" },
    { at: 5010, word: "acamaniyam" },
    { at: 5030, word: "namah" },
    { at: 9000, word: "namah" },
  ];
  expect(densest(marks)).toBe(2);
  expect(densest([])).toBe(0);
});
