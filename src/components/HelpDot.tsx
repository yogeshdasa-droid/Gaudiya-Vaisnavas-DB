// «?»: what a drawing means and how to move around it, out of the way until it is asked for.
import { useEffect, useRef, useState } from "react";
import { CircleHelp } from "lucide-react";

export function HelpDot({ title, lines }: { title: string; lines: string[] }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", close);
    };
  }, [open]);
  return (
    <div className="lin-help" ref={box}>
      <button className={`icon-btn ${open ? "on" : ""}`} title={title} aria-expanded={open} onClick={() => setOpen(!open)}>
        <CircleHelp size={18} />
      </button>
      {open && (
        <div className="lin-help-box">
          {lines.map((l) => (
            <p key={l}>{l}</p>
          ))}
        </div>
      )}
    </div>
  );
}
