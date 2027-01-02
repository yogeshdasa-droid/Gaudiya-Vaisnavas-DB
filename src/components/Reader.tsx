// The reader: a text of the library, with what can be done with it. The text itself is drawn in reader/ReaderText.tsx.
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  ArrowLeft,
  FileImage,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  ExternalLink,
  Eye,
  BookOpenText,
  FolderOpen,
  LibraryBig,
  ListTree,
  LocateFixed,
  Maximize2,
  Minimize2,
  FileDown,
  History,
  MoreHorizontal,
  PanelLeftOpen,
  Pencil,
  Search,
  Star,
  TextSearch,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { BookView, leave, opensIn } from "../bookView";
import { ALWAYS_ORIGINAL, OWN_LABELS, api, Bookmark, DocInfo, GANODDESA, VRAJA_LILA, fileUrl, srcPdfUrl, SectionText, TocEntry, Underline } from "../api";
import { byPages, chapterAt, pagesOf } from "../chapters";
import { ownContents } from "../chaptersEpub";
import type { Term } from "../fold";
import { toFind } from "../find";
import { isPrinted } from "../harmonist";
import { formatDate, Lang, T } from "../i18n";
import type { Lecture } from "../lectures";
import { flows, minutesFor, paperPage, placeOfPage, readUpTo } from "../pages";
import type { Near } from "../pdfFind";
import { usePersisted } from "../persisted";
import type { NameIndex } from "../personLinks";
import { keepPlace, placeLeft, useReading } from "../reading";
import { CollectionChip } from "./ui";
import { Mandala } from "./Mandala";
import { AaMenu } from "./reader/AaMenu";
import { ContentsPanel } from "./reader/ContentsPanel";
import { around, Here, ReaderText, Spot, TextHandle } from "./reader/ReaderText";
import { Colour, Mark, PlacedLine, SelectBar } from "./reader/SelectBar";
import type { Line } from "./reader/SectionView";
import { useChapters } from "./reader/useChapters";

const PdfView = lazy(() => import("./reader/PdfView").then((m) => ({ default: m.PdfView })));

/** "editor" shows the markdown as written (coloured signs); "kindle", the frame of the device; "epub", the bare page of a
 *  reader of EPUBs, two at a time (30-12-2026: how the books open). The letter is apart (reading.ts). */
export type ReaderStyle = "editor" | "plain" | "kindle" | "epub";
/** (until 24-12-2026 there were «serif» and «sans») */
export const tidyStyle = (s: string): ReaderStyle => (s === "editor" || s === "kindle" || s === "epub" ? s : "plain");

export interface ReaderTarget {
  docId: number;
  ordinal: number;
  terms: Term[];
  /** the letter of the part to go to (back to where one was), or the words that are there (a bookmark) */
  c?: number;
  line?: { quote: string; nth: number };
  /** opened as a whole: it goes on where it was left */
  resume?: boolean;
  /** changes on every open so re-opening the same place scrolls again */
  nonce: number;
}

interface Props {
  target: ReaderTarget;
  t: T;
  lang: Lang;
  fontSize: number;
  readerStyle: ReaderStyle;
  names: NameIndex | null;
  onFontSize: (n: number) => void;
  onReaderStyle: (s: ReaderStyle) => void;
  onOpenDoc: (docId: number, ordinal?: number) => void;
  onPerson: (id: number) => void;
  /** back to where the text was opened from (the record, the results…) */
  onBack?: () => void;
  /** one of the written lectures (27-12-2026): the one before and the one after, their page, and their list if it is folded */
  lecture?: { prev?: Lecture; next?: Lecture; onPage: () => void; onList?: () => void; /** read to the end */ onEnd: () => void };
  onLoaded: (doc: DocInfo) => void;
  /** where one is (to come back to it with "Back") */
  onPlace: (docId: number, at: { ordinal: number; c: number }) => void;
  onSearchInDoc: (doc: DocInfo) => void;
  onBookmark: (docId: number, ordinal: number, line?: Underline) => void;
  /** the bookmarks and what is underlined, of all the texts */
  bookmarks: Bookmark[];
  onUnderline: (docId: number, marks: Mark[], colour: Colour) => Promise<number | null>;
  onLineChange: (id: number, note: string, colour?: Colour) => void;
  onLineDelete: (docId: number, lines: PlacedLine[]) => void;
  onCopy: (text: string) => void;
  onEdit: (doc: DocInfo, section: SectionText) => void;
  onTrash: (doc: DocInfo) => void;
  onVersions: (doc: DocInfo) => void;
  onSaveOriginal: (doc: DocInfo) => void;
  onExport: (doc: DocInfo) => void;
  onToast: (msg: string) => void;
  /** the record whose Library has this book (its folder «Libros/<name>»), if any */
  libraryOf?: (doc: DocInfo) => { id: number; name: string } | null;
  onLibrary?: (personId: number) => void;
  /** show the text in the Library tree of the side panel */
  onReveal?: (doc: DocInfo) => void;
}

