// pdf.js, loaded the first time it is needed and not with the app: the covers of the PDFs (PdfThumb.tsx) and their
// contents lists (chapters of the reader). It reads the files by parts (the bio:// server answers «Range»).
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

let lib: Promise<typeof import("pdfjs-dist")> | null = null;
export const pdfjs = () =>
  (lib ??= import("pdfjs-dist").then((m) => {
    m.GlobalWorkerOptions.workerSrc = workerUrl;
    return m;
  }));

export const openPdf = async (url: string) =>
  (await pdfjs()).getDocument({ url, disableAutoFetch: true, disableStream: true, rangeChunkSize: 262144 }).promise;

/** The contents list inside a PDF: [title, page from 1, level]. Empty if it has none or cannot be read. */
export async function outlineOf(url: string): Promise<[string, number, number][]> {
  const pdf = await openPdf(url).catch(() => null);
  if (!pdf) return [];
  const out: [string, number, number][] = [];
  type Item = Awaited<ReturnType<typeof pdf.getOutline>>[number];
  const walk = async (items: Item[] | null | undefined, level: number) => {
    for (const it of items ?? []) {
      if (out.length >= 600) return;
      try {
        const dest = typeof it.dest === "string" ? await pdf.getDestination(it.dest) : it.dest;
        const to: unknown = dest?.[0];
        const page = typeof to === "number" ? to + 1 : to ? (await pdf.getPageIndex(to as Parameters<typeof pdf.getPageIndex>[0])) + 1 : 0;
        if (page > 0 && it.title.trim()) out.push([it.title.trim(), page, level]);
      } catch {
        /* a broken link of the list */
      }
      if (level < 2) await walk(it.items as Item[], level + 1);
    }
  };
  try {
    await walk(await pdf.getOutline(), 0);
  } catch {
    /* none */
  } finally {
    void pdf.destroy();
  }
  return out;
}
