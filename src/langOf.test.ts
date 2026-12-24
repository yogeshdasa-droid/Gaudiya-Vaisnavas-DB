import { describe, expect, it } from "vitest";
import { langOf } from "./langOf";

describe("the language of a text", () => {
  it("English, Spanish, and verses that are neither", () => {
    expect(langOf("He was the son of a brāhmaṇa and lived in the village with his mother.")).toBe("en");
    expect(langOf("Era hijo de un brāhmaṇa y vivía en la aldea con su madre.")).toBe("es");
    expect(langOf("tasmād guruṁ prapadyeta jijñāsuḥ śreya uttamam śābde pare ca niṣṇātaṁ brahmaṇy upaśamāśrayam")).toBe("sa");
    expect(langOf("")).toBe("sa");
  });
});
