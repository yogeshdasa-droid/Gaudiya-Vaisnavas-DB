import { describe, expect, it } from "vitest";
import type { PersonListItem, Picture, Place } from "./api";
import { albumOf, rowsOf, saysOf, shotsOf } from "./gallery";

const person = (id: number, name: string, tags = "", aka = "") => ({ id, name, aka, tags }) as PersonListItem;
const place = (id: number, name: string) => ({ id, name, aka: "Radhakund" }) as Place;
const pic = (role: Picture["role"], id: number, owner: number, key: string, name = ""): Picture => ({ role, id, owner, name, key, w: 100, h: 100 });

const persons = [person(1, "Śrī Rūpa Gosvāmī"), person(2, "Śrīla Jīva Gosvāmī", "", "Jīva"), person(3, "Śrī Govindajī", "Favoritas, Deidades")];
const places = [place(1, "Rādhā-kuṇḍa")];
const album = albumOf(
  [
    pic("photo", 1, 1, "rupa"),
    pic("photo", 3, 3, "govinda"),
    pic("image", 9, 1, "samadhi", "The samādhi of Rūpa Gosvāmī.jpg"),
    pic("image", 8, 2, "govinda", "Śrī Govindajī in Jaipur"),
    pic("image", 7, 2, "hoja", "página"),
    pic("image", 6, 99, "gone"),
    pic("placephoto", 1, 1, "kunda"),
    pic("placeimage", 4, 1, "samadhi", "anterior"),
    pic("placeimage", 5, 1, "kunda", "Rādhā-kuṇḍa.jpg"),
  ],
  persons,
  places,
);
const keys = (l: ReturnType<typeof shotsOf>) => l.map((s) => s.pic.key);

describe("the pictures of the Gallery", () => {
  it("by the letter of whose they are («Śrī» does not count), each one once, without the pages nor those of a record in the trash", () => {
    expect(keys(shotsOf(album, "all"))).toEqual(["govinda", "kunda", "samadhi", "rupa"]);
    expect(shotsOf(album, "all").map((s) => s.letter)).toEqual(["G", "R", "R", "R"]);
  });
  it("a picture of several says all of them, and what it shows if any of them says it", () => {
    const [g, , s] = shotsOf(album, "all");
    expect(g.owners.map((o) => o.name)).toEqual(["Śrī Govindajī", "Śrīla Jīva Gosvāmī"]);
    expect(g.caption).toBe("Śrī Govindajī in Jaipur");
    expect(s.owners.map((o) => o.kind)).toEqual(["place", "person"]);
    expect(s.caption).toBe("The samādhi of Rūpa Gosvāmī");
  });
  it("of each kind, under one of that kind", () => {
    expect(keys(shotsOf(album, "person"))).toEqual(["govinda", "rupa", "samadhi"]);
    expect(shotsOf(album, "person")[0].owners[0].name).toBe("Śrīla Jīva Gosvāmī");
    expect(keys(shotsOf(album, "deity"))).toEqual(["govinda"]);
    expect(keys(shotsOf(album, "place"))).toEqual(["kunda", "samadhi"]);
    expect(keys(shotsOf(album, "page"))).toEqual(["hoja"]);
  });
  it("found by the names, the other names and what they show, with marks or without them", () => {
    expect(keys(shotsOf(album, "all", "rupa"))).toEqual(["samadhi", "rupa"]);
    expect(keys(shotsOf(album, "all", "samadhi rupa"))).toEqual(["samadhi"]);
    expect(keys(shotsOf(album, "all", "radhakund"))).toEqual(["kunda", "samadhi"]);
    expect(keys(shotsOf(album, "all", "jaipur"))).toEqual(["govinda"]);
    expect(keys(shotsOf(album, "all", "zzz"))).toEqual([]);
  });
  it("the name of a file is not what it shows", () => {
    expect(saysOf("vp86-front-shortedge-320.webp")).toBe("");
    expect(saysOf("IMG_1234.jpg")).toBe("");
    expect(saysOf("Prajana Kesava.bmp")).toBe("Prajana Kesava");
    expect(saysOf("Viśrāma-ghāṭa (2).jpg")).toBe("Viśrāma-ghāṭa (2)");
  });
});

describe("the rows", () => {
  const all = [[300, 200], [200, 300], [400, 200], [0, 0], [100, 100], [5000, 100], [100, 5000], [120, 100]].map(([w, h]) => ({ w, h }));
  const { rows, height } = rowsOf(all, 700, 200, 10, 40);
  it("every picture once and in its order, each row as wide as the page and no taller than asked", () => {
    expect(rows.flatMap((r) => r.boxes.map((_, i) => r.from + i))).toEqual(all.map((_, i) => i));
    for (const r of rows.slice(0, -1)) {
      const last = r.boxes[r.boxes.length - 1];
      expect(last.left + last.width).toBeCloseTo(700, 3);
      expect(r.height).toBeLessThanOrEqual(200);
    }
    expect(rows[rows.length - 1].height).toBeLessThanOrEqual(200);
    expect(height).toBeCloseTo(rows.reduce((n, r) => n + r.height + 40, 0), 3);
  });
  it("whole: as wide for its height as it is, but for a strip", () => {
    expect(rows[0].boxes[0].width / rows[0].height).toBeCloseTo(1.5, 5);
    expect(rows[0].boxes[1].width / rows[0].height).toBeCloseTo(2 / 3, 5);
  });
  it("nothing to show, or no width yet", () => {
    expect(rowsOf([], 700, 200, 10, 40)).toEqual({ rows: [], height: 0 });
    expect(rowsOf(all, 0, 200, 10, 40).rows).toEqual([]);
    expect(rowsOf([{ w: 900, h: 100 }], 150, 200, 10, 40).rows[0].boxes[0].width).toBeCloseTo(150, 5);
  });
});
