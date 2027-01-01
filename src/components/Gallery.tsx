// «Galería» (31-12-2026; Whisper had said yes to it on the 30th): all the pictures of the records and of the holy places together. In
// rows that fill the page, each one whole, by the name of whose it is; a click shows it big (← → go on to the next ones), and its
// name opens its record or its place. The same picture in two records is shown once. Only the rows in sight are drawn.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Images, MapPin, Search, UserRound, X } from "lucide-react";
import { api, fileUrl, PersonListItem, Picture, Place } from "../api";
import { albumOf, Kind, KINDS, Owner, rowsOf, Shot, shotsOf } from "../gallery";
import type { Lang, T } from "../i18n";
import { PageHead } from "./PageHead";

/** how tall the rows are, the room between the pictures and that of the words below them */
const HIGH = 230, GAP = 12, UNDER = 56;
/** the rows are looked at again each time this much is gone down, and drawn this far before they are seen */
const STEP = 400, AHEAD = 700;

// back from a record, the page is as it was
let was = { kind: "all" as Kind, typed: "", top: 0, last: "" };
let kept: Picture[] | null = null;

const srcOf = (p: Picture) => `${fileUrl(p.role, p.id)}?v=${p.key}`;

interface Props {
  t: T;
  lang: Lang;
  persons: PersonListItem[];
  places: Place[];
  /** the library changed */
  reload: number;
  onPerson: (id: number) => void;
  onPlace: (id: number) => void;
}

