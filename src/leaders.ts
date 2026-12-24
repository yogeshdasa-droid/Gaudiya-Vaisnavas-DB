// The contents pages printed in the books («Preface ........ xxiii», 24-12-2026): each entry in its own line, the title on
// the left and its page on the right, with the dots drawn between them. They came with all their dots, and the lines were
// spread out or full of holes. Not a letter of the text changes: what is underlined or looked for stays in its place.
import { offsetIn, rangeOf } from "./textpos";

const LEADER = /(?:[.…·‧][ \t\u00a0]?){4,}[ \t\u00a0]*(\d{1,4}(?:(?:,\s?|[–-])\d{1,4})*|[ivxlc]{1,7}|[IVXLC]{2,7})(?![\p{L}\d])/gu;

/** an entry: from its title (`a`) to the end of its page (`b`), and where its dots are */
export interface Entry {
  a: number;
  dots: number;
  page: number;
  b: number;
}
/** The entries of a paragraph; `breaks`: where its lines end (they are not in the text). */
export function entriesOf(text: string, breaks: number[] = []): Entry[] {
  const out: Entry[] = [];
  let from = 0;
  for (const m of text.matchAll(LEADER)) {
    const b = m.index + m[0].length;
    // the title begins after the entry before it, or at the last line that has something
    const line = breaks.filter((x) => x > from && /\p{L}{2}/u.test(text.slice(x, m.index))).pop() ?? from;
    const a = line + (/^\s*/.exec(text.slice(line, m.index))?.[0].length ?? 0);
    if (a < m.index) out.push({ a, dots: m.index, page: b - m[1].length, b });
    from = b;
  }
  return out;
}
/** Is it a contents page, or an index? (not just a sentence that trails off «..... 5») */
export const hasLeaders = (text: string) => (text.match(LEADER)?.length ?? 0) >= 3;

function box(root: HTMLElement, a: number, b: number, cls: string): HTMLElement | null {
  const r = rangeOf(root, a, b);
  if (!r) return null;
  const s = document.createElement("span");
  s.className = cls;
  s.append(r.extractContents());
  r.insertNode(s);
  return s;
}

/** Sets the entries of a part already drawn. */
export function setLeaders(root: HTMLElement): void {
  if (!hasLeaders(root.textContent ?? "")) return;
  root.querySelectorAll<HTMLElement>("p, li, h1, h2, h3, h4, h5, h6").forEach((p) => {
    if (p.querySelector("p, li")) return;
    const breaks = Array.from(p.querySelectorAll("br"), (br) => offsetIn(p, br.parentNode!, Array.prototype.indexOf.call(br.parentNode!.childNodes, br)));
    const list = entriesOf(p.textContent ?? "", breaks);
    if (!list.length) return;
    p.classList.add("contents");
    // (from the last one: those before it keep their numbers)
    for (const e of list.reverse()) {
      const s = box(p, e.a, e.b, "toc-line");
      if (!s) continue;
      box(s, e.page - e.a, e.b - e.a, "toc-page");
      box(s, e.dots - e.a, e.page - e.a, "toc-dots");
      box(s, 0, e.dots - e.a, "toc-title");
      // each one is a line by itself: the line breaks around it are too many
      for (const near of [s.previousSibling, s.nextSibling]) {
        const br = near?.nodeType === Node.TEXT_NODE && !near.textContent?.trim() ? (near === s.previousSibling ? near.previousSibling : near.nextSibling) : near;
        if (br?.nodeName === "BR") br.remove();
      }
    }
  });
  // an entry whose dots were not read well («…Bharatavarsha .. 473») goes like those next to it
  root.querySelectorAll<HTMLElement>("p:not(.contents)").forEach((p) => {
    if ((p.textContent ?? "").length < 500 && [p.previousElementSibling, p.nextElementSibling].some((x) => x?.querySelector(":scope > .toc-line"))) p.classList.add("contents");
  });
}
