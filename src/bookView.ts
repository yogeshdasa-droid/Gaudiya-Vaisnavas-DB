/** How a book is opened: in its text, or in its PDF, as it was printed. */
export type BookView = "pdf" | "text";

export interface Book {
  /** marked «Abrir siempre como original» */
  marked: boolean;
  /** letters of its text */
  size: number;
  /** what is asked for is of the text: an underlined line, the «Gaṇoddeśa» */
  ofText: boolean;
  /** its text is good to read. The books that were badly scanned open in their PDF until they are read again (scripts/datos/taller) */
  good: boolean;
  /** a magazine, that is to be seen as it was printed, with its pictures: The Harmonist (Whisper, 1-1-2027) */
  pictures?: boolean;
}

/** how it opens when nobody has said otherwise (Whisper, 25-12-2026: the books, in their text) */
export const usual = (b: Pick<Book, "good" | "pictures">): BookView => (b.good && !b.pictures ? "text" : "pdf");

/** left: how this book was left, with the eye button */
export function opensIn(b: Book, left?: BookView): BookView {
  // (a book with no text has only its PDF)
  if (b.marked || b.size < 50) return "pdf";
  if (b.ofText) return "text";
  return left ?? usual(b);
}

/** the books that were left otherwise than they usually open: only those are kept */
export function leave(kept: Record<string, BookView>, id: number, view: BookView, b: Pick<Book, "good" | "pictures">): Record<string, BookView> {
  const rest = Object.fromEntries(Object.entries(kept).filter(([k]) => k !== String(id)));
  return view === usual(b) ? rest : { ...rest, [id]: view };
}
