import { describe, expect, it } from "vitest";
import { namesPlace, placeCalled, placeKeys, placeZone, saysPlace, textKeys, placeFind } from "./places";

const named = (field: string, name: string, aka = "") => namesPlace(textKeys(field), placeKeys({ name, aka }));

describe("the place a record names", () => {
  it("knows the other ways of writing it", () => {
    expect(named("Śrī Khaṇḍa (Burdwan)", "Śrīkhaṇḍa", "Śrī Khaṇḍa")).toBe(true);
    expect(named("Ambikā", "Kālnā (Ambikā)")).toBe(true);
    expect(named("Māyāpura", "Navadvīpa / Māyāpur")).toBe(true);
    expect(named("Nīlācala", "Jagannātha Purī", "Puri, Nīlācala")).toBe(true);
  });
  it("does not take the area in brackets for a name", () => {
    expect(named("Vṛndāvana", "Brahma-kuṇḍa (Vṛndāvana)", "Brahma-kunda")).toBe(false);
    expect(named("Vraja", "Ādi-kedāranātha", "Kedaranatha (Vraja), Adi-kedaranatha")).toBe(false);
    expect(named("Brahma-kuṇḍa, Vṛndāvana", "Brahma-kuṇḍa (Vṛndāvana)")).toBe(true);
    expect(named("Kedāranātha", "Ādi-kedāranātha", "Kedaranatha (Vraja)")).toBe(true);
    expect(named("Vṛndāvana", "Vṛndāvana")).toBe(true);
  });
});

describe("the area of a place", () => {
  it("one without a point goes where its region says", () => {
    const at = (region: string) => placeZone({ lat: null, lon: null, region, location: "", name: "Go-ghāṭa (Govardhana)" });
    expect(at("Govardhana, Vraja")).toEqual({ zone: "vraja", area: "govardhana" });
    // (Rādhā-kuṇḍa has a folder of its own, with a point and without)
    expect(at("Rādhā-kuṇḍa, Vraja")).toEqual({ zone: "vraja", area: "radhakunda" });
    const near = (region: string) => placeZone({ lat: 27.5139, lon: 77.4766, region, location: "", name: "Uddhava-kuṇḍa" }).area;
    expect([near("Rādhā-kuṇḍa, Vraja"), near("Govardhana, Vraja")]).toEqual(["radhakunda", "govardhana"]);
    expect(at("Vraja")).toEqual({ zone: "vraja", area: "rest" });
  });
});

describe("two places called the same", () => {
  const says = (field: string, name: string) => saysPlace(field, textKeys(field), { name, aka: "" });
  it("are told apart by the area said beside the name", () => {
    const field = "Orissa (birth); Vṛndāvana (Brahma-kuṇḍa); Jaipur (Govindajī); Govardhana";
    expect(says(field, "Brahma-kuṇḍa (Vṛndāvana)")).toBe(true);
    expect(says(field, "Brahma-kuṇḍa (Govardhana)")).toBe(false);
    expect(says("Kāśī (Gaṇeśa-mahallā by Brahma-kuṇḍa)", "Brahma-kuṇḍa (Vṛndāvana)")).toBe(false);
  });
  it("also in Navadvīpa-dhāma: the maṭha of Māyāpura is not the one of Calcutta, nor that of Navadvīpa the one of Mathurā", () => {
    expect(says("Śrī Caitanya Maṭha, Māyāpura; later the Śrī Caitanya Gauḍīya Maṭha (Calcutta)", "Caitanya Gauḍīya Maṭha (Māyāpura)")).toBe(false);
    expect(says("Māyāpura (Śrī Caitanya Maṭha, his samādhi)", "Caitanya Maṭha (Māyāpura)")).toBe(true);
    expect(says("Navadvīpa (dīkṣā 1947); in charge of Keśavajī Gauḍīya Maṭha, Mathurā", "Keśavajī Gauḍīya Maṭha (Navadvīpa)")).toBe(false);
  });
  it("in Bengal the records say the name alone", () => expect(says("Jhāmaṭapura", "Jhāmaṭapura (Bardhamān)")).toBe(true));
});

describe("the saved place of a point of the map", () => {
  const places = [
    { name: "Brahma-kuṇḍa (Vṛndāvana)", aka: "Brahma-kunda" },
    { name: "Dakṣiṇa-mathurā (Madurai)", aka: "" },
    { name: "Gambhīrā", aka: "Rādhākānta-maṭha" },
    { name: "Mathurā", aka: "Mathura, Mathurā-maṇḍala" },
    { name: "Māyāpur", aka: "" },
    { name: "Navadvīpa-dhāma", aka: "Navadvīpa, Nadia" },
    { name: "Vṛndāvana", aka: "" },
  ];
  it("is the one called so, not one that has the word in it", () => {
    expect(placeCalled("Vṛndāvana", places)?.name).toBe("Vṛndāvana");
    expect(placeCalled("Mathurā", places)?.name).toBe("Mathurā");
    expect(placeCalled("Navadvīpa / Māyāpur", places)?.name).toBe("Navadvīpa-dhāma");
    expect(placeCalled("Dhākā", places)).toBeUndefined();
  });
});

describe("how a tīrtha is looked for in the library", () => {
  it("by each of its names, as phrases, the long ones first", () => {
    expect(placeFind({ name: "Kheturī", aka: "Kheturi, Kheturi-grāma" })).toBe('"kheturi" OR "kheturi grama"');
    expect(placeFind({ name: "Gayā", aka: "" })).toBe('"gaya"');
    // (that of another place of the same name: with where it is)
    expect(placeFind({ name: "Govindadeva Temple (Rādhā-kuṇḍa)", aka: "" })).toContain("govindadeva temple");
  });
  it("not by the names that are said much more of something else", () => {
    // «khaṇḍa» is a part of a book, «Ambikā» a goddess, «kaṭaka» a bracelet
    expect(placeFind({ name: "Śrīkhaṇḍa", aka: "Srikhanda, Khaṇḍa" })).toBe('"srkhanda"');
    expect(placeFind({ name: "Ambikā-Kālnā", aka: "Ambikā, Kālnā" })).toBe('"ambika kalna" OR "kalna"');
    expect(placeFind({ name: "Kaṭaka", aka: "Cuttack" })).toBe('"cuttack"');
    // «gambhīra» is also deep, and Maheśa is Śiva: only where their place is said
    expect(placeFind({ name: "Gambhīrā", aka: "" })).toContain("nilacala");
    expect(placeFind({ name: "Maheśa", aka: "Mahesh" })).toContain("pippalai");
  });
});
