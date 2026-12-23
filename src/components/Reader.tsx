import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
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
  LocateFixed,
  FileDown,
  History,
  MoreHorizontal,
  Pencil,
  Star,
  TextSearch,
  Trash2,
  UserRound,
} from "lucide-react";
import { ALWAYS_ORIGINAL, api, DocInfo, GANODDESA, VRAJA_LILA, fileUrl, srcPdfUrl, SectionText, TocEntry } from "../api";
import { highlightDom, Term } from "../fold";
import { formatDate, Lang, T } from "../i18n";
import { renderMarkdown, renderSource } from "../markdown";
import { linkNames, NameIndex } from "../personLinks";
import { CollectionChip } from "./ui";
import { Mandala } from "./Mandala";

/** "editor" shows the markdown as written (monospace, coloured signs). */
export type ReaderStyle = "editor" | "serif" | "sans" | "kindle";

export interface ReaderTarget {
  docId: number;
  ordinal: number;
  terms: Term[];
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
  onOpenDoc: (docId: number, ordinal: number) => void;
  onPerson: (id: number) => void;
  /** back to where the text was opened from (the record, the results…) */
  onBack?: () => void;
  onLoaded: (doc: DocInfo) => void;
  /** the section being read (to come back to it with "Back") */
  onSection: (docId: number, ordinal: number) => void;
  onSearchInDoc: (doc: DocInfo) => void;
  onBookmark: (docId: number, ordinal: number) => void;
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

const WINDOW_BEFORE = 1;
const WINDOW_AFTER = 2;
const LOAD_STEP = 3;

/** One section of a text. (memo: the reader draws itself again often — the section being read, the menus — and the text must not.) */
export const SectionView = memo(function SectionView({
  s,
  terms,
  multi,
  source,
  names,
  self,
  book,
}: {
  s: SectionText;
  terms: Term[];
  multi: boolean;
  source: boolean;
  /** book look (the record's text): a paragraph that is all a quotation is set as one */
  book?: boolean;
  /** names of the records, to link them in the text */
  names: NameIndex | null;
  /** the text's own record (not linked) */
  self: number | null;
}) {
  const ref = useRef<HTMLElement>(null);
  const html = useMemo(() => (source ? renderSource(s.text) : renderMarkdown(s.text)), [s.text, source]);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.innerHTML = html;
    linkNames(el, names, self);
    highlightDom(el, terms);
    // Obsidian image embeds point at files that are not in the database.
    el.querySelectorAll("img[data-attach]").forEach((i) => i.classList.add("missing"));
    // Kindle drop cap: only when the first paragraph starts with a letter (not «(», «"», «—», a digit…).
    const firstP = el.querySelector(":scope > p");
    if (firstP && !/^\p{L}/u.test((firstP.textContent ?? "").trimStart())) firstP.classList.add("no-cap");
    if (book)
      el.querySelectorAll(":scope > p").forEach((p) => {
        const x = (p.textContent ?? "").trim();
        if (x.length < 900 && /^[“"«]/.test(x) && /[”"»][.)]?$/.test(x)) p.classList.add("quote");
      });
  }, [html, terms, names, self, book]);
  return <section ref={ref} className={multi ? "sec multi" : "sec"} data-ord={s.ordinal} />;
});

/** the sections around one, to start reading there */
const around = (docId: number, ordinal: number) => api.getSections(docId, Math.max(0, ordinal - WINDOW_BEFORE), ordinal + WINDOW_AFTER);

