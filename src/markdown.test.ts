import { describe, expect, it, vi } from "vitest";
vi.mock("dompurify", () => ({ default: { sanitize: (s: string) => s } }));
import { closeBold, renderMarkdown } from "./markdown";

describe("the bold that markdown does not see", () => {
  it("with a letter or a number of a note right after it", () => {
    expect(closeBold("**Prabhupāda:**Would you like to record?")).toBe("<strong>Prabhupāda:</strong> Would you like to record?");
    expect(closeBold("I am Kuvera **of the Yakṣas.**¹⁷ **Among the Vasus, I am Agni.**¹⁸")).toBe("I am Kuvera <strong>of the Yakṣas.</strong>¹⁷ <strong>Among the Vasus, I am Agni.</strong>¹⁸");
    expect(renderMarkdown("**Prabhupāda:**Yes, *Kṛṣṇa*.")).toBe("<p><strong>Prabhupāda:</strong> Yes, <em>Kṛṣṇa</em>.</p>\n");
  });
  it("what was right stays as it is", () => {
    for (const x of ["**John:** Don't know.", "a **word** and **another**.", "***kṛta*** – created; ***hṛdi***– in", "2 ** 3 ** 4", "**One.** **Two.**"]) expect(closeBold(x)).toBe(x);
  });
});

describe("a verse", () => {
  it("in its lines, with its reference, and each stanza apart", () => {
    expect(renderMarkdown("::: verse 1-2\nvaraja-vipine\nyamunā-kūle\n\nvana-kusume\n:::")).toBe(
      '<div class="verse"><span class="verse-line">varaja-vipine</span><span class="verse-line">yamunā-kūle</span><span class="verse-line next">vana-kusume</span><span class="verse-ref">1-2</span></div>\n\n',
    );
  });
});
