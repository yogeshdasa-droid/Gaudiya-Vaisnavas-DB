// The chapters of a book that is kept by pages: written down the first time it is opened (24-12-2026). From 30-12-2026 they
// are looked for in its EPUB too, and the best contents of all is the one that stays (chaptersEpub.ts).
import { useEffect, useState } from "react";
import { api, DocInfo, TocEntry } from "../../api";
import { byPages, Chapter, findChapters, fromOutline, keepChapters, readChapters, settle } from "../../chapters";
import { best, fromEpub, fromHeads, fromLabels, fromSongs, inOnePiece, LONG_BOOK, withHand } from "../../chaptersEpub";
import { outlineOf } from "../../pdfjs";

const NONE: Chapter[] = [];
/** a big scanned PDF may never say its contents: after this long, it is done without them */
const LONG = 15000;
const inTime = <V,>(p: Promise<V>, or: V) => Promise.race([p, new Promise<V>((ok) => window.setTimeout(() => ok(or), LONG))]);

/** A book that is one long text, in pieces that say nothing (30-12-2026: «Krsna Book», 950 pages): by its «Chapter One» lines. */
async function findInOne(doc: DocInfo): Promise<Chapter[]> {
  const parts = await api.getSections(doc.id, 0, doc.sections - 1);
  const labels = doc.size < LONG_BOOK ? [] : fromLabels(parts, doc.title);
  return settle(withHand(labels, parts), parts);
}

async function find(doc: DocInfo, pdf: string | null): Promise<Chapter[]> {
  const [outline, epub, parts] = await Promise.all([
    pdf ? inTime(outlineOf(pdf), []) : [],
    api.epubChapters(doc.id).catch(() => []),
    api.getSections(doc.id, 0, doc.sections - 1),
  ]);
  const own = await findChapters(outline, parts);
  const found = best(fromOutline(outline, parts).length > 0, own, fromSongs(parts), await fromEpub(epub, parts, doc.title), fromHeads(parts, doc.title));
  return settle(withHand(found, parts), parts);
}

/** `pdf`: the address of its PDF, null if it has none, undefined while it is being looked for. `looking`: they are not known yet. */
export function useChapters(doc: DocInfo | null, toc: TocEntry[], pdf: string | null | undefined): { list: Chapter[]; looking: boolean } {
  const [found, setFound] = useState<{ id: number; list: Chapter[] } | null>(null);
  const paged = byPages(toc);
  const one = !paged && doc?.collection === "Libros" && inOnePiece(toc);
  const id = doc && (paged || one) ? doc.id : null;
  useEffect(() => {
    if (id === null || !doc || (paged && pdf === undefined)) return;
    let live = true;
    let timer = 0;
    api.getChapters(id).then((json) => {
      const kept = readChapters(json);
      if (!live) return;
      if (kept) return setFound({ id, list: kept });
      // (once the text is on the screen)
      timer = window.setTimeout(
        () =>
          (paged ? find(doc, pdf ?? null) : findInOne(doc)).then(
            (list) => {
              void api.setChapters(id, keepChapters(list)).catch(() => {});
              if (live) setFound({ id, list });
            },
            () => live && setFound({ id, list: NONE }),
          ),
        500,
      );
    }, () => {});
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [id, pdf, doc?.modified]); // eslint-disable-line react-hooks/exhaustive-deps
  const there = found && found.id === id;
  // (one that may have none does not say that it is looking)
  return { list: there ? found.list : NONE, looking: paged && id !== null && !there };
}
