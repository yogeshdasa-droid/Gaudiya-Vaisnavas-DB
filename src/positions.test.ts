import { beforeEach, describe, expect, it, vi } from "vitest";

const calls = { getPrefs: vi.fn(), setPref: vi.fn(), audioTexts: vi.fn(), audioLists: vi.fn() };
vi.mock("./api", () => ({ api: calls }));
const remembered = (v: Record<string, string>) => vi.stubGlobal("localStorage", { getItem: (k: string) => v[k] ?? null, setItem: () => {} });

beforeEach(() => {
  vi.resetModules();
  for (const f of Object.values(calls)) f.mockReset().mockResolvedValue(undefined);
  calls.getPrefs.mockResolvedValue({ brought: "1" });
  remembered({});
});

describe("where a recording was left", () => {
  it("not at the very beginning nor at the end", async () => {
    const { withLeft } = await import("./positions");
    const at = (s: number, d = 3600) => Object.keys(withLeft({}, "a", { s, d, t: 1 })).length;
    expect([at(5), at(60), at(3590), at(3590, 0)]).toEqual([0, 1, 0, 1]);
    expect(withLeft({ a: { s: 60, d: 3600, t: 1 } }, "a", { s: 3595, d: 3600, t: 2 })).toEqual({});
  });
  it("the oldest ones go when there are too many", async () => {
    const { withLeft } = await import("./positions");
    expect(Object.keys(withLeft({ a: { s: 60, d: 0, t: 5 }, b: { s: 60, d: 0, t: 1 } }, "c", { s: 60, d: 0, t: 9 }, 2)).sort()).toEqual(["a", "c"]);
  });
  it("what the window remembered is brought once, by the name of the file", async () => {
    remembered({ "bio.audioPos": JSON.stringify({ "Ingles/Year 2001/A B.mp3": 754.4 }) });
    const { loadLefts, leftAt } = await import("./positions");
    await loadLefts();
    expect(calls.setPref).toHaveBeenCalledWith("audioLeft", JSON.stringify({ "a b.mp3": { s: 754, d: 0, t: 0 } }));
    expect(leftAt("Otra carpeta/A B.mp3")).toBe(754);
  });
  it("what the database has is not written over by it", async () => {
    calls.getPrefs.mockResolvedValue({ brought: "1", audioLeft: '{"x.mp3":{"s":30,"d":90,"t":7}}' });
    remembered({ "bio.audioPos": '{"y.mp3":40}' });
    const { loadLefts, leftAt } = await import("./positions");
    await loadLefts();
    expect(calls.setPref).not.toHaveBeenCalled();
    expect([leftAt("x.mp3"), leftAt("y.mp3")]).toEqual([30, 0]);
  });
  it("nothing is written if what there is could not be read", async () => {
    calls.getPrefs.mockRejectedValue(new Error("busy"));
    const { loadLefts, keepLeft } = await import("./positions");
    await loadLefts();
    keepLeft("a.mp3", 100, 3600);
    expect(calls.setPref).not.toHaveBeenCalled();
  });
});
