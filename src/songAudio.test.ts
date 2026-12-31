import { describe, expect, it } from "vitest";
import { asItIs, bySinger, bySound, callIt, choose, findSung, folderOf, hasWhole, fileName, isAudio, Known, knownBy, ofSongs, pageOf, plainTitle, SongChoices, songKey, songsOf, titleAfter, whoIn, whoSings, withLink, withoutLink } from "./songAudio";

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
  it("has the pages of the web after the files, and says whose they are", () => {
    const at = pageOf(" youtu.be/abc?t=1 ")!;
    expect(at).toBe("https://youtu.be/abc?t=1");
    expect([pageOf("https://www.youtube.com/watch?v=x"), pageOf("jaya radhe"), pageOf("jaya"), pageOf("file:///C:/a.mp3"), pageOf("C:\\a.mp3"), pageOf("")]).toEqual(["https://www.youtube.com/watch?v=x", null, null, null, null, null]);
    const one = withLink({ singers }, "kabe habe bolo", { url: at, singer: "" });
    expect(whoSings(auto, one).get("kabe habe bolo")!.slice(-1)[0]).toEqual({ rel: at, url: at, singer: "youtu.be", note: "" });
    // a song that had nothing; and the same page again only says who sings
    const two = withLink(withLink(one, "guru carana padma", { url: at, singer: "" }), "guru carana padma", { url: at, singer: "Aindra" });
    expect(whoSings(auto, two).get("guru carana padma")).toEqual([{ rel: at, url: at, singer: "Aindra", note: "youtu.be" }]);
    expect(withoutLink(two, "guru carana padma", at)).toEqual(one);
    // (and they are not among the recordings of a singer)
    expect(bySinger(auto, two, new Map()).flatMap((s) => s.list)).toHaveLength(rels.length);
  });
  it("puts a new one in the folder of its singer, however it is written", () => {
    expect(["Kṛṣṇa Dāsa", "krishna das", "zeta", "", "Aindra Prabhu "].map((s) => folderOf(s, rels, singers))).toEqual(["Krishna das", "Krishna das", "Zeta", "Others", "Aindra Prabhu"]);
    expect(folderOf("", ["Loose.mp3", "Zeta/a.mp3"])).toBe("");
  });
  it("shows a file by its name", () => {
    expect(fileName("Magala artic songs/6A krsna_hoite.M4a.Mp3")).toBe("6A krsna hoite");
  });
});

describe("all the recordings of a singer", () => {
  const of = ["Krishna das/Navadvipa/02 Jaya radhe.mp3", "Krishna das/Navadvipa/10 Hare krsna kirtana.mp3", "Krishna das/Navadvipa/3 Kabe habe bolo.mp3", "Aindra/Kabe habe bolo.mp3", "Krishna das/Kabe habe bolo.mp3", "Krishna das/Kabe habe bolo 2.mp3", "Loose.mp3"];
  const auto = new Map(of.map((rel) => [rel, /Kabe/.test(rel) ? ["kabe habe bolo"] : []]));
  const list = bySinger(auto, { singers: { Aindra: "Aindra Prabhu" } }, new Map([["kabe habe bolo", "Kabe Ha’be Bôlô"]]));
  it("goes by singers, those of nobody known the last, in the order of the disc", () => {
    expect(list.map((s) => [s.singer, s.list.length])).toEqual([["Aindra Prabhu", 1], ["Krishna das", 5], ["", 1]]);
    expect(list[1].list.map((r) => r.title)).toEqual(["Kabe Ha’be Bôlô", "Kabe Ha’be Bôlô", "Jaya radhe", "Kabe Ha’be Bôlô", "Hare krsna kirtana"]);
  });
  it("says the disc, and the file only of two of a disc that are called the same", () => {
    expect(list[1].list.map((r) => r.note)).toEqual(["Kabe habe bolo", "Kabe habe bolo 2", "Navadvipa", "Navadvipa", "Navadvipa"]);
    expect(list[0].list[0].note).toBe("");
  });
  it("finds one by the song, the singer, the disc or the file, with the last word half typed", () => {
    const all = list.flatMap((s) => s.list);
    expect(findSung(all, "krishna kirt").map((r) => r.rel)).toEqual([of[1]]);
    expect(findSung(all, "kabe ha’be")).toHaveLength(4);
    expect(findSung(all, "navadvipa")).toHaveLength(3);
    expect(findSung(all, " ")).toHaveLength(7);
    expect([hasWhole(" muni maharaja mana", "maha man"), hasWhole(" muni maharaja mana", "muni maha")]).toEqual([false, true]);
  });
});

