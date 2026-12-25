import { expect, it } from "vitest";
import { glosses } from "./synonyms";

it("each word of a verse with its meaning", () => {
  expect(glosses("evam -- thus; etat — this;  purā—formerly;\npṛṣṭaḥ – being asked.")).toEqual([
    ["evam", "thus"],
    ["etat", "this"],
    ["purā", "formerly"],
    ["pṛṣṭaḥ", "being asked"],
  ]);
  expect(glosses("*kila* -- certainly; indeed; *vanam* -- the forest")).toEqual([
    ["kila", "certainly; indeed"],
    ["vanam", "the forest"],
  ]);
  expect(glosses("Arcana dīpikā/BTV Maṅgalācarana ānanda-līlā-maya — blissful; te — unto You", "ānanda-līlāmaya-vigrahāya")[0]).toEqual(["ānanda-līlā-maya", "blissful"]);
  expect(glosses("")).toEqual([]);
});
