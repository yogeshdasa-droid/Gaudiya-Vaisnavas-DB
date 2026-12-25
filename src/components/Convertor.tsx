import { useEffect, useRef, useState } from "react";
import { open, save } from "@tauri-apps/plugin-dialog";
import { listen } from "@tauri-apps/api/event";
import { AlertCircle, BookOpen, CheckCircle2, Download, Upload, X } from "lucide-react";
import { api, PdfConvertResult } from "../api";
import { add, convert, drop, Job, minutesLeft, useJobs, write } from "../convertJobs";
import { T } from "../i18n";

/** true while the convertor is on screen: the window's own drop (import dialog) must leave a dropped PDF to it */
export const convertorState = { active: false };

interface Pane {
  t: T;
  onToast: (msg: string) => void;
  onOpenDoc: (id: number) => void;
  /** the library has a book more */
  onChanged: () => void;
}

/** Ajustes › Convertor PDF: with the workshop of books on this PC, any PDF (BookConvertor); without it, the simple one. */
export function ConvertorPane(p: Pane) {
  const [ready, setReady] = useState<boolean | null>(null);
  useEffect(() => {
    api.convertReady().then(setReady, () => setReady(false));
  }, []);
  if (ready === null) return null;
  return ready ? <BookConvertor {...p} /> : <SimpleConvertor t={p.t} onToast={p.onToast} />;
}

/** what is dropped on the window while this is on screen */
function useDrop(onPaths: (paths: string[]) => void): boolean {
  const [over, setOver] = useState(false);
  const last = useRef(onPaths);
  useEffect(() => {
    last.current = onPaths;
  });
  useEffect(() => {
    convertorState.active = true;
    const all = [
      listen<{ paths: string[] }>("tauri://drag-drop", (e) => (setOver(false), last.current(e.payload.paths))),
      listen("tauri://drag-over", () => setOver(true)),
      listen("tauri://drag-leave", () => setOver(false)),
    ];
    return () => {
      convertorState.active = false;
      all.forEach((x) => void x.then((f) => f()));
    };
  }, []);
  return over;
}

/** Any PDF, or several: read by the workshop, looked at here, and into the library with its EPUB. */
function BookConvertor({ t, onToast, onOpenDoc, onChanged }: Pane) {
  const c = t.conv;
  const jobs = useJobs();
  const [authors, setAuthors] = useState<string[]>([]);
  useEffect(() => {
    api
      .listDocs()
      .then((l) => setAuthors([...new Set(l.flatMap((d) => (d.dir.startsWith("Libros/") ? [d.dir.slice(7)] : [])))].sort((a, b) => a.localeCompare(b))))
      .catch(() => {});
  }, []);
  const start = (paths: string[]) =>
    convert(paths, (j) => {
      // (with the settings closed, it says that it is over)
      if (!convertorState.active || j.state === "failed") onToast(j.state === "failed" ? c.failed(j.name, j.error ?? "") : c.ready(j.name));
    });
  const over = useDrop(start);
  const pick = async () => {
    const p = await open({ multiple: true, filters: [{ name: "PDF", extensions: ["pdf"] }] });
    if (p) start(Array.isArray(p) ? p : [p]);
  };
  const put = async (j: Job) => {
    const r = await add(j);
    if (r.state !== "added") return;
    onChanged();
    onToast(r.error ? c.noEpub(r.error) : t.convertorAdded(r.title.trim(), r.id!));
  };
  return (
    <div className="conv-pane">
      <button className={`conv-drop${over ? " drag-over" : ""}`} onClick={pick}>
        <Upload size={28} />
        <span className="conv-drop-name">{c.drop}</span>
        <small className="muted">{c.dropHint}</small>
      </button>
      <datalist id="conv-authors">
        {authors.map((a) => (
          <option key={a} value={a} />
        ))}
      </datalist>
      {jobs.map((j) => (
        <JobCard key={j.path} t={t} j={j} onAdd={() => void put(j)} onAgain={() => start([j.path])} onOpenDoc={onOpenDoc} onToast={onToast} />
      ))}
    </div>
  );
}

