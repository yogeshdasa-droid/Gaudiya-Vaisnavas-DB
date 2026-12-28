import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { glyphOf, plainFont, plainLetters, weightsOf } from "./marks";

const read = (f: string) => {
  const b = readFileSync(f);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer;
};
const code = (c: string) => c.codePointAt(0)!;
const windows = ["SegUIVar.ttf", "CascadiaCode.ttf"].map((f) => `C:/Windows/Fonts/${f}`).filter((f) => existsSync(f));
const fonts = [...["GreatVibes-Regular", "CormorantGaramond-Italic", "Literata-latin"].map((f) => `src/assets/fonts/${f}.ttf`), ...windows];

describe("the names without marks", () => {
  it("every letter of the transliteration has its plain one, and the Spanish ones are left alone", () => {
    const l = plainLetters();
    for (const c of "āīūṛṝḷḹṁṃḥṅṇṭḍśṣĀĪŪṚṜḶṀṂḤṄṆṬḌŚṢēōń") expect([c, String.fromCharCode(l.get(code(c)) ?? 0)]).toEqual([c, c.normalize("NFD")[0]]);
    for (const c of "áéíóúüñÁÉÍÓÚÜÑ¿¡ça1") expect(l.has(code(c))).toBe(false);
  });

  it.each(fonts)("%s: «ṣ» is drawn as «s», and nothing else is in it", (f) => {
    const font = read(f);
    const all = plainLetters();
    const p = plainFont(font, all)!;
    for (const [c, plain] of [..."āīūṛṝḷṁṃḥṅṇṭḍśṣĀĪŪṚṬḌŚṢ"].map((c) => [c, c.normalize("NFD")[0]])) {
      expect(glyphOf(font, code(plain))).toBeGreaterThan(0);
      expect([c, glyphOf(p.data, code(c))]).toEqual([c, glyphOf(font, code(plain))]);
    }
    // (the ñ, and the c and j it goes with, as they are: the font takes it away only in «jñ», «ñc», «ñj»)
    for (const c of "cjCJñÑ") expect([c, glyphOf(p.data, code(c))]).toEqual([c, glyphOf(font, code(c))]);
    for (const c of "aszé ") expect(glyphOf(p.data, code(c))).toBe(0);
    expect(p.chars.length).toBe(all.size + 6);
  });

  it("the font it is made from is not changed", () => {
    const font = read(fonts[0]);
    const before = new Uint8Array(font.slice(0));
    plainFont(font, plainLetters());
    expect(new Uint8Array(font)).toEqual(before);
  });

  it("the weights of a variable font", () => {
    expect(weightsOf(read("src/assets/fonts/Literata-latin.ttf"))).toBe("200 900");
    expect(weightsOf(read("src/assets/fonts/GreatVibes-Regular.ttf"))).toBeNull();
  });
});