/** its text can be read: the ones that keep their own PDF in the database, and the books whose text is the one of their EPUB */
const goodText = (doc: DocInfo, epub: { same: boolean } | null) => !!doc.original || !!epub?.same;

/** a book, and not a lecture nor the text of a record */
const isBook = (doc: DocInfo, epub: unknown) => doc.collection === "Libros" || !!epub;
/** the column of the chapters is seen if there is this much room */
const PANEL_FROM = 860;
/** the page of an EPUB is as wide as this: with more room, there are two */
const TWO_EPUB = 860;

const NO_LINES: Map<number, Line[]> = new Map();

/** what is underlined in this text, by part: the same lists while they do not change (or the text would be drawn again) */
function useLines(bookmarks: Bookmark[], docId: number | null): Map<number, Line[]> {
  const kept = useRef(NO_LINES);
  return useMemo(() => {
    const now = new Map<number, Line[]>();
    for (const b of bookmarks)
      if (b.docId === docId && b.colour && b.quote) {
        const l = { id: b.id, quote: b.quote, colour: b.colour, nth: b.nth, note: b.note };
        now.get(b.ordinal)?.push(l) ?? now.set(b.ordinal, [l]);
      }
    for (const [ord, l] of now) {
      // (the longest first: a word underlined inside another line is seen, and pressed, over it)
      l.sort((x, y) => y.quote.length - x.quote.length || x.id - y.id);
      const was = kept.current.get(ord);
      if (was && JSON.stringify(was) === JSON.stringify(l)) now.set(ord, was);
    }
    return (kept.current = now);
  }, [bookmarks, docId]);
}

