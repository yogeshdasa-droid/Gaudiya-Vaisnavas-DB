// A PDF of the library, as it was printed, with a search box of its own (Whisper, 25-12-2026: «el texto se ve mejor como pdf»):
// drawn by pdf.js, page by page as they come into sight. What was looked for is marked, and it opens on that very page.
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Minus, MoveHorizontal, Plus, Search, X } from "lucide-react";
import type { PDFViewer } from "pdfjs-dist/web/pdf_viewer.mjs";
import "pdfjs-dist/web/pdf_viewer.css";
import { api } from "../../api";
import { phraseIn } from "../../fold";
import type { T } from "../../i18n";
import { findInPdf, Near, PdfFound, PdfText } from "../../pdfFind";
import { openPdf, pdfjs } from "../../pdfjs";
import { usePersisted } from "../../persisted";
import { densest, lettersOf } from "../../phrase";

interface Props {
  t: T;
  url: string;
  /** where it opens (another one goes there) */
  page?: number;
  /** what is looked for as it opens, and where it should be */
  find?: string;
  near?: Near | null;
  /** or how far into the book it is, when its pages are not known (0–1) */
  into?: number;
  /** the contents: a title and its page */
  contents?: { title: string; page: number; level: number }[];
  onPage?: (page: number, of: number) => void;
  /** the book does not have what it was opened for (its letters cannot be read) */
  onLost?: () => void;
  onError?: (e: unknown) => void;
}

/** the marks of the pages in sight, for the whole window (CSS Custom Highlight) */
const HIT = "pdf-hit";
const NOW = "pdf-now";
const clearMarks = () => (CSS.highlights?.delete(HIT), CSS.highlights?.delete(NOW));

