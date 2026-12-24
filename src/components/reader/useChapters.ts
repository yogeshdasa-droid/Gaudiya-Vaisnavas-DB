// The chapters of a book that is kept by pages: written down the first time it is opened (24-12-2026).
import { useEffect, useState } from "react";
import { api, DocInfo, TocEntry } from "../../api";
import { byPages, Chapter, fromLines, fromOutline, fromPrinted, readChapters } from "../../chapters";
import { outlineOf } from "../../pdfjs";

const NONE: Chapter[] = [];

async function find(doc: DocInfo, pdf: string | null): Promise<Chapter[]> {
  const [outline, parts] = await Promise.all([pdf ? outlineOf(pdf) : [], api.getSections(doc.id, 0, doc.sections - 1)]);
  const inPdf = fromOutline(outline, parts);
  if (inPdf.length) return inPdf;
  const printed = await fromPrinted(parts);
  return printed.length ? printed : fromLines(parts);
}

/** `pdf`: the address of its PDF, null if it has none, undefined while it is being looked for */
export function useChapters(doc: DocInfo | null, toc: TocEntry[], pdf: string | null | undefined): Chapter[] {
  const [found, setFound] = useState<{ id: number; list: Chapter[] } | null>(null);
  const id = doc && byPages(toc) ? doc.id : null;
  useEffect(() => {
    if (id === null || !doc || pdf === undefined) return;
    let live = true;
    let timer = 0;
    api.getChapters(id).then((json) => {
      const kept = readChapters(json);
      if (!live) return;
      if (kept) return setFound({ id, list: kept });
      // (once the text is on the screen)
      timer = window.setTimeout(
        () =>
          find(doc, pdf).then((list) => {
            void api.setChapters(id, JSON.stringify(list)).catch(() => {});
            if (live) setFound({ id, list });
          }, () => {}),
        900,
      );
    }, () => {});
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [id, pdf, doc?.modified]); // eslint-disable-line react-hooks/exhaustive-deps
  return found && found.id === id ? found.list : NONE;
}
