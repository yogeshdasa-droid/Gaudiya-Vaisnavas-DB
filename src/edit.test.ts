import { describe, expect, it, vi } from "vitest";
import { saveOver } from "./edit";

/** the database refuses to write over a change it has not been told of */
const changedMeanwhile = () => vi.fn((over: boolean) => (over ? Promise.resolve("saved") : Promise.reject("stale")));

describe("saving what has changed meanwhile", () => {
  it("not changed: saved without asking", async () => {
    const ask = vi.fn();
    expect(await saveOver("?", async () => 5, ask)).toEqual({ done: 5 });
    expect(ask).not.toHaveBeenCalled();
  });
  it("changed: asks, and does what is answered", async () => {
    const yes = changedMeanwhile();
    expect(await saveOver("?", yes, async () => true)).toEqual({ done: "saved" });
    const no = changedMeanwhile();
    expect(await saveOver("?", no, async () => false)).toBeNull();
    expect(no.mock.calls).toEqual([[false]]);
  });
  it("any other error is not a question", async () => {
    const ask = vi.fn();
    await expect(saveOver("?", () => Promise.reject(new Error("disk full")), ask)).rejects.toThrow("disk full");
    expect(ask).not.toHaveBeenCalled();
  });
});
