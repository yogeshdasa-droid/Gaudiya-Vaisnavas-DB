// The EPUB of a book from a list, without opening the book first (30-12-2026): in «Biblioteca», in the Library of a record and in the menu.

import { createContext, useContext } from "react";
import { T } from "../i18n";

export interface Epubs {
  /** the texts that have one (true: it says the same as the app) */
  of: ReadonlyMap<number, boolean>;
  open: (id: number) => void;
}

export const EpubsContext = createContext<Epubs>({ of: new Map(), open: () => {} });

/** (inside a row or a card that is pressed itself: it does not open the book too) */
export function EpubButton({ t, id, className = "" }: { t: T; id: number | undefined; className?: string }) {
  const epubs = useContext(EpubsContext);
  const same = id === undefined ? undefined : epubs.of.get(id);
  if (id === undefined || same === undefined) return null;
  const open = (e: React.SyntheticEvent) => (e.stopPropagation(), e.preventDefault(), epubs.open(id));
  return (
    <span role="button" tabIndex={-1} className={`epub-chip ${className}`} title={same ? t.epubOpen : t.epubNewer} onClick={open}>
      EPUB
    </span>
  );
}
