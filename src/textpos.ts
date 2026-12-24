// Places in a text already drawn: the letter number so-and-so of a part, and back (24-12-2026). The reader keeps its place
// by the first letter in sight, so that nothing moves when the letters, the margins or the window change.

/** the pieces of text of an element */
export function textNodes(root: Node): Text[] {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const out: Text[] = [];
  while (w.nextNode()) out.push(w.currentNode as Text);
  return out;
}

/** the number of the letter where (node, offset) is, counted from the beginning of `root` */
export function offsetIn(root: Node, node: Node, offset: number): number {
  const r = document.createRange();
  r.selectNodeContents(root);
  r.setEnd(node, offset);
  return r.toString().length;
}

/** the letters from `a` to `b` of an element (null: it has not so many) */
export function rangeOf(root: Node, a: number, b = a + 1): Range | null {
  const r = document.createRange();
  let seen = 0;
  let begun = false;
  for (const n of textNodes(root)) {
    const end = seen + n.data.length;
    if (!begun && a < end) {
      r.setStart(n, a - seen);
      begun = true;
    }
    if (begun && b <= end) {
      r.setEnd(n, b - seen);
      return r;
    }
    seen = end;
  }
  return null;
}

/** where a letter is drawn: `where` of its box (its left or top); null if it is not drawn (a space between blocks) */
function place(n: Text, i: number, where: (r: DOMRect) => number): number | null {
  const r = document.createRange();
  r.setStart(n, i);
  r.setEnd(n, Math.min(n.data.length, i + 1));
  const box = r.getClientRects()[0];
  return box && (box.width || box.height) ? where(box) : null;
}
const drawn = (n: Text, from: number, step: 1 | -1, where: (r: DOMRect) => number): number | null => {
  for (let i = from, k = 0; i >= 0 && i < n.data.length && k < 40; i += step, k++) {
    const p = place(n, i, where);
    if (p !== null) return p;
  }
  return null;
};

/**
 * The first letter of a part at or after a line of the screen: `where` says what is measured of each letter (it only grows
 * along the text). Null: all the part is before it.
 */
export function firstAt(root: Node, where: (r: DOMRect) => number, from: number): number | null {
  const nodes = textNodes(root).filter((n) => n.data.trim());
  if (!nodes.length) return null;
  // the first piece whose last letter is there
  let lo = 0;
  let hi = nodes.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    const p = drawn(nodes[mid], nodes[mid].data.length - 1, -1, where);
    if (p !== null && p >= from) hi = mid;
    else lo = mid + 1;
  }
  if (lo === nodes.length) return null;
  const n = nodes[lo];
  let a = 0;
  let b = n.data.length - 1;
  while (a < b) {
    const mid = (a + b) >> 1;
    const p = drawn(n, mid, 1, where);
    if (p === null || p >= from) b = mid;
    else a = mid + 1;
  }
  return offsetIn(root, n, a);
}

/** where the letter number `c` is drawn, or the first one after it that is */
export function letterRect(root: Node, c: number): DOMRect | null {
  let seen = 0;
  let tries = 0;
  for (const n of textNodes(root)) {
    const end = seen + n.data.length;
    for (let i = Math.max(0, c - seen); i < n.data.length && tries < 400; i++, tries++) {
      const r = document.createRange();
      r.setStart(n, i);
      r.setEnd(n, i + 1);
      const box = r.getClientRects()[0];
      if (box && (box.width || box.height)) return box;
    }
    seen = end;
  }
  return null;
}

/** the letters a–b wrapped in <mark>: one for each piece of text they are in */
export function wrap(root: HTMLElement, a: number, b: number, cls: string, id: number): void {
  let seen = 0;
  for (const n of textNodes(root)) {
    const s = Math.max(a - seen, 0);
    const e = Math.min(b - seen, n.data.length);
    seen += n.data.length;
    if (e <= s || !n.data.slice(s, e).trim()) continue;
    const mid = s ? n.splitText(s) : n;
    if (mid.data.length > e - s) mid.splitText(e - s);
    const m = document.createElement("mark");
    m.className = cls;
    m.dataset.line = String(id);
    mid.replaceWith(m);
    m.append(mid);
  }
}
