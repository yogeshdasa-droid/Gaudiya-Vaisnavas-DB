// Finding some words in a PDF and going to the very page (Whisper, 25-12-2026: «si busco "idam acamaniyam aim guruve namah" me lo
// encuentre», in the book as it was printed). By letters (phrase.ts): with or without signs, across a hyphen at the end of a
// line, and with a letter wrong. What is nearest to the page expected is found first, and the rest of the book after it.
import type { PDFDocumentProxy } from "pdfjs-dist";
import { findPhrase, Letters, lettersOf, allowed } from "./phrase";

/** The «Balaram» fonts draw the letters with signs over others: «Çré Kåñëa» (extract.rs, which reads them into the texts). */
const BALARAM: Record<string, string> = { ä: "a", é: "i", ü: "u", å: "r", ì: "n", ï: "n", ö: "t", ò: "d", ë: "n", ç: "s", ñ: "s", à: "m", ù: "h", è: "r", ÿ: "l" };
export const ofBalaram = (c: string): string => BALARAM[c.toLowerCase()] ?? c;
/** Whether a text is of those fonts: letters that neither English nor Spanish have, and more than a few. */
export function isBalaram(text: string): boolean {
  const marks = text.match(/[äåëöòù]/giu)?.length ?? 0;
  return marks >= 5 && marks * 2500 >= (text.match(/\p{L}/gu)?.length ?? 0);
}

/** what is marked in the pages: a phrase (as the book has it), or some words when nowhere are they together */
export interface Marks {
  words: string[];
}
export interface PdfHit {
  page: number;
  /** which one of the marks of its page; -1: where most of the words are together */
  nth: number;
}
export interface PdfFound {
  marks: Marks;
  hits: PdfHit[];
  current: number;
  /** the whole book has been looked at */
  done: boolean;
}
/** where to look first: the pages of the part it was found in («pp. 79–84»), or about where it is */
export interface Near {
  from: number;
  to: number;
  /** it has to be in those pages */
  sure: boolean;
}

export class PdfText {
  private pages = new Map<number, Promise<string>>();
  private read = new Map<number, Letters>();
  private sample: Promise<void> | null = null;
  /** what its letters really are, in a book with a font of its own */
  change: ((c: string) => string) | undefined;
  constructor(
    readonly count: number,
    private readonly textOf: (page: number) => Promise<string>,
  ) {}
  static of(doc: PDFDocumentProxy): PdfText {
    return new PdfText(doc.numPages, async (n) => {
      const page = await doc.getPage(n);
      const c = await page.getTextContent();
      return c.items.map((i) => ("str" in i ? i.str + (i.hasEOL ? "\n" : "") : "")).join("");
    });
  }
  text(n: number): Promise<string> {
    let p = this.pages.get(n);
    if (!p) this.pages.set(n, (p = this.textOf(n).catch(() => "")));
    return p;
  }
  /** the font is known by some pages of all the book */
  private learn(near: number): Promise<void> {
    return (this.sample ??= (async () => {
      const some = new Set([near, near + 1, near - 1]);
      for (let i = 1; i <= 9; i++) some.add(Math.round((this.count * i) / 10));
      const all = await Promise.all([...some].filter((n) => n >= 1 && n <= this.count).map((n) => this.text(n)));
      if (isBalaram(all.join(" "))) this.change = ofBalaram;
    })());
  }
  async letters(n: number, near = n): Promise<Letters> {
    await this.learn(near);
    let l = this.read.get(n);
    if (!l) this.read.set(n, (l = lettersOf(await this.text(n), this.change)));
    return l;
  }
}

