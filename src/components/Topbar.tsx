import { ArrowLeft, ArrowRight, List as ListIcon, Moon, PanelLeftClose, PanelLeftOpen, Search, Settings as Gear, SlidersHorizontal, Sun, X } from "lucide-react";
import type { Lang, T } from "../i18n";
import { APP_NAME, LogoMark } from "./Logo";
import { Kbd } from "./ui";

/** The row on top: back and forward, the search box, and the language, theme and settings. How to search (text, titles,
 *  meaning…) is with the results, where it is needed (Results.tsx). */
export function Topbar(p: {
  t: T;
  lang: Lang;
  onLang: () => void;
  /** the marks of Sanskrit (ā, ṣ) shown or not */
  marks: boolean;
  onMarks: () => void;
  isDark: boolean;
  onTheme: () => void;
  onSettings: () => void;
  onHome: () => void;
  sideOpen: boolean;
  onSide: () => void;
  resultsOpen: boolean;
  onResults: () => void;
  onBack?: () => void;
  onForward?: () => void;
  query: string;
  onQuery: (q: string) => void;
  onKey: (e: React.KeyboardEvent) => void;
  inputRef: React.RefObject<HTMLInputElement>;
  /** to «Advanced search», with what is typed */
  onAdvanced: () => void;
  /** «Advanced search» is open: its own search box is the one in sight */
  advanced: boolean;
}) {
  const { t } = p;
  return (
    <header className="topbar">
      <div className="brand">
        <button className="icon-btn" onClick={p.onSide} title={p.sideOpen ? t.collapse : t.expand}>
          {p.sideOpen ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
        </button>
        <button className="logo mark" onClick={p.onHome} title={t.home}>
          <LogoMark />
        </button>
        <span className="brand-name">{APP_NAME}</span>
        <button className={`icon-btn ${p.resultsOpen ? "on" : ""}`} onClick={p.onResults} title={t.toggleResults}>
          <ListIcon size={18} />
        </button>
        <span className="nav-btns">
          <button className="icon-btn" disabled={!p.onBack} onClick={p.onBack} title={t.goBack}>
            <ArrowLeft size={18} />
          </button>
          <button className="icon-btn" disabled={!p.onForward} onClick={p.onForward} title={t.goForward}>
            <ArrowRight size={18} />
          </button>
        </span>
      </div>
      <div className={`searchbox${p.advanced ? " away" : ""}`}>
        <Search size={18} />
        <input
          ref={p.inputRef}
          autoFocus
          value={p.query}
          spellCheck={false}
          placeholder={t.searchPlaceholder}
          title={t.searchBoxHint}
          onChange={(e) => p.onQuery(e.target.value)}
          onKeyDown={p.onKey}
        />
        {p.query ? (
          <button className="icon-btn" onClick={() => p.onQuery("")} title={t.close}>
            <X size={16} />
          </button>
        ) : (
          <span className="search-hint">
            {t.searchHint} <Kbd>Ctrl K</Kbd>
          </span>
        )}
        <button className="icon-btn" onClick={p.onAdvanced} title={t.find.open}>
          <SlidersHorizontal size={16} />
        </button>
      </div>
      <div className="top-actions">
        <button className="lang-btn" onClick={p.onLang} title={t.language}>
          {p.lang.toUpperCase()}
        </button>
        <button className="lang-btn marks-btn" onClick={p.onMarks} title={p.marks ? t.marksOff : t.marksOn} aria-pressed={p.marks}>
          {p.marks ? "ā" : "a"}
        </button>
        <button className="icon-btn" onClick={p.onTheme} title={t.theme}>
          {p.isDark ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <button className="icon-btn" onClick={p.onSettings} title={t.settings}>
          <Gear size={18} />
        </button>
      </div>
    </header>
  );
}
