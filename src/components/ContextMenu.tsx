import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";

export type MenuItem =
  | {
      label: string;
      icon?: LucideIcon;
      onClick: () => void;
      danger?: boolean;
      disabled?: boolean;
      hint?: string;
    }
  /** «Más…»: the ones that are used now and then, under it when it is clicked (27-12-2026: a record's menu had 19) */
  | { label: string; icon?: LucideIcon; more: MenuItem[] }
  | "sep";

export interface MenuState {
  x: number;
  y: number;
  title?: string;
  items: MenuItem[];
}

export function ContextMenu({ menu, onClose }: { menu: MenuState; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: menu.x, y: menu.y });
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [menu]);

  // Keep the menu inside the window.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPos({
      x: Math.max(6, Math.min(menu.x, window.innerWidth - r.width - 6)),
      y: Math.max(6, menu.y + r.height > window.innerHeight - 6 ? menu.y - r.height : menu.y),
    });
  }, [menu]);
  // …and when it grows it stays where it is, if there is room
  useLayoutEffect(() => {
    const h = ref.current?.getBoundingClientRect().height ?? 0;
    if (open) setPos((p) => ({ ...p, y: Math.max(6, Math.min(p.y, window.innerHeight - h - 6)) }));
  }, [open]);
  const items = menu.items.flatMap((it) => (it !== "sep" && "more" in it && open ? it.more : [it]));

  useEffect(() => {
    const close = (e: Event) => {
      if (ref.current && e.target instanceof Node && ref.current.contains(e.target)) return;
      onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("mousedown", close, true);
    window.addEventListener("wheel", close, true);
    window.addEventListener("blur", onClose);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", close, true);
      window.removeEventListener("wheel", close, true);
      window.removeEventListener("blur", onClose);
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div className="ctx-menu" ref={ref} style={{ left: pos.x, top: pos.y }} onContextMenu={(e) => e.preventDefault()}>
      {menu.title && <div className="ctx-title">{menu.title}</div>}
      {items.map((it, i) =>
        it === "sep" ? (
          <hr key={i} />
        ) : "more" in it ? (
          <button key="more" aria-expanded={false} onMouseDown={(e) => e.preventDefault()} onClick={() => setOpen(true)}>
            {it.icon ? <it.icon size={15} /> : <span className="ctx-noicon" />}
            <span className="ctx-label">{it.label}</span>
          </button>
        ) : (
          <button
            key={i}
            className={it.danger ? "danger" : ""}
            disabled={it.disabled}
            onMouseDown={(e) => e.preventDefault() /* keep text selection / input focus */}
            onClick={() => {
              onClose();
              it.onClick();
            }}
          >
            {it.icon ? <it.icon size={15} /> : <span className="ctx-noicon" />}
            <span className="ctx-label">{it.label}</span>
            {it.hint && <kbd className="kbd">{it.hint}</kbd>}
          </button>
        ),
      )}
    </div>
  );
}