export function PdfView({ t, url, page: startAt, find, near, into, contents, onPage, onLost, onError }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const viewer = useRef<PDFViewer | null>(null);
  const text = useRef<PdfText | null>(null);
  const [of, setOf] = useState(0);
  const [page, setPage] = useState(1);
  const [typedPage, setTypedPage] = useState<string | null>(null);
  const [scale, setScale] = usePersisted<string>("pdfScale", "auto");
  const [query, setQuery] = useState(() => (find ?? "").replace(/\s+/g, " ").trim());
  const [found, setFound] = useState<PdfFound | null>(null);
  const [busy, setBusy] = useState(false);
  const now = useRef<{ found: PdfFound | null; goTo: boolean }>({ found: null, goTo: false });
  const turn = useRef(0);
  const told = useRef({ onPage, onLost, onError });
  told.current = { onPage, onLost, onError };

  /** marks the pages that are drawn, and takes the one being looked at into sight */
  const paint = useCallback(() => {
    const v = viewer.current;
    const f = now.current.found;
    if (!v || !CSS.highlights) return;
    clearMarks();
    if (!f?.hits.length) return;
    const all: Range[] = [];
    let current: Range[] = [];
    const cur = f.hits[f.current];
    for (const n of new Set(f.hits.map((h) => h.page))) {
      const layer = (v.getPageView(n - 1) as { textLayer?: { div: HTMLElement } | null } | undefined)?.textLayer?.div;
      if (!layer?.isConnected || !layer.childNodes.length) continue;
      const marks = f.marks.words.flatMap((w) => {
        const { places, nodes, from } = phraseIn(layer, w, 0, text.current?.change);
        return places.map((p) => ({ at: p.from, word: w, ranges: rangesOf(p.from, p.to, nodes, from) }));
      });
      marks.sort((a, b) => a.at - b.at);
      all.push(...marks.flatMap((m) => m.ranges));
      if (cur?.page === n && marks.length) current = (marks[cur.nth < 0 ? densest(marks) : Math.min(cur.nth, marks.length - 1)] ?? marks[0]).ranges;
    }
    if (all.length) CSS.highlights.set(HIT, new Highlight(...all));
    if (current.length) {
      const h = new Highlight(...current);
      h.priority = 1;
      CSS.highlights.set(NOW, h);
      if (now.current.goTo) {
        now.current.goTo = false;
        const r = current[0].getBoundingClientRect();
        const end = current[current.length - 1].getBoundingClientRect();
        const b = box.current!.getBoundingClientRect();
        if (r.top < b.top + 60 || end.bottom > b.bottom - 60) box.current!.scrollTop += r.top - b.top - b.height * 0.38;
      }
    }
  }, []);

  const goTo = useCallback(
    (f: PdfFound, i: number) => {
      const next = { ...f, current: i };
      now.current = { found: next, goTo: true };
      setFound(next);
      const hit = f.hits[i];
      if (hit && viewer.current) {
        const view = viewer.current.getPageView(hit.page - 1) as { div?: HTMLElement } | undefined;
        const b = box.current!.getBoundingClientRect();
        const r = view?.div?.getBoundingClientRect();
        // (a page that is in sight does not jump to its top first)
        if (!r || r.bottom < b.top + 40 || r.top > b.bottom - 40) viewer.current.currentPageNumber = hit.page;
      }
      paint();
    },
    [paint],
  );

  const look = useCallback(
    (q: string, where: Near, opening = false) => {
      const mine = ++turn.current;
      const letters = lettersOf(q).s.length;
      if (!text.current || letters < 2) {
        now.current = { found: null, goTo: false };
        (setFound(null), setBusy(false), clearMarks());
        return;
      }
      setBusy(true);
      let been = "";
      findInPdf(
        text.current,
        q,
        where,
        (f) => {
          const h = f.hits[f.current];
          const at = h ? `${h.page}:${h.nth}` : "";
          if (at && at !== been) goTo(f, f.current);
          else {
            now.current.found = f;
            setFound(f);
            paint();
          }
          been = at;
          if (f.done) {
            setBusy(false);
            if (opening && !f.hits.length) {
              if (told.current.onLost) told.current.onLost();
              else (setQuery(""), setFound(null));
            }
          }
        },
        () => mine === turn.current,
      ).catch((e) => told.current.onError?.(e));
    },
    [goTo, paint],
  );

  // ---- the book
  useEffect(() => {
    let alive = true;
    let end = () => {};
    (async () => {
      const lib = await pdfjs();
      (globalThis as { pdfjsLib?: unknown }).pdfjsLib = lib;
      const web = await import("pdfjs-dist/web/pdf_viewer.mjs");
      const doc = await openPdf(url);
      if (!alive || !box.current) return void doc.destroy();
      const eventBus = new web.EventBus();
      const linkService = new web.PDFLinkService({ eventBus });
      const v = new web.PDFViewer({ container: box.current, eventBus, linkService, annotationMode: lib.AnnotationMode.ENABLE });
      linkService.setViewer(v);
      linkService.setDocument(doc, null);
      eventBus.on("pagesinit", () => {
        v.currentScaleValue = scale;
        setOf(doc.numPages);
        text.current = PdfText.of(doc);
        viewer.current = v;
        const about: Near = near ?? { from: Math.max(1, Math.round((into ?? 0) * doc.numPages)), to: Math.max(1, Math.round((into ?? 0) * doc.numPages)), sure: false };
        const first = startAt ?? about.from;
        if (first > 1) v.currentPageNumber = Math.min(first, doc.numPages);
        if (find) look(find, about, true);
      });
      eventBus.on("pagechanging", ({ pageNumber }: { pageNumber: number }) => {
        setPage(pageNumber);
        told.current.onPage?.(pageNumber, doc.numPages);
      });
      eventBus.on("textlayerrendered", () => paint());
      v.setDocument(doc);
      end = () => {
        viewer.current = null;
        text.current = null;
        clearMarks();
        v.setDocument(null as never);
        void doc.destroy();
      };
      if (!alive) end();
    })().catch((e) => alive && told.current.onError?.(e));
    const turns = turn;
    return () => {
      alive = false;
      turns.current++;
      end();
    };
  }, [url]); // eslint-disable-line react-hooks/exhaustive-deps

  // another place of the same book
  const placed = useRef(startAt);
  useEffect(() => {
    if (placed.current === startAt) return;
    placed.current = startAt;
    if (viewer.current && startAt) viewer.current.currentPageNumber = startAt;
  }, [startAt]);

  // what is typed, a little after the typing stops
  const typed = useRef(false);
  useEffect(() => {
    if (!typed.current) return;
    const h = window.setTimeout(() => look(query, { from: page, to: page, sure: false }), 300);
    return () => window.clearTimeout(h);
  }, [query]); // eslint-disable-line react-hooks/exhaustive-deps

  const step = (by: 1 | -1) => {
    if (found?.hits.length) goTo(found, (found.current + by + found.hits.length) % found.hits.length);
  };
  const zoom = (by: 1 | -1 | 0) => {
    const v = viewer.current;
    if (!v) return;
    if (by === 0) v.currentScaleValue = v.currentScaleValue === "page-width" ? "auto" : "page-width";
    else v.currentScale = Math.max(0.3, Math.min(5, v.currentScale * (by > 0 ? 1.12 : 1 / 1.12)));
    setScale(by === 0 ? v.currentScaleValue : String(v.currentScale));
  };

  // the size of the window
  useEffect(() => {
    const ro = new ResizeObserver(() => {
      const v = viewer.current;
      const as = v?.currentScaleValue ?? "";
      // (said again, it is measured again)
      if (v && /^(auto|page-)/.test(as)) v.currentScaleValue = as;
    });
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);
  // Ctrl + wheel, and the keys
  const zoomNow = useRef(zoom);
  zoomNow.current = zoom;
  const stepNow = useRef(step);
  stepNow.current = step;
  useEffect(() => {
    const el = box.current!;
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      zoomNow.current(e.deltaY < 0 ? 1 : -1);
    };
    const key = (e: KeyboardEvent) => {
      if (document.querySelector(".modal-backdrop, .ctx-menu")) return;
      const on = document.activeElement as HTMLElement | null;
      const typing = !!on && /^(INPUT|TEXTAREA|SELECT)$/.test(on.tagName);
      const v = viewer.current;
      if (e.key === "F3") (e.preventDefault(), e.stopPropagation(), stepNow.current(e.shiftKey ? -1 : 1));
      else if (e.ctrlKey && e.key === "f") (e.preventDefault(), e.stopPropagation(), search.current?.select());
      else if (typing || !v || e.ctrlKey || e.altKey || e.metaKey) return;
      else if (e.key === "ArrowRight" || e.key === "ArrowLeft") (e.preventDefault(), e.stopPropagation(), e.key === "ArrowRight" ? v.nextPage() : v.previousPage());
      else if (e.key === "PageDown" || e.key === "PageUp" || e.key === " ") (e.preventDefault(), e.stopPropagation(), el.scrollBy({ top: (e.key === "PageUp" || e.shiftKey ? -1 : 1) * (el.clientHeight - 60) }));
      else if (e.key === "ArrowDown" || e.key === "ArrowUp") (e.preventDefault(), el.scrollBy({ top: e.key === "ArrowDown" ? 60 : -60 }));
      else if (e.key === "Home" || e.key === "End") (e.preventDefault(), e.stopPropagation(), (v.currentPageNumber = e.key === "Home" ? 1 : v.pagesCount));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("keydown", key, true);
    return () => {
      el.removeEventListener("wheel", wheel);
      window.removeEventListener("keydown", key, true);
    };
  }, []);

  const goPage = () => {
    const n = Number(typedPage);
    if (viewer.current && n >= 1 && n <= of) viewer.current.currentPageNumber = Math.floor(n);
    setTypedPage(null);
  };
  // the chapter the page is of
  let chapter = -1;
  contents?.forEach((c, i) => c.page <= page && (chapter = i));
  const none = !busy && !!found?.done && !found.hits.length;

  return (
    <div className="pdf-view">
      <div className="pdf-bar">
        <label className={`pdf-find${none ? " none" : ""}`}>
          <Search size={15} />
          <input
            ref={search}
            value={query}
            placeholder={t.pdf.find}
            spellCheck={false}
            onChange={(e) => ((typed.current = true), setQuery(e.target.value))}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.preventDefault(), step(e.shiftKey ? -1 : 1));
              else if (e.key === "Escape") (e.stopPropagation(), (typed.current = true), setQuery(""), e.currentTarget.blur());
            }}
          />
          {(query || found) && (
            <button className="icon-btn" title={t.close} onClick={() => ((typed.current = true), setQuery(""), look("", { from: 1, to: 1, sure: false }))}>
              <X size={13} />
            </button>
          )}
        </label>
        {(busy || found) && (
          <span className="pdf-count">
            {none ? t.pdf.none : found?.hits.length ? `${found.current + 1} / ${found.hits.length}${busy ? "…" : ""}` : "…"}
            {!!found?.hits.length && (
              <>
                <button className="icon-btn" title={t.prevHit} onClick={() => step(-1)}>
                  <ChevronUp size={16} />
                </button>
                <button className="icon-btn" title={t.nextHit} onClick={() => step(1)}>
                  <ChevronDown size={16} />
                </button>
              </>
            )}
          </span>
        )}
        {contents && contents.length > 1 && (
          <select value={Math.max(0, chapter)} title={t.contents} onChange={(e) => (viewer.current && (viewer.current.currentPageNumber = Math.max(1, Math.min(of, contents[Number(e.target.value)].page))), e.target.blur())}>
            {contents.map((c, i) => (
              <option key={i} value={i}>
                {"\u2003".repeat(c.level) + c.title}
              </option>
            ))}
          </select>
        )}
        <span className="pdf-page">
          <input
            value={typedPage ?? String(page)}
            title={t.pdf.page}
            inputMode="numeric"
            onFocus={(e) => e.target.select()}
            onChange={(e) => setTypedPage(e.target.value.replace(/\D/g, ""))}
            onBlur={goPage}
            onKeyDown={(e) => e.key === "Enter" && (goPage(), e.currentTarget.blur())}
          />
          / {of || "…"}
        </span>
        <span className="pdf-zoom">
          <button className="icon-btn" title={t.pdf.smaller} onClick={() => zoom(-1)}>
            <Minus size={16} />
          </button>
          <button className="icon-btn" title={t.pdf.bigger} onClick={() => zoom(1)}>
            <Plus size={16} />
          </button>
          <button className="icon-btn" title={t.pdf.width} onClick={() => zoom(0)}>
            <MoveHorizontal size={16} />
          </button>
        </span>
      </div>
      <div className="pdf-stage">
        <div
          className="pdf-box"
          ref={box}
          onClick={(e) => {
            const a = (e.target as HTMLElement).closest("a");
            const href = a?.getAttribute("href");
            if (href && /^(https?:|mailto:)/.test(href)) (e.preventDefault(), api.openExternal(href).catch((err) => told.current.onError?.(err)));
          }}
        >
          <div className="pdfViewer" />
        </div>
      </div>
    </div>
  );
}

function rangesOf(a: number, b: number, nodes: Text[], from: number[]): Range[] {
  const out: Range[] = [];
  for (let k = 0; k < nodes.length; k++) {
    const s = Math.max(0, a - from[k]);
    const e = Math.min(nodes[k].data.length, b - from[k]);
    if (s >= e) continue;
    const r = document.createRange();
    r.setStart(nodes[k], s);
    r.setEnd(nodes[k], e);
    out.push(r);
  }
  return out;
}
