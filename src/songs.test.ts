import { describe, expect, it } from "vitest";
import type { SetSection, VerseSet } from "./api";
import { bySound } from "./songAudio";
import { allSongs, apart, beginning } from "./songs";

let n = 0;
const song = (name: string, begins: string): SetSection => ({ ordinal: ++n, name, group: "", author: "", first: begins.split("\n")[0], begins, verses: 4 });
const book = (doc: number, title: string, sections: SetSection[], songs = true): VerseSet => ({ doc, title, songs, verses: 0, parts: [{ name: "Songs", verses: 0, sections }] });

const guccha = book(1, "Gīti-guccha", [
  song("Hari Hari! Kabe Mora Hôibe Sudina?", "hari hari! kabe mora hôibe sudina?\nbhajibô śrī rādhā-kṛṣṇa hôiyā premādhīna"),
  song("Śrī Gurvāṣṭakam", "saṁsāra-dāvānala-līḍha-loka-\ntrāṇāya kāruṇya-ghanāghanatvam"),
  song("Śrī Gurvāṣṭakam (Bengali Rendition)", "dāvānala-sama saṁsāra-dahane\ndagdha jīva-kula uddhāra-kāraṇe"),
  song("Kabe Gaura-vane", "kabe gaura-vane, suradhunī-taṭe, ‘hā rādhe hā kṛṣṇa’ bôle’"),
  song("Śrī Kṛṣṇa-Caitanya Prabhu", "śrī kṛṣṇa-caitanya prabhu dayā karô more\ntomā vinā ke dayālu jagat-saṁsāre"),
]);
const others = book(2, "Prārthanā", [
  song("Hari Hari! Kabe Mora Ha-ibe Sudina", "hari hari kabe mora haibe sudina\ngobardhana giri-bare parama nibhrta ghare"),
  song("Hari Hari! Kabe Mora Ha-ibe Sudina", "hari hari kabe mora haibe su-dina\nbhajiba sri-radha-krsna haina premadhina"),
  song("Kabe Gaura-vane (Siddhi-lālasā)", "kabe gaura-bane,\nsuradhunī-taṭe,\n'hā rādhe hā kṛṣṇa' bole'"),
  song("Vidyāra Vilāse", "vidyāra vilāse, kāṭāinu kāla,\nparama sāhase āmi"),
]);
const all = allSongs([book(9, "Ślokāmṛtam", [song("1) Guru-tattva", "")], false), guccha, others]);
const at = (set: VerseSet, i: number) => ({ set: set.doc, part: "Songs", section: set.parts[0].sections[i].ordinal });

describe("the songs of all the books", () => {
  it("knows a song by how it begins, however it is written", () => {
    expect(apart(beginning("(prabhu he!) emana durmati, saṁsāra-bhitare,"), beginning("prabhu he! emôna durmati, saṁsāra bhitôre"))).toBeLessThan(0.15);
    expect(apart(beginning("hari hari! kabe mora hôibe sudina?\nbhajibô śrī rādhā-kṛṣṇa"), beginning("hari hari kabe mora haibe sudina\ngobardhana giri-bare"))).toBe(Infinity);
    expect(beginning("rādhe!")).toEqual([]);
  });
  it("puts each one once, where its first book has it", () => {
    expect(all.songs.map((s) => s.name)).toEqual([
      "Śrī Gurvāṣṭakam",
      "Śrī Gurvāṣṭakam (Bengali Rendition)",
      "Hari Hari! Kabe Mora Ha-ibe Sudina",
      "Hari Hari! Kabe Mora Hôibe Sudina?",
      "Kabe Gaura-vane",
      "Śrī Kṛṣṇa-Caitanya Prabhu",
      "Vidyāra Vilāse",
    ]);
    expect(all.places.get("kabe gaura vane")!.map((p) => p.title)).toEqual(["Gīti-guccha", "Prārthanā"]);
    expect(all.keyAt(at(others, 2))).toBe("kabe gaura vane");
    expect(all.keyAt(at(others, 1))).toBe(all.keyAt(at(guccha, 0)));
    expect(all.keyAt({ set: 9, part: "Songs" })).toBe("");
    // (another one that is called nearly the same is another one)
    expect(all.keyAt(at(others, 0))).not.toBe(all.keyAt(at(guccha, 0)));
    expect(new Set(all.songs.map((s) => s.key)).size).toBe(all.songs.length);
  });
  it("finds the recordings by the name that any of the books gives", () => {
    const of = (name: string) => bySound([{ rel: `A/${name}.mp3`, kind: "audio" }], all.known).get(`A/${name}.mp3`);
    expect(of("Siddhi lalasa")).toEqual(["kabe gaura vane"]);
    expect(of("Vidyara vilase 2")).toEqual(["vidyara vilase"]);
    expect(of("Sri sri gurvastakam")).toEqual(["gurvastakam"]);
    // (the name that a book that came after gives to another one, or with a letter less, is of the one that the first calls so)
    const more = allSongs([guccha, others, book(3, "Cancionero", [song("Śrī Guruvāṣṭakam (versión en bengalí)", "dāvānala-sama saṁsāra dahane, dagdha jīva"), song("Kīrtana-rasa-maya", "kīrtana-rasa-maya, āgama-agocara")])]);
    const now = (name: string) => bySound([{ rel: name, kind: "audio" }], more.known).get(name);
    expect(more.places.get("gurvastakam bengali rendition")).toHaveLength(2);
    expect([now("Guruvastakam.mp3"), now("Sri gurvastakam.mp3")]).toEqual([["gurvastakam"], ["gurvastakam"]]);
    expect([now("Kirtan 2.mp3"), now("Kirtana rasa.mp3")]).toEqual([[], ["kirtana rasa maya"]]);
    // of two books, the song of the first one
    expect(of("Hari hari kabe mora")).toEqual([all.keyAt(at(guccha, 0))]);
  });
});
