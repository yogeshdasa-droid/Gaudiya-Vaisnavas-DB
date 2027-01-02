import { describe, expect, it } from "vitest";
import { leave, opensIn } from "./bookView";

const book = { marked: false, size: 5000, ofText: false, good: true };

describe("how a book opens", () => {
  it("in its text, when it is good", () => {
    expect(opensIn(book)).toBe("text");
    expect(opensIn({ ...book, good: false })).toBe("pdf");
  });
  it("as it was left with the eye", () => {
    expect(opensIn(book, "pdf")).toBe("pdf");
    expect(opensIn({ ...book, good: false }, "text")).toBe("text");
  });
  it("in its PDF if it is marked so, or if it has no text", () => {
    expect(opensIn({ ...book, marked: true }, "text")).toBe("pdf");
    expect(opensIn({ ...book, size: 12 }, "text")).toBe("pdf");
  });
  it("in its text for what is of the text", () => {
    expect(opensIn({ ...book, good: false, ofText: true }, "pdf")).toBe("text");
  });
  it("a magazine, in its pages, until its text is asked for", () => {
    const issue = { ...book, pictures: true };
    expect(opensIn(issue)).toBe("pdf");
    expect(opensIn(issue, "text")).toBe("text");
    expect(leave({}, 6041, "text", issue)).toEqual({ 6041: "text" });
    expect(leave({ 6041: "text" }, 6041, "pdf", issue)).toEqual({});
  });
  it("only what is not the usual is kept", () => {
    const one = leave({}, 6499, "pdf", { good: true });
    expect(one).toEqual({ 6499: "pdf" });
    expect(leave(one, 5802, "text", { good: true })).toEqual({ 6499: "pdf" });
    expect(leave(one, 6499, "text", { good: true })).toEqual({});
    expect(leave(one, 6071, "text", { good: false })).toEqual({ 6499: "pdf", 6071: "text" });
  });
});
