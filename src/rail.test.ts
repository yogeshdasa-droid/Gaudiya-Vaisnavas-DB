import { describe, expect, it } from "vitest";
import { RAIL_DEFAULT, railLayout } from "./components/Rail";

describe("the buttons of the bar", () => {
  it("without anything saved: 20 buttons, the History hidden", () => {
    const l = railLayout(null);
    expect(l.order).toEqual(RAIL_DEFAULT.order);
    expect(l.order.length).toBe(20);
    expect(l.place.history).toBe("hidden");
  });
  it("a bar saved before the Tree, Vaṁśa and the videos were tabs: they are dropped, and the order and the places kept", () => {
    const l = railLayout({ order: ["tree", "lineage", "videos", "calendar", "persons"], place: { tree: "people", lineage: "people", calendar: "library", videos: "katha" } });
    expect(l.order.filter((k) => ["tree", "vamsa", "videos", "katha"].includes(k))).toEqual([]);
    expect(l.order.filter((k) => ["lineage", "calendar", "persons"].includes(k))).toEqual(["lineage", "calendar", "persons"]);
    expect(l.place.calendar).toBe("library");
    expect([...l.order].sort()).toEqual([...RAIL_DEFAULT.order].sort());
    // (the songs, that were a tab of the audios, beside them)
    expect(railLayout({ order: ["audios", "verses"], place: { audios: "library" } }).place.songs).toBe("katha");
    expect(l.order[l.order.indexOf("audios") + 1]).toBe("songs");
  });
  it("Linaje hidden but not the Tree: the button comes back, for the Tree is reached by it; all hidden: it stays hidden", () => {
    expect(railLayout({ place: { lineage: "hidden", tree: "people" } }).place.lineage).toBe("people");
    expect(railLayout({ place: { audios: "hidden", videos: "library" } }).place.audios).toBe("library");
    expect(railLayout({ place: { lineage: "hidden", tree: "hidden", vamsa: "hidden" } }).place.lineage).toBe("hidden");
    // (saved since: Linaje hidden, and nothing said of the others)
    expect(railLayout({ place: { lineage: "hidden" } }).place.lineage).toBe("hidden");
  });
});
