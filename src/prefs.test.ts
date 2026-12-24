import { beforeEach, describe, expect, it, vi } from "vitest";

const setPrefCall = vi.fn((_name: string, _value: string | null) => Promise.resolve());
let inDatabase: () => Promise<Record<string, string>> = () => Promise.resolve({});
vi.mock("./api", () => ({ api: { getPrefs: () => inDatabase(), setPref: (n: string, v: string | null) => setPrefCall(n, v) } }));

beforeEach(() => {
  vi.resetModules();
  setPrefCall.mockClear();
  vi.unstubAllGlobals();
});
/** what the window remembers, as localStorage gives it */
const windowHas = (kept: Record<string, string>) =>
  vi.stubGlobal("localStorage", Object.defineProperty({ ...kept }, "getItem", { value: (k: string) => kept[k] ?? null, enumerable: false }));

describe("the orders made by hand, from the window to the database", () => {
  it("brings the favourites, the texts of each record and «Mi paramparā»; nothing else", async () => {
    const { toBring } = await import("./prefs");
    const kept: [string, string][] = [
      ["favOrder", "[3,1,2]"],
      ["docOrder:12", "[9,8]"],
      ["docOrder:13", "[]"],
      ["docOrder:14", "[broken"],
      ["bio.myLine", "1139"],
      ["bio.theme", '"dark"'],
    ];
    expect(toBring(kept, {})).toEqual([["favOrder", "[3,1,2]"], ["docOrder:12", "[9,8]"], ["myLine", "1139"]]);
  });
  it("what the database already has is not written over", async () => {
    const { toBring } = await import("./prefs");
    expect(toBring([["favOrder", "[1]"], ["bio.myLine", "5"]], { favOrder: "[2]" })).toEqual([["myLine", "5"]]);
  });
  it("is done once", async () => {
    windowHas({ favOrder: "[3,1]" });
    inDatabase = () => Promise.resolve({});
    await (await import("./prefs")).loadPrefs();
    expect(setPrefCall.mock.calls).toEqual([["favOrder", "[3,1]"], ["brought", "1"]]);
    vi.resetModules();
    setPrefCall.mockClear();
    inDatabase = () => Promise.resolve({ brought: "1" });
    await (await import("./prefs")).loadPrefs();
    expect(setPrefCall).not.toHaveBeenCalled();
  });
  it("a failed read brings nothing and is tried again", async () => {
    windowHas({ favOrder: "[3,1]" });
    inDatabase = () => Promise.reject(new Error("busy"));
    const prefs = await import("./prefs");
    const failed = vi.fn();
    prefs.setPrefsError(failed);
    await prefs.loadPrefs();
    expect(failed).toHaveBeenCalledTimes(1);
    expect(setPrefCall).not.toHaveBeenCalled();
    inDatabase = () => Promise.resolve({});
    await prefs.loadPrefs();
    expect(setPrefCall).toHaveBeenCalledWith("favOrder", "[3,1]");
  });
});
