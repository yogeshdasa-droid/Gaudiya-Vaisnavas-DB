import { describe, expect, it } from "vitest";
import { namesPlace, placeCalled, placeKeys, textKeys } from "./places";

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
