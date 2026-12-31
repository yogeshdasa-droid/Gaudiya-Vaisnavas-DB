// The text of the reader (24-12-2026): by pages, like the device — the browser's columns, one screen after another — or
// sliding. It keeps its place by the first letter in sight, so that it does not move when the letters, the margins or the
// window change; the parts of the text are read as they are needed.
import { forwardRef, Fragment, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import { api, SectionText } from "../../api";
import { foldWord, type Term } from "../../fold";
import { saidNear, titleNear } from "../../chapters";
import { beginsPage, goesOn, pageOf, sideOf } from "../../pages";
import type { NameIndex } from "../../personLinks";
import { densest } from "../../phrase";
import { findQuote } from "../../quotes";
import { letterSize, MARGIN, useReading } from "../../reading";
import { firstAt, letterRect, offsetIn, rangeOf } from "../../textpos";
import { Line, SectionView } from "./SectionView";

/** where to go */
export interface Spot {
  ordinal: number;
  /** the letter in the part… */
  c?: number;
  /** …or how far into it (0–1), or the words that are there */
  frac?: number;
  /** (with `frac`, the words that are read there: it goes right to them) */
  said?: string;
  /** the title of the chapter one goes to: it is marked on the page */
  title?: string;
  line?: { quote: string; nth: number };
  /** to the words looked for in that part: to the phrase, or to where most of them are together */
  hit?: boolean;
  /** its parts, already read (null: they are read again only if they are not there) */
  secs?: SectionText[];
}

/** where one is */
export interface Here {
  ord: number;
  c: number;
  /** how far into the part (0–1) */
  frac: number;
  /** what one went to (a chapter, or where it was left, may be in the middle of the page), or the same place */
  aim: { ord: number; c: number; frac: number };
  /** the screens, when all the text is there: number (from 0) and how many */
  screen: { page: number; of: number } | null;
  start: boolean;
  end: boolean;
}

export interface TextHandle {
  turn: (dir: 1 | -1) => void;
  /** the next word found, or the one before */
  hit: (step: 1 | -1) => void;
  /** the first words in sight, to keep them with a star */
  words: () => { ordinal: number; quote: string; nth: number } | null;
}

interface Props {
  docId: number;
  count: number;
  /** (another one each time it has to go somewhere) */
  spot: Spot;
  terms: Term[];
  /** what is underlined, by part (the same lists while nothing changes) */
  lines: Map<number, Line[]>;
  names: NameIndex | null;
  self: number | null;
  paged: boolean;
  /** two pages, if they fit */
  wide: boolean;
  /** …from this width on */
  twoFrom?: number;
  source: boolean;
  /** the classes of the look */
  look: string;
  fontSize: number;
  /** its parts go on one after the other (they are only so many pages of the paper book) */
  flowing: boolean;
  empty?: React.ReactNode;
  onHere: (h: Here) => void;
  onHits: (h: { cur: number; total: number }) => void;
  onLink: (e: React.MouseEvent) => void;
  onError: (e: unknown) => void;
}

const LOAD_STEP = 3;
/** a page of a book: more than this, and there are two side by side */
const TWO_FROM = 1040;
const TURN_MS = 190;
/** the title of the chapter one went to, marked on the page (CSS Custom Highlight) */
const TITLE = "chapter-title";

/** the parts around one, to start reading there */
export const around = (docId: number, ordinal: number) => api.getSections(docId, Math.max(0, ordinal - 1), ordinal + 2);

const partsIn = (b: HTMLElement | null) => Array.from(b?.querySelectorAll<HTMLElement>("section[data-ord]") ?? []);
const partIn = (b: HTMLElement | null, ord: number) => b?.querySelector<HTMLElement>(`section[data-ord="${ord}"]`) ?? null;
const hitsIn = (b: HTMLElement | null) => Array.from(b?.querySelectorAll<HTMLElement>("mark.hl.start") ?? []);
/** of what is marked in a part, where to go: to where most of the words are together (a phrase is one mark) */
function bestHit(el: HTMLElement): HTMLElement | null {
  const all = hitsIn(el);
  if (all.length < 2) return all[0] ?? null;
  const at = new Map<Node, number>();
  let n = 0;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const up = walker.currentNode.parentNode!;
    if (!at.has(up)) at.set(up, n);
    n += (walker.currentNode as Text).data.length;
  }
  return all[densest(all.map((m) => ({ at: at.get(m) ?? 0, word: foldWord(m.textContent ?? "") })))];
}
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const ReaderText = forwardRef<TextHandle, Props>(function ReaderText(p, handle) {
  const { docId, count, spot, paged, wide, twoFrom = TWO_FROM, flowing, onError } = p;
  const reading = useReading();
  const box = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  // `fresh`: the parts that begin a page because what is before them came later (or one went straight to them)
  const [text, setText] = useState<{ secs: SectionText[]; fresh: number[] }>({ secs: [], fresh: [] });
  const [size, setSize] = useState({ w: 0, h: 0 });

  const anchor = useRef({ ord: 0, c: 0 });
  const pending = useRef<Spot | null>(null);
  const page = useRef(0);
  const pages = useRef(1);
  const turnAfter = useRef<0 | 1 | -1>(0);
  const loading = useRef(false);
  // goes up each time it goes to another place: what was asked for before and comes late is not wanted
  const visit = useRef(0);
  const keepTop = useRef<number | null>(null);
  const drawnAs = useRef("");
  const titled = useRef<{ ord: number; a: number; b: number } | null>(null);
  const told = useRef("");
  const latest = useRef(p);
  latest.current = p;

  const secs = text.secs;
  const lo = secs[0]?.ordinal ?? 0;
  const hi = secs[secs.length - 1]?.ordinal ?? -1;
  const two = paged && wide && size.w >= twoFrom;
  const margin = Math.min(MARGIN[reading.margin], size.w < 520 ? 22 : 999);

  // ---------------------------------------------------------------- what is on the screen

  /** the first letter in sight */
  const look = useCallback((): { ord: number; c: number } | null => {
    const b = body.current;
    const bx = box.current;
    if (!b || !bx) return null;
    const left = b.getBoundingClientRect().left;
    const top = bx.getBoundingClientRect().top;
    const step = bx.clientWidth;
    for (const s of partsIn(b)) {
      const c = paged ? firstAt(s, (r) => pageOf(r.left - left, step), page.current) : firstAt(s, (r) => r.bottom - top, 6);
      if (c !== null) return { ord: Number(s.dataset.ord), c };
    }
    return null;
  }, [paged]);

  const show = useCallback((n: number, animate = false) => {
    const b = body.current;
    const bx = box.current;
    if (!b || !bx) return;
    page.current = Math.max(0, Math.min(n, pages.current - 1));
    const at = page.current ? `translate3d(${-page.current * bx.clientWidth}px, 0, 0)` : "translate3d(0px, 0px, 0px)";
    if (b.style.transform === at) return;
    b.style.transition = animate && !still() ? `transform ${TURN_MS}ms cubic-bezier(0.25, 0.7, 0.3, 1)` : "none";
    b.style.transform = at;
  }, []);

  /** (sliding) where the last place left it: until one moves, the place is that one, and not the line that peeps out above */
  const placed = useRef(-1);
  /** goes where a letter is */
  const place = useCallback(
    (to: { ord: number; c: number }) => {
      const b = body.current;
      const bx = box.current;
      const s = partIn(b, to.ord);
      if (!b || !bx || !s) return;
      const r = letterRect(s, to.c) ?? s.getClientRects()[0];
      if (!r) return;
      if (paged) show(pageOf(r.left - b.getBoundingClientRect().left, bx.clientWidth));
      else {
        if (to.ord === 0 && to.c === 0) bx.scrollTop = 0;
        else bx.scrollTop += r.top - bx.getBoundingClientRect().top - (to.c ? 34 : 18);
        placed.current = bx.scrollTop;
      }
    },
    [paged, show],
  );

  const tellHits = useCallback(() => {
    const all = hitsIn(body.current);
    latest.current.onHits({ cur: all.findIndex((m) => m.classList.contains("current")) + 1, total: all.length });
  }, []);

  /** tells the reader where one is, if it has changed */
  const tell = useCallback(() => {
    const bx = box.current;
    const at = look() ?? anchor.current;
    const all = partsIn(body.current);
    if (!bx || !all.length) return;
    const first = Number(all[0].dataset.ord) === 0;
    const last = Number(all[all.length - 1].dataset.ord) >= count - 1;
    const into = (x: { ord: number; c: number }) => Math.min(1, x.c / (partIn(body.current, x.ord)?.textContent?.length || 1));
    const here: Here = {
      ...at,
      frac: into(at),
      aim: { ...anchor.current, frac: into(anchor.current) },
      screen: paged && first && last ? { page: page.current, of: pages.current } : null,
      start: first && (paged ? page.current === 0 : bx.scrollTop < 8),
      end: last && (paged ? page.current >= pages.current - 1 : bx.scrollTop + bx.clientHeight >= bx.scrollHeight - 8),
    };
    const key = JSON.stringify(here);
    if (key === told.current) return;
    told.current = key;
    latest.current.onHere(here);
  }, [count, look, paged]);

  // ---------------------------------------------------------------- the parts, as they are needed

  const more = useCallback(
    async (dir: 1 | -1) => {
      if (loading.current || (dir > 0 ? hi >= count - 1 || hi < 0 : lo <= 0)) return;
      loading.current = true;
      const mine = visit.current;
      try {
        const got = dir > 0 ? await api.getSections(docId, hi + 1, hi + LOAD_STEP) : await api.getSections(docId, Math.max(0, lo - LOAD_STEP), lo - 1);
        if (mine !== visit.current || !got.length) return;
        if (dir < 0 && !paged) keepTop.current = box.current?.scrollHeight ?? null;
        setText((x) => (dir > 0 ? { ...x, secs: [...x.secs, ...got] } : { secs: [...got, ...x.secs], fresh: x.fresh.includes(lo) ? x.fresh : [...x.fresh, lo] }));
      } catch (e) {
        onError(e);
      } finally {
        loading.current = false;
      }
    },
    [docId, count, lo, hi, paged, onError],
  );
  /** a few pages ready on each side */
  const feed = useCallback(() => {
    const bx = box.current;
    if (!bx) return;
    if (paged ? page.current >= pages.current - 3 : bx.scrollTop + bx.clientHeight > bx.scrollHeight - 900) void more(1);
    if (paged ? page.current <= 1 : bx.scrollTop < 400) void more(-1);
  }, [more, paged]);
  const feedNow = useRef(feed);
  feedNow.current = feed;

  // to another place of the text
  useEffect(() => {
    const mine = ++visit.current;
    const go = (list: SectionText[] | null) => {
      if (mine !== visit.current) return;
      pending.current = spot;
      turnAfter.current = 0;
      keepTop.current = null;
      // (a part one goes straight to begins a page)
      const fresh = spot.c || spot.frac || spot.line || spot.hit ? [] : [spot.ordinal];
      setText((x) => (list ? { secs: list, fresh } : { ...x }));
    };
    if (spot.secs) go(spot.secs);
    else if (partIn(body.current, spot.ordinal) && (!flowing || !!(spot.c || spot.frac || spot.line))) go(null);
    else around(docId, spot.ordinal).then(go, onError);
  }, [spot]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------------------------------------------------------------- the size of the page

  useLayoutEffect(() => {
    const el = box.current!;
    const measure = () => setSize((s) => (s.w === el.clientWidth && s.h === el.clientHeight ? s : { w: el.clientWidth, h: el.clientHeight }));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [paged]);
  // (a letter that arrives late changes everything of place)
  const [fonts, setFonts] = useState(0);
  useEffect(() => {
    const on = () => setFonts((n) => n + 1);
    document.fonts.addEventListener("loadingdone", on);
    return () => document.fonts.removeEventListener("loadingdone", on);
  }, []);

  const setMark = useCallback((all: HTMLElement[], i: number) => {
    body.current?.querySelectorAll("mark.hl.current").forEach((m) => m.classList.remove("current"));
    body.current?.querySelectorAll(`mark.hl[data-m="${all[i].dataset.m}"]`).forEach((m) => m.classList.add("current"));
    const s = all[i].closest<HTMLElement>("section[data-ord]")!;
    anchor.current = { ord: Number(s.dataset.ord), c: offsetIn(s, all[i], 0) };
  }, []);

  // after anything that moves the text: back to its place
  useLayoutEffect(() => {
    const b = body.current;
    const bx = box.current;
    if (!b || !bx || !secs.length || !size.w || !size.h) return;
    if (!paged) b.style.transform = "";
    else {
      bx.scrollTop = 0;
      // two pages: what begins a page begins on the left one (the one before it stays blank)
      const left = b.getBoundingClientRect().left;
      b.querySelectorAll<HTMLElement>(".filler").forEach((f) => {
        f.classList.remove("on");
        const r = (f.nextElementSibling as HTMLElement | null)?.getClientRects()[0];
        if (r && (r.left - left) % size.w > size.w / 2) f.classList.add("on");
      });
      pages.current = Math.max(1, Math.ceil((b.scrollWidth - 2) / size.w));
    }
    const s = pending.current;
    pending.current = null;
    const as = JSON.stringify([size, paged, p.fontSize, reading, p.look, fonts]);
    if (s) {
      const el = partIn(b, s.ordinal) ?? partsIn(b)[0];
      const mark = s.hit ? bestHit(el) : null;
      titled.current = null;
      if (mark) {
        const all = hitsIn(b);
        setMark(all, all.indexOf(mark));
        if (!paged) mark.scrollIntoView({ block: "center" });
        else place(anchor.current);
      } else {
        const inside = el.textContent ?? "";
        const about = Math.floor(Math.min(0.9999, s.frac ?? 0) * inside.length);
        const said = s.said ? saidNear(inside, s.said, about) : -1;
        let c = s.line ? (findQuote(inside, s.line.quote, s.line.nth)?.[0] ?? 0) : said >= 0 ? said : s.frac ? about : (s.c ?? 0);
        const ord = Number(el.dataset.ord);
        const title = s.title ? titleNear(inside, s.title, c) : null;
        // (its place in the list is only more or less: the title is where it is)
        if (title && said < 0 && s.frac) c = title[0];
        // (written otherwise there: its first words, that are known)
        titled.current = title ? { ord, a: title[0], b: title[1] } : said >= 0 && s.title ? { ord, a: said, b: said + s.said!.length } : null;
        anchor.current = { ord, c };
        place(anchor.current);
      }
      // (it says where it is even if it was there already)
      told.current = "";
      bx.classList.remove("enter");
      void bx.offsetWidth;
      bx.classList.add("enter");
    } else if (paged || as !== drawnAs.current) place(anchor.current);
    else if (keepTop.current !== null) {
      const there = Math.abs(bx.scrollTop - placed.current) < 2;
      bx.scrollTop += bx.scrollHeight - keepTop.current;
      if (there) placed.current = bx.scrollTop;
    }
    keepTop.current = null;
    drawnAs.current = as;
    tellHits();
    tell();
    if (turnAfter.current) {
      const d = turnAfter.current;
      turnAfter.current = 0;
      turnNow.current(d);
    } else feedNow.current();
  }, [text, size, paged, reading, fonts, p.fontSize, p.look, p.terms, p.source]); // eslint-disable-line react-hooks/exhaustive-deps

  // the title of the chapter one went to, marked until one goes to another place (when a part is written again, it is marked again)
  useLayoutEffect(() => {
    const m = titled.current;
    const s = m && partIn(body.current, m.ord);
    const r = s && rangeOf(s, m.a, m.b);
    if (r) CSS.highlights?.set(TITLE, new Highlight(r));
    else CSS.highlights?.delete(TITLE);
  }, [text, p.lines, p.terms, p.names, p.source, p.look]);
  useEffect(() => () => void CSS.highlights?.delete(TITLE), []);

  // ---------------------------------------------------------------- turning the page

  const turn = useCallback(
    (dir: 1 | -1) => {
      const bx = box.current;
      if (!bx || !secs.length) return;
      if (!paged) {
        bx.scrollBy({ top: dir * Math.max(80, bx.clientHeight - 70), behavior: still() ? "auto" : "smooth" });
        return;
      }
      const to = page.current + dir;
      if (to < 0 || to >= pages.current) {
        if (dir > 0 ? hi >= count - 1 : lo <= 0) return;
        // (what comes next is being read: it is turned when it is there)
        turnAfter.current = dir;
        void more(dir);
        return;
      }
      show(to, true);
      anchor.current = look() ?? anchor.current;
      tell();
      window.setTimeout(() => feedNow.current(), TURN_MS + 40);
    },
    [paged, secs.length, hi, lo, count, more, show, look, tell],
  );
  const turnNow = useRef(turn);
  turnNow.current = turn;

  useImperativeHandle(
    handle,
    () => ({
      turn: (d) => turnNow.current(d),
      hit: (step) => {
        const all = hitsIn(body.current);
        if (!all.length) return;
        const cur = all.findIndex((m) => m.classList.contains("current"));
        const i = cur < 0 ? (step > 0 ? 0 : all.length - 1) : (cur + step + all.length) % all.length;
        setMark(all, i);
        if (paged) place(anchor.current);
        else all[i].scrollIntoView({ block: "center", behavior: still() ? "auto" : "smooth" });
        tellHits();
        tell();
      },
      words: () => {
        const at = look();
        const s = at && partIn(body.current, at.ord);
        if (!at || !s) return null;
        const all = s.textContent ?? "";
        const quote = /^\s*(?:\S+\s+){0,11}\S+/.exec(all.slice(at.c, at.c + 160))?.[0].trim() ?? "";
        if (!quote) return null;
        const from = all.indexOf(quote, at.c);
        let nth = 0;
        for (let i = all.indexOf(quote); i >= 0 && i < from; i = all.indexOf(quote, i + 1)) nth++;
        return { ordinal: at.ord, quote, nth };
      },
    }),
    [paged, look, place, setMark, tell, tellHits],
  );

  // the wheel turns the page: one for each notch, or for a good sweep of a touchpad
  useEffect(() => {
    const el = box.current!;
    if (!paged) return;
    let sum = 0;
    let last = 0;
    let turned = 0;
    const on = (e: WheelEvent) => {
      if (e.ctrlKey) return;
      e.preventDefault();
      const now = performance.now();
      if (now - last > 220) sum = 0;
      last = now;
      sum += (Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode ? 34 : 1);
      if (Math.abs(sum) < 48 || now - turned < 170) return;
      turned = now;
      turnNow.current(sum > 0 ? 1 : -1);
      sum = 0;
    };
    el.addEventListener("wheel", on, { passive: false });
    return () => el.removeEventListener("wheel", on);
  }, [paged]);

  // sliding: where one is, a little after it stops
  const slid = useRef(0);
  const onScroll = () => {
    if (paged) return;
    window.clearTimeout(slid.current);
    slid.current = window.setTimeout(() => {
      if (Math.abs((box.current?.scrollTop ?? 0) - placed.current) >= 2) (placed.current = -1), (anchor.current = look() ?? anchor.current);
      tell();
      feedNow.current();
    }, 90);
  };
  useEffect(() => () => window.clearTimeout(slid.current), []);

  // a click at the sides turns the page (not on a link, nor when something has just been selected)
  const downAt = useRef({ x: 0, y: 0 });
  const onClick = (e: React.MouseEvent) => {
    const el = e.target as HTMLElement;
    if (el.closest("a")) return p.onLink(e);
    if (!paged || el.closest("mark[data-line], button") || Math.hypot(e.clientX - downAt.current.x, e.clientY - downAt.current.y) > 6) return;
    if (!(window.getSelection()?.isCollapsed ?? true)) return;
    const r = box.current!.getBoundingClientRect();
    const side = sideOf(e.clientX - r.left, r.width);
    if (side) turn(side === "on" ? 1 : -1);
  };

  const style = useMemo<React.CSSProperties>(
    () =>
      paged
        ? {
            fontSize: letterSize(p.fontSize),
            width: size.w || undefined,
            height: size.h || undefined,
            padding: `${Math.round(18 + margin * 0.3)}px ${margin}px ${Math.round(8 + margin * 0.12)}px`,
            columnCount: two ? 2 : 1,
            columnGap: 2 * margin,
            ["--page-h" as string]: `${Math.max(120, size.h - 60)}px`,
          }
        : { fontSize: letterSize(p.fontSize), ["--read-margin" as string]: `${margin}px` },
    [paged, p.fontSize, size, margin, two],
  );

  return (
    <div
      className={paged ? "page-box" : "reader-scroll"}
      data-ctx="reader"
      ref={box}
      onScroll={onScroll}
      onMouseDown={(e) => (downAt.current = { x: e.clientX, y: e.clientY })}
      onClick={onClick}
    >
      <div className={`reader-body ${p.look}${paged ? " by-pages" : ""}`} style={style} ref={body}>
        {p.empty}
        {!paged && lo > 0 && <div className="more-hint">• • •</div>}
        {secs.map((s, i) => {
          // (a true beginning, not just the next piece of the part before)
          const own = i > 0 ? beginsPage(s, secs[i - 1]) : !goesOn(s.heading, null) && !/\(\d{1,3}\)$/.test(s.heading ?? "");
          return (
            <Fragment key={s.id}>
              {two && i > 0 && text.fresh.includes(s.ordinal) && <i className="filler" />}
              <SectionView
                s={s}
                terms={p.terms}
                multi={count > 1 && !flowing}
                source={p.source}
                names={p.names}
                self={p.self}
                cap={s.ordinal === 0 || (!flowing && own)}
                fresh={paged && i > 0 && ((!flowing && own) || text.fresh.includes(s.ordinal))}
                lines={p.lines.get(s.ordinal)}
              />
            </Fragment>
          );
        })}
        {!paged && hi < count - 1 && <div className="more-hint">• • •</div>}
      </div>
    </div>
  );
});
