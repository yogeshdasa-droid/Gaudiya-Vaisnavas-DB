import { describe, expect, it } from "vitest";
import { tidyReading, USUAL, withPlace } from "./reading";

describe("how the texts are read", () => {
  it("the typewriter letter unless another is chosen; what is odd is left out", () => {
    expect(tidyReading(null)).toEqual(USUAL);
    expect(tidyReading(null).letter).toBe("mono");
    expect(tidyReading({ letter: "comic", paper: "sepia", margin: 9, justify: false })).toEqual({ ...USUAL, paper: "sepia", justify: false });
  });
});

describe("where each text was left", () => {
  const at = (o: number, c: number, p: number, t = 1) => ({ o, c, p, t });
  it("is remembered, but not at the beginning nor at the end", () => {
    const one = withPlace({}, 7, at(2, 40, 0.3));
    expect(one).toEqual({ 7: at(2, 40, 0.3) });
    expect(withPlace(one, 7, at(0, 0, 0))).toEqual({});
    expect(withPlace(one, 7, at(9, 0, 1))).toEqual({});
  });
  it("only the last ones are kept", () => {
    let all = {};
    for (let i = 1; i <= 5; i++) all = withPlace(all, i, at(1, 0, 0.5, i), 3);
    expect(Object.keys(all)).toEqual(["3", "4", "5"]);
  });
});