function JobCard({ t, j, onAdd, onAgain, onOpenDoc, onToast }: { t: T; j: Job; onAdd: () => void; onAgain: () => void; onOpenDoc: (id: number) => void; onToast: (msg: string) => void }) {
  const c = t.conv, b = j.book, q = b ? Math.round(b.quality * 100) : 0;
  // the time that is left, although no page has been finished meanwhile
  const [now, setNow] = useState(() => Date.now());
  const reading = j.state === "reading";
  useEffect(() => {
    if (!reading) return;
    const timer = setInterval(() => setNow(Date.now()), 2000);
    return () => clearInterval(timer);
  }, [reading]);
  const left = reading ? minutesLeft(j, now) : null;
  return (
    <section className="conv-job">
      <header>
        <b title={j.path}>{j.name}</b>
        {j.state !== "adding" && (
          <button className="icon-btn" title={reading ? c.stop : c.out} onClick={() => drop(j)}>
            <X size={16} />
          </button>
        )}
      </header>
      {j.state === "waiting" && <p className="muted small">{c.waiting}</p>}
      {reading && (
        <>
          <progress max={j.of || undefined} value={j.of ? j.done : undefined} />
          <p className="muted small">
            {j.of && j.done >= 1 ? c.reading(Math.floor(j.done), j.of) : c.looking}
            {left !== null && ` · ${c.left(left)}`}
          </p>
          {j.photo && <p className="muted small">{c.photo}</p>}
        </>
      )}
      {j.state === "failed" && (
        <div className="btn-row">
          <span className="conv-badge">
            <AlertCircle size={14} className="conv-warn" /> {j.error}
          </span>
          <button className="btn ghost small" onClick={onAgain}>
            {c.again}
          </button>
        </div>
      )}
      {b && (
        <div className="conv-badge">
          {q >= 90 ? <CheckCircle2 size={14} className="conv-ok" /> : <AlertCircle size={14} className="conv-warn" />}
          <span>{c.kind[b.kind]}</span>
          <span className="muted">
            {[t.convertorPages(b.pages), c.known(q), b.verses > 0 && c.verses(b.verses)].filter(Boolean).join(" · ")}
          </span>
        </div>
      )}
      {b && q < 90 && <p className="small">{c.poor}</p>}
      {b && (j.state === "read" || j.state === "adding") && (
        <>
          <div className="conv-preview book">{b.preview}</div>
          <div className="conv-form">
            <label className="conv-label">{c.title}</label>
            <input className="inp" value={j.title} onChange={(e) => write(j.path, { title: e.target.value })} />
            <label className="conv-label">{c.author}</label>
            <input className="inp" list="conv-authors" value={j.author} placeholder={c.authorHint} onChange={(e) => write(j.path, { author: e.target.value })} />
          </div>
          {j.error && <p className="small conv-warn">{j.error}</p>}
          <div className="btn-row">
            <button className="btn" disabled={j.state === "adding" || !j.title.trim()} onClick={onAdd}>
              {j.state === "adding" ? <span className="spinner" /> : <BookOpen size={15} />} {j.state === "adding" ? c.adding : c.add}
            </button>
          </div>
        </>
      )}
      {j.state === "added" && (
        <div className="btn-row">
          <span className="conv-badge">
            <CheckCircle2 size={14} className="conv-ok" /> {c.added}
          </span>
          <button className="btn" onClick={() => onOpenDoc(j.id!)}>
            <BookOpen size={15} /> {c.open}
          </button>
          {j.epub && (
            <button className="btn ghost" onClick={() => void api.openEpub(j.id!).catch((e) => onToast(String(e)))}>
              {c.epub}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

/** The one of before, for a PC without the workshop: the text as it is in the PDF, and Balaram→IAST. */
function SimpleConvertor({ t, onToast }: { t: T; onToast: (msg: string) => void }) {
  const [path, setPath] = useState<string | null>(null);
  const [result, setResult] = useState<PdfConvertResult | null>(null);
  const [applyBalaram, setApplyBalaram] = useState(true);
  const balaramRef = useRef(true);
  // not detected as Balaram but the user says it is: convert anyway
  const [force, setForce] = useState(false);
  const forceRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState("");
  const [collection, setCollection] = useState("Libros");
  const [splitMode, setSplitMode] = useState<"one" | "page">("one");
  const [dragging, setDragging] = useState(false);

  /** `fresh`: a new file (new title); not fresh: the same file again with the conversion switched */
  const loadPdf = async (p: string, fresh: boolean) => {
    setBusy(true);
    try {
      const r = await api.convertPdf(p, balaramRef.current, forceRef.current);
      setPath(p);
      setResult(r);
      if (fresh) setTitle(p.replace(/\\/g, "/").split("/").pop()?.replace(/\.pdf$/i, "") ?? "");
    } catch (e) {
      onToast(String(e));
    } finally {
      setBusy(false);
    }
  };

  // Tauri file-drop events (the window's own handler in App.tsx stands aside while this is open)
  useEffect(() => {
    convertorState.active = true;
    const up = listen<{ paths: string[] }>("tauri://drag-drop", (e) => {
      setDragging(false);
      const pdf = e.payload.paths.find((p) => p.toLowerCase().endsWith(".pdf"));
      if (pdf) loadPdf(pdf, true);
    });
    const over = listen("tauri://drag-over", () => setDragging(true));
    const leave = listen("tauri://drag-leave", () => setDragging(false));
    return () => {
      convertorState.active = false;
      up.then((f) => f());
      over.then((f) => f());
      leave.then((f) => f());
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const pickFile = async () => {
    const p = await open({ multiple: false, filters: [{ name: "PDF", extensions: ["pdf"] }] });
    if (typeof p === "string") loadPdf(p, true);
  };

  const toggleForce = (val: boolean) => {
    setForce(val);
    forceRef.current = val;
    if (path) loadPdf(path, false);
  };

  const toggleBalaram = (val: boolean) => {
    setApplyBalaram(val);
    balaramRef.current = val;
    if (path) loadPdf(path, false);
  };

  const addToLibrary = async () => {
    if (!result || !title.trim()) {
      onToast(t.convertorNeedTitle);
      return;
    }
    const { text } = result;
    let sections;
    if (splitMode === "page") {
      sections = text
        .split("\x0c")
        .map((p, i) => ({ heading: `${t.convertorPage} ${i + 1}`, text: p.trim() }))
        .filter((s) => s.text);
    } else {
      const clean = text.replace(/\x0c/g, "\n\n").trim();
      sections = [{ heading: null as null, text: clean }];
    }
    try {
      setBusy(true);
      const id = await api.putBook({
        collection,
        dir: collection,
        title: title.trim(),
        date: null,
        source: `pdf:${path}`,
        sections,
        cover: null,
      });
      onToast(t.convertorAdded(title.trim(), id));
    } catch (e) {
      onToast(String(e));
    } finally {
      setBusy(false);
    }
  };

  const exportTxt = async () => {
    if (!result) return;
    const p = await save({
      defaultPath: title + ".txt",
      filters: [{ name: "Text", extensions: ["txt"] }],
    });
    if (!p) return;
    try {
      const clean = result.text.replace(/\x0c/g, "\n---\n");
      await api.writeTextFile(p, clean);
      onToast(t.convertorExported(p));
    } catch (e) {
      onToast(String(e));
    }
  };

  const preview = result?.text
    .slice(0, 1800)
    .replace(/\x0c/g, "\n── pág. ──\n");

  return (
    <div className="conv-pane">
      {/* Drop zone */}
      <div
        className={`conv-drop${dragging ? " drag-over" : ""}${busy ? " busy" : ""}`}
        onClick={pickFile}
      >
        {busy ? <span className="spinner lg" /> : <Upload size={28} />}
        <span className="conv-drop-name">
          {path ? path.replace(/\\/g, "/").split("/").pop() : t.convertorDrop}
        </span>
        {!path && <small className="muted">{t.convertorDropHint}</small>}
      </div>

      {result && (
        <>
          {/* Encoding badge */}
          <div className="conv-badge">
            {result.is_balaram ? (
              <CheckCircle2 size={14} className="conv-ok" />
            ) : (
              <AlertCircle size={14} className="conv-warn" />
            )}
            <span>
              {result.is_balaram ? t.convertorBalaram : t.convertorNotBalaram}
            </span>
            <span className="muted">{t.convertorPages(result.pages)}</span>
            {!result.is_balaram && (
              <label className="check">
                <input type="checkbox" checked={force} onChange={(e) => toggleForce(e.target.checked)} />
                {t.convertorForce}
              </label>
            )}
            {result.is_balaram && (
              <label className="check">
                <input
                  type="checkbox"
                  checked={applyBalaram}
                  onChange={(e) => toggleBalaram(e.target.checked)}
                />
                {t.convertorApply}
              </label>
            )}
          </div>

          {/* Text preview */}
          <div className="conv-preview">
            {preview}
            {(result.text.length ?? 0) > 1800 && (
              <span className="muted"> …{t.convertorPages(result.pages)} {t.convertorPreviewMore}</span>
            )}
          </div>

          {/* Options */}
          <div className="conv-form">
            <label className="conv-label">{t.convertorTitle}</label>
            <input
              className="inp"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t.convertorTitleHint}
            />

            <label className="conv-label">{t.convertorCollection}</label>
            <input
              className="inp"
              value={collection}
              onChange={(e) => setCollection(e.target.value)}
              list="conv-colls"
            />
            <datalist id="conv-colls">
              <option value="Libros" />
              <option value="Mis textos" />
              <option value="Versos" />
            </datalist>

            <label className="conv-label">{t.convertorSplit}</label>
            <div className="seg small">
              <button
                className={splitMode === "one" ? "on" : ""}
                onClick={() => setSplitMode("one")}
              >
                {t.convertorSplitOne}
              </button>
              <button
                className={splitMode === "page" ? "on" : ""}
                onClick={() => setSplitMode("page")}
              >
                {t.convertorSplitPage}
              </button>
            </div>
          </div>

          <div className="btn-row">
            <button
              className="btn"
              disabled={busy || !title.trim()}
              onClick={addToLibrary}
            >
              <BookOpen size={15} /> {t.convertorAddBtn}
            </button>
            <button className="btn ghost" onClick={exportTxt} disabled={busy}>
              <Download size={15} /> {t.convertorExportBtn}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