const letters = (s: string) => lettersOf(s).s;
const wordsOf = (q: string) => [...new Set(q.split(/[\s,.;:"“”«»?!()|/]+/).map((w) => w.replace(/[*'’-]+$/, "")).filter((w) => letters(w).length >= 2))];

/** Looks for what was typed in the whole book. `tell`: the first place found, as soon as it is, and all of them at the end. */
export async function findInPdf(text: PdfText, typed: string, near: Near, tell: (f: PdfFound) => void, alive: () => boolean): Promise<void> {
  // (a verse, in several lines, is one phrase; by halves or by lines if the book does not have it whole)
  const lines = typed.split("\n").map((l) => l.trim()).filter(Boolean);
  const half = Math.ceil(lines.length / 2);
  const tries = [lines.join(" "), ...(lines.length > 2 ? [lines.slice(0, half).join(" "), lines.slice(half).join(" ")] : []), ...(lines.length > 1 ? lines : [])];
  const mid = Math.max(1, Math.min(text.count, Math.round((near.from + near.to) / 2)));
  const inOrder = Array.from({ length: text.count }, (_, i) => i + 1);
  const first = inOrder.filter((n) => n >= near.from && n <= near.to);
  const nearest = (hits: PdfHit[]) => {
    const i = hits.findIndex((h) => h.page >= near.from);
    return i < 0 ? Math.max(0, hits.length - 1) : i;
  };
  let shown: PdfHit | null = null;
  for (const phrase of tries) {
    const n = letters(phrase).length;
    if (n < 2 || (phrase !== tries[0] && n < 10)) continue;
    const most = lines.length > 1 ? Math.floor(n / 4) : allowed(n);
    // (written otherwise in this book: from there on, what the book says is looked for, and it may say it more than once)
    let asIs = phrase;
    // the pages it should be in: also with some letter wrong
    if (near.sure && !shown) {
      let best: { page: number; wrong: number; s: string } | null = null;
      for (const p of first) {
        const [at] = findPhrase(await text.letters(p, mid), phrase, most);
        if (!alive()) return;
        if (at && (!best || at.wrong < best.wrong)) best = { page: p, wrong: at.wrong, s: at.s };
        if (best?.wrong === 0) break;
      }
      if (best) {
        shown = { page: best.page, nth: 0 };
        if (best.wrong > 0) asIs = best.s;
        tell({ marks: { words: [asIs] }, hits: [shown], current: 0, done: false });
      }
    }
    let hits: PdfHit[] = [];
    let close: { wrong: number; s: string } | null = null;
    const every = async (words: string, wrong: number) => {
      for (const p of inOrder) {
        const l = await text.letters(p, mid);
        if (!alive()) return;
        const at = findPhrase(l, words, hits.length ? 0 : wrong);
        if (at.length && at[0].wrong === 0) at.forEach((_, nth) => hits.push({ page: p, nth }));
        else if (at.length && (!close || at[0].wrong < close.wrong)) close = { wrong: at[0].wrong, s: at[0].s };
      }
    };
    await every(asIs, asIs === phrase ? most : 0);
    if (!alive()) return;
    if (!hits.length && close) {
      asIs = (close as { s: string }).s;
      hits = [];
      await every(asIs, 0);
      if (!alive()) return;
    }
    if (hits.length) {
      const was = shown;
      const same = was ? hits.findIndex((h) => h.page === was.page) : -1;
      return tell({ marks: { words: [asIs] }, hits, current: same >= 0 ? same : nearest(hits), done: true });
    }
  }
  // nowhere together: the pages with all the words, or with most of them
  const words = wordsOf(typed);
  if (words.length > 1) {
    const has: { page: number; n: number }[] = [];
    for (const p of inOrder) {
      const l = await text.letters(p, mid);
      if (!alive()) return;
      has.push({ page: p, n: words.filter((w) => l.s.includes(letters(w))).length });
    }
    const top = Math.max(...has.map((h) => h.n));
    if (top * 2 > words.length) {
      const hits = has.filter((h) => h.n === top).map((h) => ({ page: h.page, nth: -1 }));
      return tell({ marks: { words }, hits, current: nearest(hits), done: true });
    }
  }
  tell({ marks: { words: [] }, hits: [], current: -1, done: true });
}
