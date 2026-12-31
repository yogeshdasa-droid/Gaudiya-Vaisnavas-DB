import { Component, ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { hueOf } from "../api";

/** A view that fails shows this note instead of leaving the whole window blank (12-11-2026: the Paramparā Tree
 *  drawn from top to bottom took the window down and nothing could be clicked). `at` says what is being shown: when
 *  it changes, the view is tried again. */
export class ViewGuard extends Component<{ at: string; message: string; back: string; onBack: () => void; children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(e: unknown) {
    return { error: String(e) };
  }
  componentDidUpdate(before: { at: string }) {
    if (before.at !== this.props.at && this.state.error !== null) this.setState({ error: null });
  }
  render() {
    if (this.state.error === null) return this.props.children;
    return (
      <section className="view-failed">
        <p>{this.props.message}</p>
        <p className="muted small">{this.state.error}</p>
        <button className="btn" onClick={this.props.onBack}>
          {this.props.back}
        </button>
      </section>
    );
  }
}

/** Asks yes / no and waits for the answer. The dialog plugin turns
 *  window.confirm into a promise: used directly, it always reads as "yes". */
export const ask = (message: string): Promise<boolean> => Promise.resolve(window.confirm(message) as boolean | Promise<boolean>);

/** Asks for a word (a new name…) in the window itself; null: cancelled. Drawn by AskText, once in App. */
export const askText = (message: string, value = ""): Promise<string | null> =>
  new Promise((resolve) => (openAskText ? openAskText({ message, value, resolve }) : resolve(null)));
type TextQuestion = { message: string; value: string; resolve: (s: string | null) => void };
let openAskText: ((q: TextQuestion) => void) | null = null;

export function AskText({ accept, cancel }: { accept: string; cancel: string }) {
  const [q, setQ] = useState<TextQuestion | null>(null);
  const [text, setText] = useState("");
  useEffect(() => {
    openAskText = (x) => {
      setText(x.value);
      setQ(x);
    };
    return () => void (openAskText = null);
  }, []);
  const done = (s: string | null) => {
    q?.resolve(s);
    setQ(null);
  };
  useEffect(() => {
    if (!q) return;
    // before the dialog there may be behind it, which would close too
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      done(null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });  
  if (!q) return null;
  return (
    <div className="modal-backdrop ask-text" onMouseDown={() => done(null)}>
      <form
        className="modal"
        onMouseDown={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) done(text.trim());
        }}
      >
        <div className="modal-body">
          <label>
            <span>{q.message}</span>
            <input autoFocus value={text} spellCheck={false} onFocus={(e) => e.target.select()} onChange={(e) => setText(e.target.value)} />
          </label>
        </div>
        <footer className="modal-foot">
          <span className="grow" />
          <button type="button" className="btn ghost" onClick={() => done(null)}>
            {cancel}
          </button>
          <button className="btn" disabled={!text.trim()}>
            {accept}
          </button>
        </footer>
      </form>
    </div>
  );
}

export function Modal({
  title,
  icon,
  onClose,
  children,
  footer,
  wide,
  className,
}: {
  title: string;
  icon?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  className?: string;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  // (at the end of the page, and not where it was opened: over a sepia page in the dark theme it took the letters of the one and
  // the buttons of the other, and nothing could be read. Whisper, 31-12-2026)
  return createPortal(
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className={`modal ${wide ? "wide" : ""} ${className ?? ""}`} onMouseDown={(e) => e.stopPropagation()}>
        <header className="modal-head">
          {icon && <span className="modal-icon">{icon}</span>}
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        <div className="modal-body">{children}</div>
        {footer && <footer className="modal-foot">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}

/** Colored pill for a collection name (same hue everywhere). */
/** how some collections are called on screen, in the language in use (set by App): «Lectures Gurudeva» →
 *  «Charlas escritas» (21-11-2026); «Lectures Gurudeva/2002» → «Charlas escritas · 2002» */
let LABELS: Record<string, string> = {};
export const setCollectionLabels = (m: Record<string, string>) => void (LABELS = m);
export function collectionLabel(name: string): string {
  const [top, ...rest] = name.split("/");
  const l = LABELS[top];
  return l ? [l, ...rest].join(" · ") : name;
}

export function CollectionChip({ name, onClick }: { name: string; onClick?: () => void }) {
  return (
    <span className={`chip ${onClick ? "clickable" : ""}`} style={{ "--h": hueOf(name) } as React.CSSProperties} onClick={onClick} title={name}>
      <i className="dot" />
      {collectionLabel(name)}
    </span>
  );
}

/** Counts up to `value` with an ease-out animation. */
export function AnimatedNumber({ value, format }: { value: number; format?: (n: number) => string }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / 700);
      const v = a + (value - a) * (1 - Math.pow(1 - p, 3));
      setShown(v);
      if (p < 1) raf = requestAnimationFrame(step);
      else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{format ? format(shown) : Math.round(shown).toLocaleString()}</>;
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="kbd">{children}</kbd>;
}

/** Drag handle between two panes; reports the new width of the left pane. */
export function Splitter({ onDrag, onDoubleClick }: { onDrag: (dx: number) => void; onDoubleClick?: () => void }) {
  const last = useRef(0);
  const onDown = (e: React.PointerEvent) => {
    last.current = e.clientX;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    document.body.classList.add("resizing");
  };
  const onMove = (e: React.PointerEvent) => {
    if (!(e.target as HTMLElement).hasPointerCapture(e.pointerId)) return;
    onDrag(e.clientX - last.current);
    last.current = e.clientX;
  };
  const onUp = () => document.body.classList.remove("resizing");
  return (
    <div
      className="splitter"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onDoubleClick={onDoubleClick}
    />
  );
}
