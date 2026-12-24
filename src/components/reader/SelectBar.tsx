// What appears over a piece of text that has just been selected in the reader: underline it in a colour, write a note on it,
// copy it; and over a line already underlined, to change it (24-12-2026).
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Copy, NotebookPen, Trash2 } from "lucide-react";
import type { T } from "../../i18n";
import { nthOf } from "../../quotes";
import { offsetIn } from "../../textpos";
import type { Line } from "./SectionView";

export const COLOURS = ["yellow", "green", "blue", "pink"] as const;
export type Colour = (typeof COLOURS)[number];
/** a piece selected in one part of the text */
export interface Piece {
  ordinal: number;
  quote: string;
  nth: number;
}

/** the pieces of the selection, one for each part it touches, without the blanks around them */
export function piecesOf(root: HTMLElement, range: Range): Piece[] {
  const out: Piece[] = [];
  root.querySelectorAll<HTMLElement>("section[data-ord]").forEach((s) => {
    if (!range.intersectsNode(s)) return;
    const text = s.textContent ?? "";
    let a = s.contains(range.startContainer) ? offsetIn(s, range.startContainer, range.startOffset) : 0;
    let b = s.contains(range.endContainer) ? offsetIn(s, range.endContainer, range.endOffset) : text.length;
    while (a < b && /\s/.test(text[a])) a++;
    while (b > a && /\s/.test(text[b - 1])) b--;
    if (b - a > 1) out.push({ ordinal: Number(s.dataset.ord), quote: text.slice(a, b), nth: nthOf(text, text.slice(a, b), a) });
  });
  return out;
}

type Open = { pieces: Piece[]; id: null; text: string; r: DOMRect } | { id: number; r: DOMRect };

interface Props {
  t: T;
  root: React.RefObject<HTMLElement>;
  lines: Line[];
  /** changes when the page is turned: it goes away */
  at: string;
  onAdd: (pieces: Piece[], colour: Colour) => Promise<number | null>;
  onChange: (id: number, note: string, colour?: Colour) => void;
  onDelete: (id: number) => void;
  onCopy: (text: string) => void;
}

export function SelectBar({ t, root, lines, at, onAdd, onChange, onDelete, onCopy }: Props) {
  const [open, setOpen] = useState<Open | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const line = open?.id != null ? (lines.find((l) => l.id === open.id) ?? null) : null;

  const close = useCallback(() => {
    // (a note half written is kept)
    if (line && note !== null && note.trim() !== line.note) onChange(line.id, note.trim());
    setOpen(null);
    setNote(null);
  }, [line, note, onChange]);
  const closeNow = useRef(close);
  closeNow.current = close;
  useEffect(() => closeNow.current(), [at]);

  useEffect(() => {
    const inBar = (e: Event) => !!bar.current?.contains(e.target as Node);
    const down = (e: MouseEvent) => !inBar(e) && closeNow.current();
    const up = (e: MouseEvent) => {
      if (e.button !== 0 || inBar(e)) return;
      // (the selection is made when this has finished)
      window.setTimeout(() => {
        const el = root.current;
        const sel = window.getSelection();
        if (!el) return;
        if (sel && !sel.isCollapsed && sel.rangeCount) {
          const range = sel.getRangeAt(0);
          if (!el.contains(range.commonAncestorContainer) && !range.intersectsNode(el)) return;
          const pieces = el.contains(range.startContainer) || el.contains(range.endContainer) ? piecesOf(el, range) : [];
          if (pieces.length) setOpen({ pieces, id: null, text: sel.toString(), r: seen(range, el) });
          return;
        }
        const m = (e.target as HTMLElement).closest?.<HTMLElement>("mark[data-line]");
        if (m && el.contains(m) && !(e.target as HTMLElement).closest("a")) setOpen({ id: Number(m.dataset.line), r: m.getClientRects()[0] ?? m.getBoundingClientRect() });
      }, 0);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !bar.current) return;
      e.preventDefault();
      e.stopPropagation();
      closeNow.current();
    };
    const menu = () => setOpen(null);
    window.addEventListener("mousedown", down);
    window.addEventListener("mouseup", up);
    window.addEventListener("keydown", key, true);
    window.addEventListener("contextmenu", menu);
    return () => {
      window.removeEventListener("mousedown", down);
      window.removeEventListener("mouseup", up);
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("contextmenu", menu);
    };
  }, [root]);

  // over the piece, or under it if there is no room; always inside the window
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el || !open) return;
    const { width: w, height: h } = el.getBoundingClientRect();
    const x = Math.max(8, Math.min(open.r.left + open.r.width / 2 - w / 2, window.innerWidth - w - 8));
    const y = open.r.top - h - 10 > 8 ? open.r.top - h - 10 : Math.min(open.r.bottom + 10, window.innerHeight - h - 8);
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
  }, [open, note, line]);

  if (!open || (open.id !== null && !line)) return null;
  const add = async (colour: Colour, writing: boolean) => {
    if (open.id !== null) return;
    const id = await onAdd(open.pieces, colour);
    window.getSelection()?.removeAllRanges();
    if (writing && id !== null) {
      setOpen({ id, r: open.r });
      setNote("");
    } else setOpen(null);
  };
  // (on the page itself: inside the reader, «fixed» would be measured from it)
  return createPortal(
    <div className="select-bar" ref={bar} role="toolbar">
      <div className="sb-row">
        {COLOURS.map((c) => (
          <button
            key={c}
            className={`sb-colour ${c}${line?.colour === c ? " on" : ""}`}
            title={t.rd.colours[c]}
            aria-label={t.rd.colours[c]}
            onClick={() => (line ? (onChange(line.id, note?.trim() ?? line.note, c), note === null && setOpen(null)) : void add(c, false))}
          />
        ))}
        <span className="sb-sep" />
        <button className={note !== null ? "on" : ""} title={t.rd.note} onClick={() => (line ? setNote((n) => (n === null ? line.note : n)) : void add("yellow", true))}>
          <NotebookPen size={16} />
        </button>
        <button title={t.copy} onClick={() => (onCopy(line ? line.quote : open.id === null ? open.text : ""), setOpen(null))}>
          <Copy size={16} />
        </button>
        {line && (
          <button title={t.rd.unline} onClick={() => (setNote(null), setOpen(null), onDelete(line.id))}>
            <Trash2 size={16} />
          </button>
        )}
      </div>
      {line && note === null && line.note && (
        <p className="sb-note" onClick={() => setNote(line.note)}>
          {line.note}
        </p>
      )}
      {line && note !== null && (
        <form onSubmit={(e) => (e.preventDefault(), close())}>
          <textarea
            autoFocus
            value={note}
            placeholder={t.notePlaceholder}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) (e.preventDefault(), close());
            }}
          />
          <button className="btn small">{t.save}</button>
        </form>
      )}
    </div>,
    document.body,
  );
}

/** the first line of the selection that is in sight (by pages, the rest of it may be on the next one) */
function seen(range: Range, root: HTMLElement): DOMRect {
  const box = (root.querySelector(".page-box, .reader-scroll") ?? root).getBoundingClientRect();
  const all = Array.from(range.getClientRects()).filter((r) => r.width > 0 && r.left < box.right && r.right > box.left && r.bottom > box.top && r.top < box.bottom);
  return all[0] ?? range.getBoundingClientRect();
}