export function Reader(p: Props) {
  const { target, t, lang, fontSize, readerStyle, onFontSize, onOpenDoc, onLoaded, onToast } = p;
  const [doc, setDoc] = useState<DocInfo | null>(null);
  const [toc, setToc] = useState<TocEntry[]>([]);
  const [sections, setSections] = useState<SectionText[]>([]);
  const [markIdx, setMarkIdx] = useState<{ cur: number; total: number }>({ cur: 0, total: 0 });
  const [currentOrd, setCurrentOrd] = useState(0);
  const [menu, setMenu] = useState(false);
  const [view, setView] = useState<"text" | "original">("text");
  // «¿Dónde está este libro?» (07-12-2026) and the PDF on the PC a book of Calibre came from
  const [where, setWhere] = useState(false);
  const [pcPdf, setPcPdf] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const pendingScroll = useRef<{ ordinal: number } | null>(null);
  const prependAnchor = useRef<number | null>(null);
  const loading = useRef(false);
  // goes up each time the reader goes to another place: what was asked for before and comes late is not wanted
  const place = useRef(0);
  const terms = target.terms;

  const lo = sections[0]?.ordinal ?? 0;
  const hi = sections[sections.length - 1]?.ordinal ?? -1;
  const count = doc?.sections ?? 0;

  const jump = async (docId: number, ordinal: number) => {
    const mine = ++place.current;
    const secs = await around(docId, ordinal);
    if (mine !== place.current) return;
    pendingScroll.current = { ordinal };
    setSections(secs);
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [r, there] = await Promise.all([api.getDoc(target.docId), around(target.docId, target.ordinal)]);
      const ordinal = Math.min(target.ordinal, Math.max(0, r.doc.sections - 1));
      const secs = ordinal === target.ordinal ? there : await around(target.docId, ordinal);
      // a PDF without text (scanned), or marked «always as original», opens on its original — also a Calibre book
      // whose PDF stays on the PC (09-12-2026: the «rotos» whose letters could not be read open on their PDF).
      // Only for those is it looked for before showing the text; for the rest, after.
      const marked = r.doc.tags.includes(ALWAYS_ORIGINAL);
      const first = !r.doc.original && (marked || r.doc.size < 50);
      const srcPdf = first ? await api.docSourcePdf(r.doc.id).catch(() => null) : null;
      if (cancelled) return;
      const pdf = !!r.doc.original?.toLowerCase().endsWith(".pdf") || !!srcPdf;
      const original = pdf && (marked || (r.doc.size < 50 && !target.terms.length));
      setDoc(r.doc);
      setToc(r.toc);
      setPcPdf(srcPdf);
      setView(original ? "original" : "text");
      place.current++;
      pendingScroll.current = { ordinal };
      setSections(secs);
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

  // One entry per match (a phrase split over several <mark>s counts once).
  const allMarks = () => Array.from(bodyRef.current?.querySelectorAll<HTMLElement>("mark.hl.start") ?? []);

  const focusMark = useCallback((i: number, smooth = true) => {
    const marks = allMarks();
    if (!marks.length) return;
    const idx = ((i % marks.length) + marks.length) % marks.length;
    bodyRef.current?.querySelectorAll("mark.hl.current").forEach((m) => m.classList.remove("current"));
    bodyRef.current?.querySelectorAll(`mark.hl[data-m="${marks[idx].dataset.m}"]`).forEach((m) => m.classList.add("current"));
    marks[idx].scrollIntoView({ block: "center", behavior: smooth ? "smooth" : "auto" });
    setMarkIdx({ cur: idx + 1, total: marks.length });
  }, []);

  useLayoutEffect(() => {
    const scroller = scrollRef.current;
    const body = bodyRef.current;
    if (!scroller || !body) return;
    if (prependAnchor.current !== null) {
      scroller.scrollTop += scroller.scrollHeight - prependAnchor.current;
      prependAnchor.current = null;
    }
    const marks = allMarks();
    setMarkIdx((m) => ({ cur: Math.min(m.cur, marks.length), total: marks.length }));
    const ps = pendingScroll.current;
    if (!ps) return;
    pendingScroll.current = null;
    const secEl = body.querySelector<HTMLElement>(`section[data-ord="${ps.ordinal}"]`);
    const firstMark = secEl?.querySelector<HTMLElement>("mark.hl.start");
    if (firstMark) focusMark(marks.indexOf(firstMark), false);
    else if (secEl && ps.ordinal > 0) {
      scroller.scrollTop = secEl.offsetTop - 16;
      setMarkIdx({ cur: 0, total: marks.length });
    } else scroller.scrollTop = 0;
    setCurrentOrd(ps.ordinal);
    body.classList.remove("enter");
    void body.offsetWidth;
    body.classList.add("enter");
  }, [sections, focusMark, view]);

  useEffect(() => {
    if (doc && sections.length) p.onSection(doc.id, currentOrd);
  }, [currentOrd, doc, sections.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadMore = useCallback(
    async (dir: "up" | "down") => {
      if (!doc || loading.current) return;
      if (dir === "down" && hi >= count - 1) return;
      if (dir === "up" && lo <= 0) return;
      loading.current = true;
      const mine = place.current;
      try {
        if (dir === "down") {
          const more = await api.getSections(doc.id, hi + 1, hi + LOAD_STEP);
          if (mine !== place.current) return;
          setSections((s) => [...s, ...more]);
        } else {
          const more = await api.getSections(doc.id, Math.max(0, lo - LOAD_STEP), lo - 1);
          if (mine !== place.current) return;
          prependAnchor.current = scrollRef.current?.scrollHeight ?? 0;
          setSections((s) => [...more, ...s]);
        }
      } finally {
        loading.current = false;
      }
    },
    [doc, lo, hi, count],
  );

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    if (el.scrollTop + el.clientHeight > el.scrollHeight - 600) loadMore("down");
    else if (el.scrollTop < 300) loadMore("up");
    const secs = bodyRef.current?.querySelectorAll<HTMLElement>("section[data-ord]") ?? [];
    let ord = currentOrd;
    for (const s of Array.from(secs)) {
      if (s.offsetTop - el.scrollTop <= 90) ord = Number(s.dataset.ord);
      else break;
    }
    if (ord !== currentOrd) setCurrentOrd(ord);
    // Reading progress: position within the whole document (written straight on the bar: it changes at every step).
    const within = el.scrollHeight > el.clientHeight ? el.scrollTop / (el.scrollHeight - el.clientHeight) : 1;
    if (barRef.current) barRef.current.style.transform = `scaleX(${count > 1 ? (lo + within * (hi - lo + 1)) / count : within})`;
  };

  // hundreds of chapters in some books: written once
  const contents = useMemo(
    () =>
      toc.map((e) => (
        <option key={e.ordinal} value={e.ordinal}>
          {e.ordinal + 1}. {e.heading ?? doc?.title}
        </option>
      )),
    [toc, doc?.title],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "F3") {
        e.preventDefault();
        focusMark(markIdx.cur - 1 + (e.shiftKey ? -1 : 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focusMark, markIdx.cur]);

  useEffect(() => {
    if (!menu && !where) return;
    const close = () => (setMenu(false), setWhere(false));
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [menu, where]);

  const onBodyClick = async (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest("a");
    if (!a) return;
    e.preventDefault();
    const wl = a.getAttribute("data-wikilink");
    try {
      if (a.dataset.person) p.onPerson(Number(a.dataset.person));
      else if (wl) {
        const r = await api.resolveLink(wl);
        if (r.kind === "doc") onOpenDoc(r.id, 0);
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

  if (!doc) return <div className="reader" />;

  const multi = count > 1;
  // the «Gaṇoddeśa» texts are always read with the markdown drawn (no #, **), with an ornament and calligraphy
  // the «Vraja-Nitya-līlā» texts the same way, in blue
  const vraja = doc.collection === VRAJA_LILA;
  const gano = doc.collection === GANODDESA || vraja;
  // Gurudeva's lectures, on a parchment scroll (Whisper, 17-11-2026: a test)
  // (and the Bhakta Bandhav Anthology, 17-11-2026)
  const scroll = ["Lectures Gurudeva", "Anthology"].includes(doc.dir.split("/")[0]);
  // a book kept as text whose big PDF stayed in its folder (the Anthology): open that PDF
  const outsidePdf = !doc.original && /\.pdf$/i.test(doc.source ?? "") ? doc.source : null;
  const style: ReaderStyle = gano || scroll ? "serif" : readerStyle;
  // «Kindle» style (Whisper, 23-11-2026): the text on an e-reader screen, the book's title where the brand goes
  const kindle = style === "kindle";
  const isPdf = !!doc.original?.toLowerCase().endsWith(".pdf");
  // a PDF to look at: kept in the database, or its Calibre book on the PC (Whisper, 07-12-2026: «un ojo que me haga el switch»)
  const pdfUrl = isPdf ? fileUrl("original", doc.id) : pcPdf ? srcPdfUrl(doc.id) : null;
  const home = p.libraryOf?.(doc) ?? null;
  // the PDF opens on the page being read: the books are kept in pieces «pp. 397–400»
  const atPage = /\bpp?\.\s*(\d+)/.exec(toc.find((e) => e.ordinal === currentOrd)?.heading ?? "")?.[1];
  const pdfPage = atPage ? `#page=${atPage}` : "";
  const editSection = () => {
    const s = sections.find((x) => x.ordinal === currentOrd) ?? sections[0];
    if (s) p.onEdit(doc, s);
  };
  const guard = (f: () => Promise<unknown>) => () => {
    setMenu(false);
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
        setMenu(false);
      })}
    >
      <FileImage size={15} /> {doc.tags.includes(ALWAYS_ORIGINAL) ? t.alwaysOriginalOff : t.alwaysOriginal}
    </button>
  );

  return (
    <div className={vraja ? "reader gano-view vraja-view" : gano ? "reader gano-view" : scroll ? "reader scroll-view" : kindle && view === "text" ? "reader kindle-view" : "reader"}>
      {gano && view === "text" && <Mandala className="gano-mandala" />}
      {view === "text" && <div className="read-progress" ref={barRef} style={{ transform: "scaleX(0)" }} />}
      {/* the same «Back», always in sight at the bottom (Whisper, 16-11-2026: back to «Vaṁśa» after reading a verse) */}
      {p.onBack && (
        <button className="btn reader-back-float" onClick={p.onBack} title={t.goBack}>
          <ArrowLeft size={16} /> {t.backToRecord}
        </button>
      )}
      <header className="reader-head">
        <div className="reader-title">
          {p.onBack && (
            <button className="btn reader-back" onClick={p.onBack} title={t.goBack}>
              <ArrowLeft size={15} /> {t.backToRecord}
            </button>
          )}
          <div className="meta">
            <CollectionChip name={doc.collection} />
            {doc.person && doc.personId && (
              <button className="person-chip" onClick={() => p.onPerson(doc.personId!)} title={t.openPerson}>
                <UserRound size={12} /> {doc.person}
              </button>
            )}
            {doc.date && <span>{formatDate(doc.date, lang)}</span>}
            <span className="path" title={doc.source ? `${t.importedFrom}: ${doc.source}` : undefined}>
              {doc.dir.split("/").slice(1).join(" › ")}
            </span>
          </div>
          <h1>{doc.title}</h1>
          {doc.tags.some((tg) => tg !== ALWAYS_ORIGINAL) && (
            <div className="tags">
              {doc.tags.filter((tg) => tg !== ALWAYS_ORIGINAL).slice(0, 10).map((tg) => (
                <span key={tg} className="tag">
                  #{tg}
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="reader-tools">
          {pdfUrl && (
            <button
              className={`icon-btn ${view === "original" ? "on" : ""}`}
              title={view === "original" ? t.eyeText : t.eyePdf}
              onClick={() => setView(view === "original" ? "text" : "original")}
            >
              {view === "original" ? <BookOpenText size={18} /> : <Eye size={18} />}
            </button>
          )}
          <div className="menu-wrap">
            <button
              className={`icon-btn ${where ? "on" : ""}`}
              title={t.whereBook}
              onClick={(e) => {
                e.stopPropagation();
                setMenu(false);
                setWhere((w) => !w);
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
              </div>
            )}
          </div>
          {view === "text" && (
            <div className="tool-group">
              <button className="icon-btn" title={t.fontSmaller} onClick={() => onFontSize(Math.max(13, fontSize - 1))}>
                <span className="aa small">A</span>
              </button>
              <button className="icon-btn" title={t.fontLarger} onClick={() => onFontSize(Math.min(28, fontSize + 1))}>
                <span className="aa">A</span>
              </button>
            </div>
          )}
          <button className="icon-btn" title={t.addBookmark} onClick={() => p.onBookmark(doc.id, currentOrd)}>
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
                setWhere(false);
                setMenu((m) => !m);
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
        {multi && view === "text" && (
          <div className="toc-row">
            <button className="icon-btn" disabled={currentOrd <= 0} title={t.previous} onClick={() => jump(doc.id, currentOrd - 1)}>
              <ChevronLeft size={18} />
            </button>
            <select value={currentOrd} onChange={(e) => jump(doc.id, Number(e.target.value))} title={t.contents}>
              {contents}
            </select>
            <button className="icon-btn" disabled={currentOrd >= count - 1} title={t.next} onClick={() => jump(doc.id, currentOrd + 1)}>
              <ChevronRight size={18} />
            </button>
            <span className="pill mono">
              {currentOrd + 1} / {count}
            </span>
          </div>
        )}
      </header>

      {view === "original" ? (
        <iframe className="pdf-frame" src={(pdfUrl ?? fileUrl("original", doc.id)) + pdfPage} title={doc.original ?? doc.title} />
      ) : (
        <div className={kindle ? "kindle-device" : "kindle-off"}>
        <div className="reader-scroll" data-ctx="reader" ref={scrollRef} onScroll={onScroll}>
          {scroll && <div className="parchment-roll top" aria-hidden />}
          <div className={`reader-body ${style === "editor" ? "src-view" : style}${scroll ? " parchment" : ""}`} style={{ fontSize }} ref={bodyRef} onClick={onBodyClick}>
            {doc.size < 50 && <p className="muted no-text">{doc.original ? t.noTextHint : ""}</p>}
            {lo > 0 && <div className="more-hint">• • •</div>}
            {sections.map((s) => (
              <SectionView key={s.id} s={s} terms={terms} multi={multi} source={style === "editor"} names={p.names} self={doc.personId} />
            ))}
            {hi < count - 1 && <div className="more-hint">• • •</div>}
          </div>
          {scroll && <div className="parchment-roll bottom" aria-hidden />}
        </div>
        {kindle && (
          <div className="kindle-brand" title={doc.title}>
            {doc.title}
          </div>
        )}
        </div>
      )}

      {view === "text" && markIdx.total > 0 && (
        <div className="hit-pill">
          <button title={t.prevHit} onClick={() => focusMark(markIdx.cur - 2)}>
            <ChevronUp size={17} />
          </button>
          <span className="mono">
            {markIdx.cur} / {markIdx.total}
          </span>
          <button title={t.nextHit} onClick={() => focusMark(markIdx.cur)}>
            <ChevronDown size={17} />
          </button>
        </div>
      )}
    </div>
  );
}
