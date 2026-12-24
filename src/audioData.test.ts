import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AudioTexts } from "./api";

const calls = { audioTexts: vi.fn(), setAudioTexts: vi.fn(), audioLists: vi.fn(), setAudioLists: vi.fn() };
vi.mock("./api", () => ({ api: calls }));

beforeEach(() => {
  vi.resetModules();
  for (const f of Object.values(calls)) f.mockReset().mockResolvedValue(undefined);
});

describe("the stars and notes of the recordings", () => {
  it("nothing is saved if what there is could not be read (it would be left with only the new one)", async () => {
    calls.audioTexts.mockRejectedValue(new Error("busy"));
    const { updateAudio } = await import("./audioData");
    const told = vi.fn();
    await updateAudio("a.mp3", (e) => ({ ...e, fav: true }) as AudioTexts[string], told);
    expect(calls.setAudioTexts).not.toHaveBeenCalled();
    expect(told).toHaveBeenCalledTimes(1);
  });
  it("read the next time, what there was stays with the new one", async () => {
    calls.audioTexts.mockRejectedValueOnce(new Error("busy")).mockResolvedValue({ "old.mp3": { fav: true } });
    const { updateAudio } = await import("./audioData");
    await updateAudio("a.mp3", (e) => ({ ...e, fav: true }) as AudioTexts[string], () => {});
    await updateAudio("a.mp3", (e) => ({ ...e, fav: true }) as AudioTexts[string]);
    await vi.waitFor(() => expect(calls.setAudioTexts).toHaveBeenCalledTimes(1));
    expect(calls.setAudioTexts).toHaveBeenCalledWith({ "old.mp3": { fav: true }, "a.mp3": { fav: true } });
  });
  it("the own lists too", async () => {
    calls.audioLists.mockRejectedValue(new Error("busy"));
    const { updateLists } = await import("./audioData");
    const told = vi.fn();
    await updateLists((l) => l, told);
    expect(calls.setAudioLists).not.toHaveBeenCalled();
    expect(told).toHaveBeenCalledTimes(1);
  });
});