describe("what the user calls a recording", () => {
  const rel = "Srila prabhupada/Ovinda.Mp3", other = "Srila prabhupada/04 Kabe habe bolo.Mp3", temple = "Radha krsna temple/Govinda jai jai.Mp3";
  const auto = new Map<string, string[]>([[rel, []], [other, ["kabe habe bolo"]], [temple, []]]);
  const names = new Map([["kabe habe bolo", "Kabe Ha’be Bôlô"], ["brahma samhita", "Śrī Brahma-saṁhitā"]]);
  const none: SongChoices = { singers: { "Srila prabhupada": "Śrīla Prabhupāda", "Radha krsna temple": "Radha Krishna Temple (London)" }, groups: { [temple]: "*kirtan" } };
  const singers = ["Śrīla Prabhupāda", "Radha Krishna Temple (London)"];
  const one = callIt(none, rel, "Ovinda", "  Govindam  Ādi Puruṣam ", "radha krishna temple (london)", singers);
  it("is its title and its singer from then on, among those of that singer", () => {
    expect(one.called).toEqual({ [rel]: { title: "Govindam Ādi Puruṣam", singer: "Radha Krishna Temple (London)" } });
    expect([one.groups, one.singers]).toEqual([none.groups, none.singers]);
    expect(bySinger(auto, one, names).map((s) => [s.singer, s.list.map((r) => r.title)])).toEqual([["Radha Krishna Temple (London)", ["Govinda jai jai", "Govindam Ādi Puruṣam"]], ["Śrīla Prabhupāda", ["Kabe Ha’be Bôlô"]]]);
  });
  it("is found by its title, by its file and by its song", () => {
    const two = choose(one, auto, rel, "brahma samhita", true), all = bySinger(auto, two, names).flatMap((s) => s.list);
    for (const typed of ["adi purusam", "ovinda", "brahma samhita", "london govindam"]) expect(findSung(all, typed).map((r) => r.rel)).toEqual([rel]);
    expect(whoSings(auto, two).get("brahma samhita")).toEqual([{ rel, singer: "Radha Krishna Temple (London)", title: "Govindam Ādi Puruṣam", note: "" }]);
  });
  it("does not write down what it is called anyway, nor an empty title", () => {
    expect(callIt(none, other, plainTitle(other, ["kabe habe bolo"], names), "Kabe Ha’be Bôlô", "srila prabhupada", singers).called).toEqual({});
    expect(callIt(one, rel, "Ovinda", " ", "Śrīla Prabhupāda", singers).called).toEqual({});
    expect([plainTitle(other, [], names), plainTitle(rel, ["not there"], names)]).toEqual(["Kabe habe bolo", "Ovinda"]);
  });
  it("can be of a new singer, or of nobody known", () => {
    expect(whoIn(rel, callIt(none, rel, "Ovinda", "", "George Harrison", singers))).toBe("George Harrison");
    const nobody = callIt(none, rel, "Ovinda", "", "", singers);
    expect([nobody.called, whoIn(rel, nobody)]).toEqual([{ [rel]: { singer: "" } }, ""]);
  });
  it("goes back to how it was, and leaves the others", () => {
    const two = callIt(one, other, "Kabe Ha’be Bôlô", "Otra", "Śrīla Prabhupāda", singers);
    expect(asItIs(two, rel).called).toEqual({ [other]: { title: "Otra" } });
    expect(asItIs(none, rel)).toEqual({ ...none, called: {} });
  });
});

describe("which song it is, said by the user", () => {
  const rel = "Rasika dasi/Kabe habe bolo.Mp3", loose = "Otros/Raro 7.Mp3";
  const auto = new Map<string, string[]>([[rel, ["kabe habe bolo"]], [loose, []]]);
  const names = new Map([["kabe habe bolo", "Kabe Ha’be Bôlô"], ["gurvastakam", "Śrī Gurvāṣṭakam"]]);
  const none: SongChoices = { groups: { [loose]: "*kirtan" } };
  const at = (c: SongChoices, r: string) => [...whoSings(auto, c)].filter(([, l]) => l.some((x) => x.rel === r)).map(([k]) => k);
  it("changes from one song to another, and is in no group once it has one", () => {
    expect(at(ofSongs(none, auto, rel, ["gurvastakam"]), rel)).toEqual(["gurvastakam"]);
    const put = ofSongs(none, auto, loose, ["gurvastakam", "kabe habe bolo"]);
    expect([at(put, loose).sort(), put.groups]).toEqual([["gurvastakam", "kabe habe bolo"], {}]);
  });
  it("can be left in none, and given back what its name says", () => {
    const out = ofSongs(none, auto, rel, []);
    expect([at(out, rel), out.groups]).toEqual([[], none.groups]);
    expect(at(ofSongs(out, auto, rel, ["kabe habe bolo"]), rel)).toEqual(["kabe habe bolo"]);
  });
  it("takes its title with it, but not one the user made up", () => {
    const after = (title: string) => titleAfter(title, rel, ["kabe habe bolo"], ["gurvastakam"], names);
    expect([after("Kabe Ha’be Bôlô"), after("kabe habe bolo"), after(" "), after("Navadvīpa 2006")]).toEqual(["Śrī Gurvāṣṭakam", "Śrī Gurvāṣṭakam", "Śrī Gurvāṣṭakam", "Navadvīpa 2006"]);
    expect(titleAfter("Kabe Ha’be Bôlô", rel, ["kabe habe bolo"], [], names)).toBe("Kabe habe bolo");
  });
  it("is an audio by the end of its name", () => {
    expect(["C:\\a\\b.MP3", "x.opus", "cover.jpg", "mp3"].map(isAudio)).toEqual([true, true, false, false]);
  });
});
