import { describe, expect, it } from "vitest";
import { bySound, choose, fileName, Known, knownBy, songKey, songsOf, whoSings } from "./songAudio";

const song = (name: string, first = ""): Known => ({ key: songKey(name), sounds: knownBy(name, first) });
const songs = [
  song("Śrī Guru-caraṇa-padma", "śrī guru-caraṇa-padma, kevala bhakati-sadma,"),
  song("Gaurāṅgera Du’ṭī Pada", "gaurāṅgera du’ṭī pada, ĵā’ra dhana sampada,"),
  song("Kabe Ha’be Bôlô", "kabe ha’be bôlô se-dina āmāra"),
  song("Hari Hari! Kabe Mora Habe Henô Dina", "hari hari! kabe mora habe henô dina"),
  song("Hari Hari! Kabe Mora Hôibe Sudina?", "hari hari! kabe mora hôibe sudina?"),
  song("Hari He! Prapañce Poḓiyā", "hari he!"),
  song("Śrī Dāmodarāṣṭakam", "namāmīśvaraṁ sac-cid-ānanda-rūpaṁ"),
  song("Śrī Gurvāṣṭakam", "saṁsāra-dāvānala-līḍha-loka-"),
  song("Śrī Gurvāṣṭakam (Bengali Rendition)", "dāvānala-sama saṁsāra-dahane,"),
  song("Śrī Madhyāhna Bhoga Ārati", "bhajô bhakata-vatsala śrī gaurahari"),
  song("Vibhāvarī-Śeṣa", "vibhāvarī-śeṣa, āloka-praveśa"),
  song("Śrī Maṅgala Ārati", "maṅgala śrī guru-gaura maṅgala mūrati"),
];

describe("which song a recording is", () => {
  const is = (name: string) => songsOf(name, songs);
  it("knows it however its name is written", () => {
    expect(is("Gourangera duti pada.Mp3")).toEqual(["gaurangera duti pada"]);
    expect(is("03 - Kabe habe bolo 2.mp3")).toEqual(["kabe habe bolo"]);
    expect(is("Sri Guru Charana Padma.Mp3")).toEqual(["guru carana padma"]);
    expect(is("Sri damodarastaka.Mp3")).toEqual(["damodarastakam"]);
  });
  it("knows it by how it begins, and by what goes after what is called out", () => {
    expect(is("Namamisvaram.Mp3")).toEqual(["damodarastakam"]);
    expect(is("Prapance podiya.Mp3")).toEqual(["hari he prapance podiya"]);
    expect(is("Samsara davanala.Mp3")).toEqual(["gurvastakam"]);
  });
  it("finds the two songs of a recording that has two", () => {
    expect(is("Mangala sri guru gaura, vibhavari sesa.Mp3")).toEqual(["mangala arati", "vibhavari sesa"]);
  });
  it("says nothing when it is not clear, or it is another thing", () => {
    expect(is("Hari hari kabe mora.Mp3")).toEqual([]);
    expect(is("Maha mrityun jaya mantra.Mp3")).toEqual([]);
    expect(is("Hare krsna maha mantra.Mp3")).toEqual([]);
    expect(is("01 - Mystic bhajana aindra.Mp3")).toEqual([]);
    expect(is("Kirtan 3.Mp3")).toEqual([]);
  });
});

describe("who sings each song", () => {
  const rels = ["Zeta/Kabe habe bolo.Mp3", "Krishna das/Mumbai 2004/Kabe habe bolo.Mp3", "Krishna das/Kabe habe bolo 1.Mp3", "Krishna das/Kabe habe bolo 2.Mp3", "Others/Kabe habe bolo.Mp3", "Others/Bandhu.Mp3"];
  const auto = bySound([...rels.map((rel) => ({ rel, kind: "audio" as const })), { rel: "Img/Kabe habe bolo.jpg", kind: "image" as const }], songs);
  const singers = { "Krishna das": "Kṛṣṇa Dāsa", Others: "" };
  it("by the singer, and those of one told apart", () => {
    expect(whoSings(auto, { singers }).get("kabe habe bolo")!.map((r) => [r.singer, r.note])).toEqual([["Kṛṣṇa Dāsa", "1"], ["Kṛṣṇa Dāsa", "2"], ["Kṛṣṇa Dāsa", "Mumbai 2004"], ["Zeta", ""], ["", ""]]);
  });
  it("keeps what the user says, and only that", () => {
    const one = choose({ singers }, auto, "Others/Bandhu.Mp3", "vibhavari sesa", true);
    expect(one).toEqual({ singers, of: { "Others/Bandhu.Mp3": ["vibhavari sesa"] } });
    expect(whoSings(auto, one).get("vibhavari sesa")).toHaveLength(1);
    const two = choose(one, auto, "Zeta/Kabe habe bolo.Mp3", "kabe habe bolo", false);
    expect(two.of!["Zeta/Kabe habe bolo.Mp3"]).toEqual([]);
    expect(whoSings(auto, two).get("kabe habe bolo")).toHaveLength(4);
    expect(choose(two, auto, "Zeta/Kabe habe bolo.Mp3", "kabe habe bolo", true).of).toEqual(one.of);
  });
  it("shows a file by its name", () => {
    expect(fileName("Magala artic songs/6A krsna_hoite.M4a.Mp3")).toBe("6A krsna hoite");
  });
});