export function Gallery({ t, lang, persons, places, reload, onPerson, onPlace }: Props) {
  const G = t.pictures;
  const [pictures, setPictures] = useState(kept);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    api.listPictures().then((l) => alive && setPictures((kept = l)), () => alive && setFailed(true));
    return () => void (alive = false);
  }, [reload]);

  const [at, setAt] = useState(was);
  const go = (next: Partial<typeof was>) => setAt((a) => (was = { ...a, top: was.top, ...next }));
  const album = useMemo(() => (pictures ? albumOf(pictures, persons, places) : null), [pictures, persons, places]);
  const counts = useMemo(() => (album ? KINDS.map((k) => shotsOf(album, k).length) : []), [album]);
  const shots = useMemo(() => (album ? shotsOf(album, at.kind, at.typed) : []), [album, at.kind, at.typed]);
  const whose = useMemo(() => new Set(shots.flatMap((s) => s.owners.map((o) => `${o.kind}${o.id}`))).size, [shots]);

  // ---- the rows, and those in sight
  const box = useRef<HTMLDivElement>(null), wall = useRef<HTMLDivElement>(null), tools = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null);
  const [size, setSize] = useState({ width: 0, high: 0 });
  useLayoutEffect(() => {
    const read = () => setSize({ width: wall.current!.clientWidth, high: box.current!.clientHeight });
    const ro = new ResizeObserver(read);
    ro.observe(box.current!);
    read();
    return () => ro.disconnect();
  }, []);
  const { rows, height } = useMemo(() => rowsOf(shots.map((s) => s.pic), size.width, HIGH, GAP, UNDER), [shots, size.width]);
  const [step, setStep] = useState(() => Math.floor(was.top / STEP));
  const inSight = rows.filter((r) => r.top + r.height + UNDER > step * STEP - AHEAD && r.top < (step + 1) * STEP + size.high + AHEAD);
  const ready = rows.length > 0;
  useLayoutEffect(() => {
    if (ready) box.current!.scrollTo({ top: was.top });
  }, [ready]);
  useEffect(() => input.current?.focus({ preventScroll: true }), []);
  /** where the wall begins in the page (offsetTop counts from the window: the page is not its parent for that) */
  const begins = useCallback(() => wall.current!.getBoundingClientRect().top - box.current!.getBoundingClientRect().top + box.current!.scrollTop, []);
  /** to a row, below the box that stays on top */
  const toRow = useCallback((top: number) => box.current!.scrollTo({ top: begins() + top - tools.current!.offsetHeight - 4 }), [begins]);
  const change = (next: Partial<typeof was>) => {
    go({ last: "", ...next });
    // (from the beginning; if the heading was out of sight, it stays so)
    box.current!.scrollTo({ top: Math.min(box.current!.scrollTop, begins() - tools.current!.offsetHeight - 4) });
  };
  const letters = useMemo(() => {
    const first = new Map<string, number>();
    shots.forEach((s, i) => !first.has(s.letter) && first.set(s.letter, i));
    return first.size > 1 ? [...first] : [];
  }, [shots]);
  const rowAt = useCallback((i: number) => rows.find((r) => i < r.from + r.boxes.length), [rows]);

  // ---- one of them, big
  const [open, setOpen] = useState<number | null>(null);
  const big = open === null ? undefined : shots[open];
  const show = useCallback(
    (i: number) => {
      input.current?.blur();
      setOpen(i);
      setAt((a) => (was = { ...a, top: was.top, last: shots[i].pic.key }));
      // (the page goes with it: on closing it, it is there)
      const r = rowAt(i), el = box.current!;
      const top = r ? begins() + r.top : 0;
      if (r && (top < el.scrollTop + tools.current!.offsetHeight || top + r.height > el.scrollTop + el.clientHeight)) toRow(r.top);
    },
    [shots, rowAt, toRow, begins],
  );
  useEffect(() => {
    if (open === null) return;
    const key = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey) return;
      const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (d) (e.preventDefault(), shots[open + d] && show(open + d));
      else if (e.key === "Escape") setOpen(null);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open, shots, show]);

  const to = (o: Owner) => (o.kind === "place" ? onPlace : onPerson)(o.id);
  const tile = (s: Shot, i: number, { left, width }: { left: number; width: number }, tall: number) => (
    <figure key={s.pic.key} className={s.pic.key === at.last ? "last" : ""} style={{ left, width }}>
      <button className="gal-pic" style={{ height: tall }} title={s.caption || s.owners[0].name} onClick={() => show(i)}>
        <img src={srcOf(s.pic)} alt="" decoding="async" />
      </button>
      <button className="gal-who" title={s.owners.map((o) => o.name).join(" · ")} onClick={() => to(s.owners[0])}>
        <span>{s.owners[0].name}</span>
        {s.owners.length > 1 && <small>+{s.owners.length - 1}</small>}
      </button>
      {s.caption && <p title={s.caption}>{s.caption}</p>}
    </figure>
  );

  return (
    <div
      className="verses-page gallery-page"
      ref={box}
      onScroll={(e) => {
        if (!ready) return;
        was.top = e.currentTarget.scrollTop;
        setStep(Math.floor(Math.max(0, was.top - wall.current!.offsetTop) / STEP));
      }}
    >
      <PageHead t={t} icon={Images} title={G.title} sub={pictures ? G.sub(shots.length.toLocaleString(lang), whose.toLocaleString(lang)) : failed ? G.failed : G.reading} help={G.help} />
      <div className="vs-find" ref={tools}>
        <div className="gal-tools">
          <div className="person-filter">
            <Search size={14} />
            <input ref={input} value={at.typed} placeholder={G.find} spellCheck={false} onChange={(e) => change({ typed: e.target.value })} onKeyDown={(e) => e.key === "Escape" && at.typed && change({ typed: "" })} />
            {at.typed && (
              <button className="icon-btn" title={t.clearSearch} onClick={() => change({ typed: "" })}>
                <X size={13} />
              </button>
            )}
          </div>
          <div className="seg small">
            {KINDS.map((k, i) =>
              counts[i] ? (
                <button key={k} className={at.kind === k ? "on" : ""} title={k === "page" ? G.pagesHint : undefined} onClick={() => change({ kind: k })}>
                  {G.kinds[k]} <span className="n">{counts[i].toLocaleString(lang)}</span>
                </button>
              ) : null,
            )}
          </div>
        </div>
        {letters.length > 0 && (
          <div className="rec-letters">
            {letters.map(([l, i]) => (
              <button key={l} onClick={() => toRow(rowAt(i)?.top ?? 0)}>
                {l}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="gal-wall" ref={wall} style={{ height }}>
        {inSight.map((r) => (
          <div key={r.from} className="gal-row" style={{ top: r.top }}>
            {r.boxes.map((b, i) => tile(shots[r.from + i], r.from + i, b, r.height))}
          </div>
        ))}
      </div>
      {album && !shots.length && <p className="muted">{at.typed.trim() ? G.nothing : G.none}</p>}
      {big && (
        <div className="zoom gal-zoom" onClick={() => setOpen(null)}>
          {([[-1, "prev", "←", ChevronLeft], [1, "next", "→", ChevronRight]] as const).map(
            ([d, side, title, Icon]) =>
              shots[open! + d] && (
                <button key={side} className={`zoom-nav ${side}`} title={title} onClick={(e) => (e.stopPropagation(), show(open! + d))}>
                  <Icon size={34} />
                </button>
              ),
          )}
          <img src={srcOf(big.pic)} alt="" />
          <div className="zoom-cap">
            {big.caption && <p>{big.caption}</p>}
            <div className="gal-owners">
              <span className="zoom-count">
                {(open! + 1).toLocaleString(lang)} / {shots.length.toLocaleString(lang)}
              </span>
              {big.owners.map((o) => (
                <button key={`${o.kind}${o.id}`} title={o.kind === "place" ? G.toPlace : G.toRecord} onClick={(e) => (e.stopPropagation(), to(o))}>
                  {o.kind === "place" ? <MapPin size={14} /> : <UserRound size={14} />} {o.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
