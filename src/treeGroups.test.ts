import { describe, expect, it } from "vitest";
import { groupName, keptGroup } from "./treeGroups";

describe("the names of the groups of the Tree", () => {
  it("in the language of the app", () => {
    expect([groupName("Rama de Advaita", "en"), groupName("Rama de Advaita", "es")]).toEqual(["Advaita's branch", "Rama de Advaita"]);
  });
  it("one of his own, as it is", () => expect(groupName("Los de Purī", "en")).toBe("Los de Purī"));
  it("kept in one language, whichever it was chosen in", () => {
    expect([keptGroup("Advaita's branch "), keptGroup("Rama de Advaita"), keptGroup(" Los de Purī "), keptGroup("")]).toEqual(["Rama de Advaita", "Rama de Advaita", "Los de Purī", ""]);
  });
});
