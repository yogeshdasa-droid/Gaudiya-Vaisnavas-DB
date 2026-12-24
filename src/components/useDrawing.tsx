// Moving around a drawing, the same in «Linaje», the Paramparā Tree and «Vaṁśa»: its size, dragging it, Ctrl + wheel,
// and the width there is for it (the drawings are made to that width).
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Maximize, ZoomIn, ZoomOut } from "lucide-react";
import { T } from "../i18n";

const ZOOM_MIN = 0.15;
const ZOOM_MAX = 2.5;

function storedSize(key: string): number {
  try {
    const v = Number(localStorage.getItem(key));
    return v >= ZOOM_MIN && v <= ZOOM_MAX ? v : 1;
  } catch {
    return 1;
  }
}

export interface Spot {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** `sizeKey`: where the size is remembered; `ready`: the canvas is on screen. The drawing leaves 10 px around. */
export function useDrawing(sizeKey: string, ready: boolean) {
  const canvas = useRef<HTMLDivElement>(null);
  const [zoom, setZoomState] = useState(() => storedSize(sizeKey));
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  /** A new size, keeping the point (cx, cy) of the canvas (default: its middle) where it was. */
  const setZoom = (z: number, cx?: number, cy?: number) => {
    const el = canvas.current;
    const next = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));
    const old = zoomRef.current;
    if (!el || next === old) return;
    const px = cx ?? el.clientWidth / 2;
    const py = cy ?? el.clientHeight / 2;
    const [x, y] = [(el.scrollLeft + px) / old, (el.scrollTop + py) / old];
    zoomRef.current = next;
    setZoomState(next);
    try {
      localStorage.setItem(sizeKey, String(next));
    } catch {
      /* storage unavailable */
    }
    requestAnimationFrame(() => {
      el.scrollLeft = x * next - px;
      el.scrollTop = y * next - py;
    });
  };
  // Ctrl + wheel: bigger or smaller around the mouse (React's wheel cannot stop the page zoom)
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      setZoom(zoomRef.current * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  });
  /** dragging the background moves around, like a map */
  const pan = (e: React.MouseEvent) => {
    const el = canvas.current;
    if (!el || e.button !== 0 || (e.target as Element).closest(".tree-node, .lin-note, .box-plus")) return;
    e.preventDefault();
    const [sx, sy, l, t0] = [e.clientX, e.clientY, el.scrollLeft, el.scrollTop];
    el.classList.add("panning");
    const move = (m: MouseEvent) => {
      el.scrollLeft = l - (m.clientX - sx);
      el.scrollTop = t0 - (m.clientY - sy);
    };
    const stop = () => {
      el.classList.remove("panning");
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", stop);
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", stop);
  };
  // the width there is for the drawing, at its normal size
  const [room, setRoom] = useState(1000);
  useLayoutEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const measure = () => setRoom(Math.max(480, Math.floor((el.clientWidth - 20) / 8) * 8));
    measure();
    const seen = new ResizeObserver(measure);
    seen.observe(el);
    return () => seen.disconnect();
  }, [ready]);
  /** a place of the drawing in the middle of the view (`at`: how far down, 0.5 the middle) */
  const goTo = (r: Spot, at = 0.5) =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const el = canvas.current;
        if (!el) return;
        const z = zoomRef.current;
        el.scrollLeft = (r.x + r.w / 2 + 10) * z - el.clientWidth / 2;
        el.scrollTop = (r.y + r.h / 2 + 10) * z - el.clientHeight * at;
      }),
    );
  /** the whole drawing in the window */
  const fit = (w: number, h: number) => {
    const el = canvas.current;
    if (!el) return;
    setZoom(Math.min(1, (el.clientWidth - 20) / w, (el.clientHeight - 20) / h));
    requestAnimationFrame(() => requestAnimationFrame(() => el.scrollTo(0, 0)));
  };
  return { canvas, zoom, setZoom, pan, room, goTo, fit };
}

/** What is opened or folded with a «+» stays where it was on the screen: the rest moves around it. `where`: the place
 *  of a person in the drawing now; `drawing`: changes with each new drawing. */
export function useSteady(canvas: React.RefObject<HTMLDivElement | null>, zoom: number, where: (id: number) => { x: number; y: number } | undefined, drawing: unknown) {
  const held = useRef<{ id: number; x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const was = held.current;
    held.current = null;
    const now = was && where(was.id);
    const el = canvas.current;
    if (!was || !now || !el) return;
    el.scrollLeft += (now.x - was.x) * zoom;
    el.scrollTop += (now.y - was.y) * zoom;
  }, [drawing]); // eslint-disable-line react-hooks/exhaustive-deps
  return (id: number) => {
    const at = where(id);
    held.current = at ? { id, x: at.x, y: at.y } : null;
  };
}

/** The size of the drawing: − 100 % + and the whole of it. */
export function ZoomBar({ t, zoom, setZoom, onFit }: { t: T; zoom: number; setZoom: (z: number) => void; onFit?: () => void }) {
  return (
    <>
      <button className="icon-btn" title={t.treeZoomOut} onClick={() => setZoom(zoom / 1.25)}>
        <ZoomOut size={18} />
      </button>
      <button className="link-btn" title={t.treeZoomReset} onClick={() => setZoom(1)}>
        {Math.round(zoom * 100)} %
      </button>
      <button className="icon-btn" title={t.treeZoomIn} onClick={() => setZoom(zoom * 1.25)}>
        <ZoomIn size={18} />
      </button>
      <button className="icon-btn" title={t.treeFit} disabled={!onFit} onClick={onFit}>
        <Maximize size={17} />
      </button>
    </>
  );
}
