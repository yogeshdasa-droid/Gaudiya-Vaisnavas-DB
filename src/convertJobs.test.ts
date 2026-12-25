import { beforeEach, describe, expect, it, vi } from "vitest";

const calls: string[] = [];
let answer: (path: string) => Promise<unknown> = async (path) => ({ key: "0f", title: `T ${path}`, author: "A", kind: "listo", pages: 3, quality: 1, verses: 0, parts: 1, preview: "" });
vi.mock("@tauri-apps/api/event", () => ({ listen: async () => () => {} }));
vi.mock("./api", () => ({
  api: {
    convertBook: (path: string) => (calls.push(path), answer(path)),
    convertStop: async () => {},
    convertAdd: async (_: string, title: string) => ({ id: 7, epub: `${title}.epub`, failed: null }),
  },
}));

const settle = () => new Promise((r) => setTimeout(r, 5));

describe("the PDFs to convert", () => {
  beforeEach(() => {
    vi.resetModules();
    calls.length = 0;
  });
  it("one after another, and only the PDFs", async () => {
    const { convert, add } = await import("./convertJobs");
    const seen: string[] = [];
    let last = null as Parameters<typeof add>[0] | null;
    convert(["C:\\uno.pdf", "C:\\foto.jpg", "C:\\dos.PDF"], (j) => (seen.push(`${j.name} ${j.state}`), (last = j)));
    convert(["C:\\uno.pdf"], () => {});
    await settle();
    expect(calls).toEqual(["C:\\uno.pdf", "C:\\dos.PDF"]);
    expect(seen).toEqual(["uno.pdf read", "dos.PDF read"]);
    expect(await add({ ...last!, title: " Kṛṣṇa " })).toMatchObject({ state: "added", id: 7, epub: "Kṛṣṇa.epub" });
  });
  it("one that cannot be read does not stop the others; one that is stopped goes away", async () => {
    const { convert } = await import("./convertJobs");
    const seen: string[] = [];
    const was = answer;
    answer = (p) => (p.includes("malo") ? Promise.reject("No hay texto") : p.includes("parado") ? Promise.reject("") : was(p));
    convert(["malo.pdf", "parado.pdf", "bueno.pdf"], (j) => seen.push(`${j.name} ${j.state} ${j.error ?? ""}`.trim()));
    await settle();
    answer = was;
    expect(seen).toEqual(["malo.pdf failed No hay texto", "bueno.pdf read"]);
  });
  it("says how long is left when it can", async () => {
    const { minutesLeft } = await import("./convertJobs");
    expect(minutesLeft({ done: 0, of: 100, since: 0 }, 60000)).toBeNull();
    expect(minutesLeft({ done: 10, of: 100, since: 0 }, 60000)).toBe(9);
    expect(minutesLeft({ done: 100, of: 100, since: 0 }, 60000)).toBe(0);
  });
});
