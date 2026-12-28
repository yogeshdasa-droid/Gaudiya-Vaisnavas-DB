import { describe, expect, it } from "vitest";
import { groupOf, heardAs, nearGroups, nearSongs, ownGroups, placed, putBack, putInGroup, putInSong, renameGroup } from "./looseSongs";
import { Known, knownBy, SongChoices, songKey } from "./songAudio";

const song = (name: string, first = ""): Known => ({ key: songKey(name), sounds: knownBy(name, first) });
const songs = [
  song("Hari Hari! Kabe Mora Habe Henô Dina", "hari hari! kabe mora habe henô dina"),
  song("Hari Hari! Kabe Mora Hôibe Sudina?", "hari hari! kabe mora hôibe sudina?"),
  song("Hā Hā Mora Gaura-kiśora", "hā hā mora gaura-kiśora"),
  song("Śrī Dāmodarāṣṭakam", "namāmīśvaraṁ sac-cid-ānanda-rūpaṁ"),
  song("Bhajahũ Re Mana", "bhajahũ re mana, śrī-nanda-nandana"),
];

describe("the group of a recording of no song", () => {
  const all = (group: string | null, names: string[]) => expect(names.map((n) => [n, groupOf(`Someone/${n}.Mp3`)])).toEqual(names.map((n) => [n, group]));
  it("knows the great mantra, however it is written", () => all("*maha", ["Hare krsna", "Maha mantra 01", "Mana mantra2", "Hare krishna mantra  raga desh", "Hare krsna kirtana", "Hare krsna maha mantra"]));
  it("knows the kīrtanas, by that word or by having only names", () => all("*kirtan", ["Kirtan 3", "Big gaudiya kirttans", "Parikrama kirtan ii", "Radha ramana hari govinda jai", "Nitai gauranga", "Radhe radhe 01", "Krishna krishna"]));
  it("knows the prayers and mantras", () => all("*prayers", ["Prayers before sb 1 ", "Maha mrityun jaya mantra", "Stotras", "Pranama prayers"]));
  it("knows the songs of the Gīta-govinda, said or not", () => {
    all("*gita", ["Gita-govinda_song19_priye carusile", "Candana carcita", "Yahi madhava2", "Mam iyam calita"]);
    expect(groupOf("Muni maharaja/Gīta govinda/Harim eka-rasam ciram.Mp3")).toBe("*gita");
  });
  it("says nothing of the rest", () => all(null, ["Krsna jinlka", "Sab se oonchi prem sagai", "Madhava he", "Unknown bhajan", "Bhajans", "Blessings", "(Opera) 1", "Hari hari kabe mora"]));
});

describe("the songs that sound like it", () => {
  const near = (name: string, ...not: string[]) => nearSongs(`Someone/${name}.Mp3`, songs, 3, not);
  it("says the two that begin so", () => expect(near("Hari hari kabe mora iii")).toEqual(["hari hari kabe mora habe heno dina", "hari hari kabe mora hoibe sudina"]));
  it("says one that is some letters away, and not what is another one", () => {
    expect(near("Kaha mora gaura kisora")).toEqual(["ha ha mora gaura kisora"]);
    expect([near("Sri gadadharastakam"), near("Hare krsna"), near("Bhajans"), near("Thumaka thumaka paga")]).toEqual([[], [], [], []]);
  });
  it("does not say again the one that the user took it from", () => expect(near("Hari hari kabe mora", "hari hari kabe mora habe heno dina")).toEqual(["hari hari kabe mora hoibe sudina"]));
  it("goes by the title that the user gave it", () => {
    const rel = "Someone/Unknown bhajan.Mp3", called = { called: { [rel]: { title: "Bhajahu re mana / live" } } };
    expect([nearSongs(heardAs({}, rel), songs), nearSongs(heardAs(called, rel), songs)]).toEqual([[], ["bhajahu re mana"]]);
  });
  it("says a group of the user too", () => expect(nearGroups("A/Krsna jinka naam.Mp3", ["Kṛṣṇa Jinakā Nāma Hai", "Charlas"])).toEqual(["Kṛṣṇa Jinakā Nāma Hai"]));
});

describe("putting them somewhere", () => {
  const auto = new Map<string, string[]>([["A/Krsna jinlka.Mp3", []], ["A/Hare krsna.Mp3", []], ["A/Kabe.Mp3", ["kabe"]]]);
  const none: SongChoices = { singers: { A: "Aindra" } };
  const odd = "A/Krsna jinlka.Mp3", maha = "A/Hare krsna.Mp3";
  it("in a group: of those there are, or of his own, which is one however he types it", () => {
    const one = putInGroup(none, auto, [odd], " Para la noche ");
    expect(one).toEqual({ singers: { A: "Aindra" }, of: undefined, groups: { [odd]: "Para la noche" } });
    const two = putInGroup(one, auto, [maha], "para la noche");
    expect([placed(two, odd), placed(two, maha), ownGroups(two)]).toEqual(["Para la noche", "Para la noche", ["Para la noche"]]);
    expect(putInGroup(one, auto, [odd], "*kirtan").groups).toEqual({ [odd]: "*kirtan" });
  });
  it("does not write down what its name says, and can take it out of there", () => {
    expect(putInGroup(none, auto, [maha], "*maha").groups).toEqual({});
    const out = putInGroup(none, auto, [maha], "");
    expect([out.groups, placed(out, maha)]).toEqual([{ [maha]: "" }, ""]);
  });
  it("in a song it is in no group, and in a group it is of no song", () => {
    const one = putInSong(putInGroup(none, auto, [odd], "Charlas"), auto, odd, "kabe");
    expect([one.of, one.groups]).toEqual([{ [odd]: ["kabe"] }, {}]);
    const two = putInGroup(one, auto, [odd, "A/Kabe.Mp3"], "Charlas");
    expect([two.of, two.groups]).toEqual([{ [odd]: [], "A/Kabe.Mp3": [] }, { [odd]: "Charlas", "A/Kabe.Mp3": "Charlas" }]);
  });
  it("is undone, and leaves what was put after", () => {
    const one = putInGroup(none, auto, [odd], "Charlas"), two = putInSong(one, auto, maha, "kabe");
    const back = putBack(two, none, [odd]);
    expect([back.of, back.groups]).toEqual([{ [maha]: ["kabe"] }, {}]);
    expect(putBack(two, one, [maha]).groups).toEqual({ [odd]: "Charlas" });
  });
  it("changes the name of a group; none, and it stays", () => {
    const one = putInGroup(none, auto, [odd, maha], "Charlas");
    expect(ownGroups(renameGroup(one, "Charlas", " Pláticas "))).toEqual(["Pláticas"]);
    expect(renameGroup(one, "Charlas", "  ")).toBe(one);
  });
});