export function Reader(p: Props) {
  const { target, t, lang, fontSize, onFontSize, onOpenDoc, onLoaded, onToast } = p;
  const reading = useReading();
  const [doc, setDoc] = useState<DocInfo | null>(null);
  const [toc, setToc] = useState<TocEntry[]>([]);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [here, setHere] = useState<Here | null>(null);
  const [hits, setHits] = useState({ cur: 0, total: 0 });
  // opened where it was left: how much of it was read (until the page is turned a few times)
  const [resumed, setResumed] = useState<number | null>(null);
  const [menu, setMenu] = useState(false);
  const [aa, setAa] = useState(false);
  const [view, setView] = useState<"text" | "original">("text");
  // the books open in their text; the ones that were left otherwise (the eye button), as they were left
  // the books have their own style, and the column of their chapters
  const [bookStyle, setBookStyle] = usePersisted<string>("bookStyle", "epub");
  const [panel, setPanel] = usePersisted("bookPanel", true);
  const root = useRef<HTMLDivElement>(null);
  const [roomy, setRoomy] = useState(false);
  const [bookViews, setBookViews] = usePersisted<Record<string, BookView>>("bookViews", {});
  /** its EPUB, to be read outside */
  const [epub, setEpub] = useState<{ path: string; same: boolean } | null>(null);
  /** where the PDF opens: its page, or what is looked for in it */
  const [pdfAt, setPdfAt] = useState<{ page?: number; find?: string; near?: Near; into?: number }>({});
  const pdfPlace = useRef<{ page: number; of: number } | null>(null);
  // all the screen for the text (F11), and the bar on top shown when the mouse goes there
  const [full, setFull] = useState(false);
  const [peek, setPeek] = useState(false);
  // «¿Dónde está este libro?» (07-12-2026) and the PDF on the PC a book of Calibre came from (undefined: being looked for)
  const [where, setWhere] = useState(false);
  const [pcPdf, setPcPdf] = useState<string | null | undefined>(undefined);
  const text = useRef<TextHandle>(null);
  const stage = useRef<HTMLDivElement>(null);
  // what is marked: the phrase looked for if the text has it, and if not its words
  const [terms, setTerms] = useState<Term[]>(target.terms);
  const count = doc?.sections ?? 0;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const left = target.resume ? await placeLeft(target.docId) : null;
      const ask = left ? left.o : target.ordinal;
      const [r, there, book] = await Promise.all([api.getDoc(target.docId), around(target.docId, ask), api.docEpub(target.docId).catch(() => null)]);
      const ordinal = Math.min(ask, Math.max(0, r.doc.sections - 1));
      const secs = ordinal === ask ? there : await around(target.docId, ordinal);
      // a PDF without text (scanned), or marked «always as original», opens on its original — also a Calibre book
      // whose PDF stays on the PC (09-12-2026: the «rotos» whose letters could not be read open on their PDF).
      // Only for those is it looked for before showing the text; for the rest, after.
      const asPdf =
        opensIn(
          {
            marked: r.doc.tags.includes(ALWAYS_ORIGINAL),
            size: r.doc.size,
            ofText: !!target.line || r.doc.collection === GANODDESA || r.doc.collection === VRAJA_LILA,
            good: goodText(r.doc, book),
            pictures: isPrinted(r.doc),
          },
          bookViews[r.doc.id],
        ) === "pdf";
      const first = !r.doc.original && asPdf;
      const srcPdf = first ? await api.docSourcePdf(r.doc.id).catch(() => null) : null;
      if (cancelled) return;
      const pdf = !!r.doc.original?.toLowerCase().endsWith(".pdf") || !!srcPdf;
      const original = pdf && asPdf;
      setDoc(r.doc);
      setEpub(book);
      setToc(r.toc);
      setPcPdf(first || r.doc.original ? srcPdf : undefined);
      setView(original ? "original" : "text");
      setResumed(left ? left.p : null);
      const find = toFind(target.terms, secs, ordinal);
      setTerms(find.terms);
      if (original) {
        const ord = target.terms.length ? find.ordinal : ordinal;
        const pages = pagesOf(r.toc[ord]?.heading);
        const typed = target.terms.find((x) => x.phrase)?.phrase ?? target.terms.map((x) => x.words.join(" ")).join(" ");
        const frac = (c: number) => Math.min(0.999, c / Math.max(1, r.toc[ord]?.size ?? 1));
        setPdfAt(
          typed
            ? { find: typed, near: pages ? { from: pages[0], to: pages[1], sure: true } : undefined, into: readUpTo(r.toc, ord, 0) }
            : { page: left?.pg ?? paperPage(r.toc, ord, frac(left?.c ?? target.c ?? 0))?.page ?? (ord > 0 ? undefined : 1), into: readUpTo(r.toc, ord, 0) },
        );
      }
      setSpot(
        left
          ? { ordinal, c: left.c, secs }
          : { ordinal: target.c === undefined && !target.line ? find.ordinal : ordinal, c: target.c, line: target.line, hit: target.terms.length > 0 && target.c === undefined && !target.line, secs },
      );
      onLoaded(r.doc);
      if (first || r.doc.original) return;
      const later = await api.docSourcePdf(r.doc.id).catch(() => null);
      if (!cancelled) setPcPdf(later);
    })().catch((e) => onToast(String(e)));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  const isPdf = !!doc?.original?.toLowerCase().endsWith(".pdf");
  // a PDF to look at: kept in the database, or its Calibre book on the PC (Whisper, 07-12-2026: «un ojo que me haga el switch»)
  const pdfUrl = !doc ? null : isPdf ? fileUrl("original", doc.id) : pcPdf ? srcPdfUrl(doc.id) : null;

  // the chapters: the text's own parts, or those found in a book that is kept by pages
  const { list: found, looking } = useChapters(doc, toc, doc && !isPdf && pcPdf === undefined ? undefined : pdfUrl);
  const chapters = useMemo(() => {
    if (!found.length) return ownContents(toc);
    // (what there is before the first one)
    const first = found[0].ord === 0 && found[0].at < 0.01;
    return first ? found : [{ title: t.rd.beginning, ord: 0, at: 0, level: 0 }, ...found];
  }, [found, toc, t]);
  const flowing = useMemo(() => flows(toc), [toc]);
  // the same contents by the pages of the PDF, in the books that are kept by pages
  const pdfContents = useMemo(() => {
    const list = chapters.flatMap((c) => {
      const p = paperPage(toc, c.ord, c.at);
      return p ? [{ title: c.title, page: p.page, level: c.level }] : [];
    });
    return found.length > 0 && list.length === chapters.length ? list : undefined;
  }, [chapters, toc, found.length]);
  const onPdfPage = useCallback(
    (page: number, of: number) => {
      pdfPlace.current = { page, of };
      if (!doc) return;
      const at = placeOfPage(toc, page);
      p.onPlace(doc.id, { ordinal: at?.ord ?? 0, c: 0 });
      if (!target.terms.length) keepPlace(doc.id, { o: at?.ord ?? 0, c: 0, p: page / of, t: Date.now(), pg: page });
    },
    [doc, toc, target], // eslint-disable-line react-hooks/exhaustive-deps
  );
  // the one that was chosen, while one is where it begins (its place is only more or less in the list); if not, by the place
  const chosen = useRef<{ i: number; at: string | null; of: unknown } | null>(null);
  const aimed = here ? `${here.aim.ord}:${here.aim.c}` : "";
  const picked = chosen.current?.of === chapters && chosen.current.at === aimed ? chosen.current.i : null;
  const chapter = picked ?? (here ? chapterAt(chapters, here.aim.ord, here.aim.frac) : 0);
  const goChapter = useCallback(
    (i: number) => {
      const c = chapters[Math.max(0, Math.min(i, chapters.length - 1))];
      if (!c) return;
      chosen.current = { i, at: null, of: chapters };
      setSpot({ ordinal: c.ord, frac: c.at || undefined, said: c.said, title: c.title });
    },
    [chapters],
  );
  /** the next chapter, or the one before (a group and its first chapter begin at the same place) */
  const stepChapter = (d: 1 | -1) => {
    const c = chapters[chapter];
    let i = chapter + d;
    while (chapters[i] && c && chapters[i].ord === c.ord && chapters[i].at === c.at) i += d;
    if (chapters[i]) goChapter(i);
  };
  // the page of each one: the one of the paper book, or how far into the text it is
  const chapterPages = useMemo(
    () =>
      chapters.map((c) => {
        const at = paperPage(toc, c.ord, c.at);
        return at ? String(at.page) : `${Math.round(readUpTo(toc, c.ord, c.at) * 100)} %`;
      }),
    [chapters, toc],
  );
  // hundreds of chapters in some books: written once
  const contents = useMemo(
    () =>
      chapters.map((c, i) => (
        <option key={i} value={i}>
          {"\u2003".repeat(c.level) + c.title}
        </option>
      )),
    [chapters],
  );

  const lines = useLines(p.bookmarks, doc?.id ?? null);
  const marks = useMemo(() => p.bookmarks.filter((b) => b.docId === doc?.id).sort((a, b) => a.ordinal - b.ordinal || a.id - b.id), [p.bookmarks, doc?.id]);
  const drawn = !!doc && !!spot;
  useEffect(() => {
    const el = root.current;
    if (!el || !drawn) return;
    const ro = new ResizeObserver(() => setRoomy(el.clientWidth >= PANEL_FROM));
    ro.observe(el);
    return () => ro.disconnect();
  }, [drawn]);

  const read = here && doc ? (here.end ? 1 : readUpTo(toc, here.ord, here.frac)) : 0;
  // how many times it has moved since it was opened
  const moved = useRef({ target, at: "", n: 0 });
  const onHere = useCallback(
    (h: Here) => {
      // (the first place it says after a chapter was chosen is where that chapter begins)
      if (chosen.current?.at === null) chosen.current.at = `${h.aim.ord}:${h.aim.c}`;
      setHere(h);
      if (!doc) return;
      // (the place is the letter one was left at, not the first of its page: or it would go back a little each time)
      const { ord, c } = h.aim;
      const m = moved.current;
      if (m.target !== target) moved.current = { target, at: `${ord}:${c}`, n: 0 };
      else if (m.at !== `${ord}:${c}`) (m.at = `${ord}:${c}`), m.n++;
      const n = moved.current.n;
      if (n > 3) setResumed(null);
      p.onPlace(doc.id, { ordinal: ord, c });
      if (h.end) p.lecture?.onEnd();
      // a word found or a bookmark, only looked at, does not take the place of where one is reading
      const glance = target.terms.length > 0 || !!target.line || target.c !== undefined;
      if (n > (glance ? 2 : 0)) keepPlace(doc.id, { o: ord, c, p: h.end ? 1 : readUpTo(toc, ord, h.aim.frac), t: Date.now() });
    },
    [doc, toc, target], // eslint-disable-line react-hooks/exhaustive-deps
  );

  // ---- all the screen
  useEffect(() => {
    document.documentElement.classList.toggle("reading-full", full);
    // (the box to search, now hidden, does not keep the keys)
    if (full) (document.activeElement as HTMLElement | null)?.blur();
    getCurrentWindow().setFullscreen(full).catch(() => {});
    if (!full) return;
    return () => {
      document.documentElement.classList.remove("reading-full");
      getCurrentWindow().setFullscreen(false).catch(() => {});
    };
  }, [full]);
  const shut = () => (setMenu(false), setWhere(false), setAa(false));

  const goStart = () => (setResumed(null), setSpot({ ordinal: 0 }));
  const onKey = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.altKey || e.metaKey) return;
    if (e.key === "F11") return e.preventDefault(), shut(), setFull((f) => !f);
    if (document.querySelector(".modal-backdrop, .ctx-menu")) return;
    const on = document.activeElement as HTMLElement | null;
    const typing = !!on && (/^(INPUT|TEXTAREA|SELECT)$/.test(on.tagName) || on.isContentEditable);
    if (e.key === "F3") return e.preventDefault(), text.current?.hit(e.shiftKey ? -1 : 1);
    if (e.key === "Escape") return menu || where || aa ? shut() : typing ? undefined : setFull(false);
    const other = !typing && e.ctrlKey && !e.shiftKey && (e.key === "ArrowRight" ? p.lecture?.next : e.key === "ArrowLeft" ? p.lecture?.prev : undefined);
    if (other) return e.preventDefault(), onOpenDoc(other.id);
    if (typing || e.ctrlKey || view !== "text") return;
    const turn = (d: 1 | -1) => (e.preventDefault(), text.current?.turn(d));
    if (e.key === "PageDown" || (reading.pages && (e.key === "ArrowRight" || e.key === "ArrowDown"))) turn(1);
    else if (e.key === "PageUp" || (reading.pages && (e.key === "ArrowLeft" || e.key === "ArrowUp"))) turn(-1);
    else if (e.key === " " && !on?.closest("button, a, summary")) turn(e.shiftKey ? -1 : 1);
    else if (e.key === "Home") (e.preventDefault(), goStart());
    else if (e.key === "End" && count) (e.preventDefault(), setSpot({ ordinal: count - 1, frac: 1 }));
  };
  const onKeyNow = useRef(onKey);
  onKeyNow.current = onKey;
  useEffect(() => {
    const f = (e: KeyboardEvent) => onKeyNow.current(e);
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []);

  const someMenu = menu || where || aa;
  useEffect(() => {
    if (!someMenu) return;
    const close = () => (setMenu(false), setWhere(false), setAa(false));
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [someMenu]);

  const onLink = async (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest("a");
    if (!a) return;
    e.preventDefault();
    const wl = a.getAttribute("data-wikilink");
    try {
      if (a.dataset.person) p.onPerson(Number(a.dataset.person));
      else if (wl) {
        const r = await api.resolveLink(wl);
        if (r.kind === "doc") onOpenDoc(r.id);
        else if (r.kind === "person") p.onPerson(r.id);
        else onToast(`? ${wl}`);
      } else {
        const href = a.getAttribute("href");
        if (href && /^(https?:|mailto:)/.test(href)) await api.openExternal(href);
      }
    } catch (err) {
      onToast(String(err));
    }
  };

  if (!doc || !spot) return <div className="reader" />;

  const multi = count > 1;
  // the «Gaṇoddeśa» texts are always read with the markdown drawn (no #, **), with an ornament and calligraphy
  // the «Vraja-Nitya-līlā» texts the same way, in blue
  const vraja = doc.collection === VRAJA_LILA;
  const gano = doc.collection === GANODDESA || vraja;
  // a book kept as text whose big PDF stayed in its folder (the Anthology): open that PDF
  const outsidePdf = !doc.original && /\.pdf$/i.test(doc.source ?? "") ? doc.source : null;
  const book = !gano && !p.lecture && isBook(doc, epub);
  const style: ReaderStyle = gano ? "plain" : book ? tidyStyle(bookStyle) : p.readerStyle;
  const epubLook = style === "epub";
  const canPanel = book && view === "text" && (chapters.length > 1 || looking);
  const withPanel = canPanel && panel && roomy && !full;
  // «Kindle» style (Whisper, 23-11-2026): the text on an e-reader screen, the book's title where the brand goes
  const kindle = style === "kindle";
  const paged = reading.pages;
  const home = p.libraryOf?.(doc) ?? null;
  // the page of the paper book, for the books that are kept in pieces «pp. 397–400»; the PDF opens on it
  const paper = here ? paperPage(toc, here.ord, here.frac) : null;
  const editSection = () => {
    const ord = here?.aim.ord ?? spot.ordinal;
    api.getSections(doc.id, ord, ord).then(([s]) => s && p.onEdit(doc, s), (e) => onToast(String(e)));
  };
  /** the text and its PDF: each one where the other was. This book will open so. */
  const toggleOriginal = () => {
    if (view === "original") {
      const at = pdfPlace.current && placeOfPage(toc, pdfPlace.current.page);
      if (at) setSpot({ ordinal: at.ord, frac: at.frac || undefined });
      else if (here) setSpot({ ordinal: here.aim.ord, c: here.aim.c });
    } else setPdfAt({ page: paper?.page ?? pdfPlace.current?.page, into: read });
    setBookViews(leave(bookViews, doc.id, view === "original" ? "text" : "pdf", { good: goodText(doc, epub), pictures: isPrinted(doc) }));
    setView(view === "original" ? "text" : "original");
  };
  const minutes = minutesFor(toc.reduce((n, e) => n + e.size, 0) * (1 - read));
  const guard = (f: () => Promise<unknown>) => () => {
    shut();
    f().catch((e) => onToast(String(e)));
  };
  // «Abrir siempre como original»: for a PDF kept in the database or a Calibre book's PDF on the PC
  const alwaysBtn = (
    <button
      onClick={guard(async () => {
        const on = !doc.tags.includes(ALWAYS_ORIGINAL);
        await api.setDocTag(doc.id, ALWAYS_ORIGINAL, on);
        setDoc({ ...doc, tags: on ? [...doc.tags, ALWAYS_ORIGINAL] : doc.tags.filter((x) => x !== ALWAYS_ORIGINAL) });
        if (on) setView("original");
      })}
    >
      <FileImage size={15} /> {doc.tags.includes(ALWAYS_ORIGINAL) ? t.alwaysOriginalOff : t.alwaysOriginal}
    </button>
  );

  const cls = [
    "reader",
    gano && "gano-view",
    vraja && "vraja-view",
    kindle && view === "text" && "kindle-view",
    epubLook && view === "text" && "epub-view",
    withPanel && "with-panel",
    peek || someMenu ? "peek" : "",
  ];
  const pageText = (
    <ReaderText
      ref={text}
      docId={doc.id}
      count={count}
      spot={spot}
      terms={terms}
      lines={lines}
      names={p.names}
      self={doc.personId}
      paged={paged}
      wide={!kindle || full}
      twoFrom={epubLook ? TWO_EPUB : undefined}
      source={style === "editor"}
      look={style === "editor" ? "src-view" : style}
      fontSize={fontSize}
      flowing={flowing}
      empty={doc.size < 50 && <p className="muted no-text">{doc.original ? t.noTextHint : ""}</p>}
      onHere={onHere}
      onHits={setHits}
      onLink={onLink}
      onError={(e) => onToast(String(e))}
    />
  );
  // (on top of the page of a book, the chapter: «pp. 97–102» is not a name)
  const named = found.length > 0 || (epubLook && chapters.length > 1 && !byPages(toc));
  const chapterName = named ? (chapters[chapter]?.title ?? "") : multi && !flowing ? (toc[here?.ord ?? 0]?.heading ?? "") : "";
  const foot = here && doc.size >= 50 && (
    <div className="page-foot">
      <i className="pf-line" style={{ transform: `scaleX(${read})` }} />
      {/* at the end of a lecture, the one after it */}
      {here.end && p.lecture?.next && (
        <button className="pf-next" onClick={() => onOpenDoc(p.lecture!.next!.id)} title={t.lects.nextHint(p.lecture.next.title)}>
          <b>{t.lects.nextOne}</b> <span>{p.lecture.next.title}</span> <ChevronRight size={13} />
        </button>
      )}
      <span className="pf-chapter" hidden={here.end && !!p.lecture?.next}>{epubLook ? "" : chapterName}</span>
      {resumed !== null && !here.start && (
        <span className="resumed">
          {t.rd.resumed(Math.round(resumed * 100))}
          <button className="link-btn" onClick={goStart}>
            {t.rd.toStart}
          </button>
          <button className="icon-btn" title={t.close} onClick={() => setResumed(null)}>
            <X size={12} />
          </button>
        </span>
      )}
      <span className="pf-where">
        {[
          paper ? t.rd.pageOf(paper.page, paper.of) : here.screen && here.screen.of > 1 ? t.rd.pageOf(here.screen.page + 1, here.screen.of) : "",
          `${Math.round(read * 100)} %`,
          here.end ? "" : t.rd.left(minutes),
        ]
          .filter(Boolean)
          .join(" · ")}
      </span>
    </div>
  );

  return (
    <div ref={root} className={cls.filter(Boolean).join(" ")} onMouseMove={full ? (e) => setPeek((was) => e.clientY < (was ? 150 : 6)) : undefined}>
      {gano && view === "text" && <Mandala className="gano-mandala" />}
      {withPanel && (
        <ContentsPanel
          key={doc.id}
          t={t}
          doc={doc}
          author={doc.dir.split("/").slice(1).join(" › ")}
          chapters={chapters}
          pages={chapterPages}
          looking={looking}
          now={chapter}
          onGo={goChapter}
          marks={marks}
          onMark={(b) => setSpot(b.quote ? { ordinal: b.ordinal, line: { quote: b.quote, nth: b.nth } } : { ordinal: b.ordinal })}
          onClose={() => setPanel(false)}
        />
      )}
      <header className="reader-head">
        <div className="reader-title">
          <div className="meta">
            {p.onBack && (
              <button className="btn ghost small reader-back" onClick={p.onBack} title={t.goBack}>
                <ArrowLeft size={14} /> {t.backToRecord}
              </button>
            )}
            {p.lecture && (
              <span className="lec-steps">
                {p.lecture.onList && (
                  <button className="btn ghost small" onClick={p.lecture.onList} title={t.lects.show}>
                    <ListTree size={14} /> {t.lects.list}
                  </button>
                )}
                <button className="btn ghost small" disabled={!p.lecture.prev} onClick={() => onOpenDoc(p.lecture!.prev!.id)} title={p.lecture.prev && t.lects.prevHint(p.lecture.prev.title)}>
                  <ChevronLeft size={14} /> {t.lects.prev}
                </button>
                <button className="btn ghost small" disabled={!p.lecture.next} onClick={() => onOpenDoc(p.lecture!.next!.id)} title={p.lecture.next && t.lects.nextHint(p.lecture.next.title)}>
                  {t.lects.next} <ChevronRight size={14} />
                </button>
              </span>
            )}
            <CollectionChip name={doc.collection} onClick={p.lecture?.onPage} />
            {doc.person && doc.personId && (
              <button className="person-chip" onClick={() => p.onPerson(doc.personId!)} title={t.openPerson}>
                <UserRound size={12} /> {doc.person}
              </button>
            )}
            {doc.date && <span>{formatDate(doc.date, lang)}</span>}
            {/* (the year of a lecture is in its label) */}
            {!p.lecture && (
              <span className="path" title={doc.source ? `${t.importedFrom}: ${doc.source}` : undefined}>
                {doc.dir.split("/").slice(1).join(" › ")}
              </span>
            )}
          </div>
          <h1>{doc.title}</h1>
          {doc.tags.some((tg) => !OWN_LABELS.includes(tg)) && (
            <div className="tags">
              {doc.tags.filter((tg) => !OWN_LABELS.includes(tg)).slice(0, 10).map((tg) => (
                <span key={tg} className="tag">
                  #{tg}
                </span>
              ))}
            </div>
          )}
        </div>
        {/* (a button that has been clicked does not keep the space bar, which turns the page) */}
        <div className="reader-tools" onClick={(e) => e.detail > 0 && (document.activeElement as HTMLElement | null)?.blur()}>
          {canPanel && roomy && !panel && !full && (
            <button className="icon-btn" title={t.rd.panelShow} onClick={() => setPanel(true)}>
              <PanelLeftOpen size={18} />
            </button>
          )}
          {pdfUrl && isPrinted(doc) && (
            <span className="seg small pages-or-text">
              <button className={view === "original" ? "on" : ""} title={t.eyePdf} onClick={() => view !== "original" && toggleOriginal()}>
                {t.rd.asPages}
              </button>
              <button className={view === "original" ? "" : "on"} title={t.eyeText} onClick={() => view === "original" && toggleOriginal()}>
                {t.rd.asText}
              </button>
            </span>
          )}
          {pdfUrl && !isPrinted(doc) && (
            <button
              className={`icon-btn ${view === "original" ? "on" : ""}`}
              title={view === "original" ? t.eyeText : t.eyePdf}
              onClick={toggleOriginal}
            >
              {view === "original" ? <BookOpenText size={18} /> : <Eye size={18} />}
            </button>
          )}
          {epub && (
            <button className="icon-btn epub-btn" title={epub.same ? t.epubOpen : t.epubNewer} onClick={guard(() => api.openEpub(doc.id))}>
              EPUB
            </button>
          )}
          <div className="menu-wrap">
            <button
              className={`icon-btn ${where ? "on" : ""}`}
              title={t.whereBook}
              onClick={(e) => {
                e.stopPropagation();
                shut();
                setWhere(!where);
              }}
            >
              <LibraryBig size={18} />
            </button>
            {where && (
              <div className="menu where-menu" onClick={(e) => e.stopPropagation()}>
                <div className="where-head">{t.whereInApp}</div>
                <div className="where-path">{doc.dir.split("/").join(" › ")}</div>
                {home && p.onLibrary && (
                  <button onClick={() => (setWhere(false), p.onLibrary!(home.id))}>
                    <LibraryBig size={15} /> {t.whereOpenLibrary(home.name)}
                  </button>
                )}
                {p.onReveal && (
                  <button onClick={() => (setWhere(false), p.onReveal!(doc))}>
                    <LocateFixed size={15} /> {t.whereInTree}
                  </button>
                )}
                <hr />
                <div className="where-head">{t.whereOnPc}</div>
                {pcPdf ? (
                  <>
                    <div className="where-path mono" title={pcPdf}>{pcPdf}</div>
                    <button onClick={guard(() => api.revealFile(pcPdf))}>
                      <FolderOpen size={15} /> {t.whereShowFolder}
                    </button>
                  </>
                ) : (
                  <div className="where-path muted">{doc.original ? doc.original : t.whereNoPc}</div>
                )}
                {epub && (
                  <>
                    <div className="where-path mono" title={epub.path}>{epub.path}</div>
                    <button onClick={guard(() => api.revealFile(epub.path))}>
                      <FolderOpen size={15} /> {t.whereShowFolder}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
          {view === "text" && (
            <div className="menu-wrap">
              <button
                className={`icon-btn ${aa ? "on" : ""}`}
                title={t.rd.aaHint}
                onClick={(e) => {
                  e.stopPropagation();
                  shut();
                  setAa(!aa);
                }}
              >
                <span className="aa-mark">Aa</span>
              </button>
              {aa && <AaMenu t={t} fontSize={fontSize} onFontSize={onFontSize} style={style} onStyle={book ? setBookStyle : p.onReaderStyle} fixed={gano} />}
            </div>
          )}
          {view === "text" && (
            <button className={`icon-btn ${full ? "on" : ""}`} title={full ? t.rd.fullOff : t.rd.full} onClick={() => setFull(!full)}>
              {full ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
            </button>
          )}
          <button
            className="icon-btn"
            title={t.addBookmark}
            onClick={() => {
              const w = text.current?.words();
              p.onBookmark(doc.id, w?.ordinal ?? here?.ord ?? 0, w ? { quote: w.quote, nth: w.nth, colour: "" } : undefined);
            }}
          >
            <Star size={18} />
          </button>
          <button className="icon-btn" title={t.searchInDoc} onClick={() => p.onSearchInDoc(doc)}>
            <TextSearch size={18} />
          </button>
          <button className="icon-btn" title={t.edit} onClick={editSection}>
            <Pencil size={17} />
          </button>
          <div className="menu-wrap">
            <button
              className={`icon-btn ${menu ? "on" : ""}`}
              title={t.more}
              onClick={(e) => {
                e.stopPropagation();
                shut();
                setMenu(!menu);
              }}
            >
              <MoreHorizontal size={18} />
            </button>
            {menu && (
              <div className="menu" onClick={(e) => e.stopPropagation()}>
                {doc.original && (
                  <>
                    <button onClick={guard(() => api.openOriginal(doc.id))}>
                      <ExternalLink size={15} /> {t.openOriginal}
                    </button>
                    <button onClick={() => (setMenu(false), p.onSaveOriginal(doc))}>
                      <Download size={15} /> {t.saveOriginal}
                    </button>
                    {isPdf && alwaysBtn}
                  </>
                )}
                {!doc.original && pcPdf && alwaysBtn}
                {outsidePdf && (
                  <button onClick={guard(() => api.openExternal(outsidePdf))}>
                    <ExternalLink size={15} /> {t.openPdf}
                  </button>
                )}
                <button onClick={() => (setMenu(false), p.onExport(doc))}>
                  <FileDown size={15} /> {t.exportText}
                </button>
                <button onClick={() => (setMenu(false), editSection())}>
                  <Pencil size={15} /> {t.editTitle}
                </button>
                <button onClick={() => (setMenu(false), p.onVersions(doc))}>
                  <History size={15} /> {t.versions}
                </button>
                <hr />
                <button className="danger" onClick={() => (setMenu(false), p.onTrash(doc))}>
                  <Trash2 size={15} /> {t.moveToTrash}
                </button>
              </div>
            )}
          </div>
        </div>
        {view === "text" && ((chapters.length > 1 && !withPanel) || hits.total > 0) && (
          <div className="toc-row">
            {chapters.length > 1 && !withPanel && (
              <>
                <button className="icon-btn" disabled={chapter <= 0} title={t.rd.prevChapter} onClick={() => stepChapter(-1)}>
                  <ChevronLeft size={18} />
                </button>
                <select
                  value={Math.max(0, chapter)}
                  onChange={(e) => {
                    goChapter(Number(e.target.value));
                    // (the arrows turn the pages again)
                    e.target.blur();
                  }}
                  title={t.contents}
                >
                  {contents}
                </select>
                <button className="icon-btn" disabled={chapter >= chapters.length - 1} title={t.rd.nextChapter} onClick={() => stepChapter(1)}>
                  <ChevronRight size={18} />
                </button>
              </>
            )}
            {hits.total > 0 && (
              <div className="hit-count">
                <Search size={14} />
                <button title={t.prevHit} onClick={() => text.current?.hit(-1)}>
                  <ChevronUp size={16} />
                </button>
                <span>
                  {hits.cur} / {hits.total}
                </span>
                <button title={t.nextHit} onClick={() => text.current?.hit(1)}>
                  <ChevronDown size={16} />
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      {view === "original" ? (
        <Suspense fallback={null}>
          <PdfView
            key={`${doc.id}:${target.nonce}`}
            t={t}
            url={pdfUrl ?? fileUrl("original", doc.id)}
            page={pdfAt.page}
            find={pdfAt.find}
            near={pdfAt.near}
            into={pdfAt.into}
            contents={pdfContents}
            onPage={onPdfPage}
            // (a scanned book, or one whose letters cannot be read: its text has them)
            onLost={doc.size >= 50 ? () => setView("text") : undefined}
            onError={(e) => {
              onToast(String(e));
              if (doc.size >= 50) setView("text");
            }}
          />
        </Suspense>
      ) : (
        <div className={`reader-stage${paged ? " paged" : ""}`} ref={stage}>
          {paged && (
            <button className="page-arrow back" disabled={!!here?.start} title={t.rd.back} onClick={() => text.current?.turn(-1)}>
              <ChevronLeft size={30} strokeWidth={1.5} />
            </button>
          )}
          {/* (the same boxes in every style: the text stays where it is when the style changes) */}
          <div className={kindle ? "kindle-device" : "no-device"}>
            <div className="reader-screen">
              {epubLook && (withPanel || full) && <div className="page-top">{chapterName || doc.title}</div>}
              {pageText}
              {foot}
            </div>
            {kindle && (
              <div className="kindle-brand" title={doc.title}>
                {doc.title}
              </div>
            )}
          </div>
          {paged && (
            <button className="page-arrow on" disabled={!!here?.end} title={t.rd.on} onClick={() => text.current?.turn(1)}>
              <ChevronRight size={30} strokeWidth={1.5} />
            </button>
          )}
          <SelectBar
            t={t}
            root={stage}
            lines={lines}
            at={`${here?.ord}:${here?.c}`}
            onAdd={(marks, colour) => p.onUnderline(doc.id, marks, colour)}
            onChange={p.onLineChange}
            onDelete={(l) => p.onLineDelete(doc.id, l)}
            onCopy={p.onCopy}
          />
        </div>
      )}
    </div>
  );
}
