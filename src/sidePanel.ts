// The list on the left and the results give way to the page that needs the room, and come back afterwards (Whisper:
// 15-11-2026 for the records, 23-11-2026 for the books; since 24-12-2026 for every page that is wide).
import { useCallback, useEffect, useRef } from "react";

/** the pages where the list on the left is not needed: they use the whole window */
const WIDE = new Set(["person", "library", "web", "doc", "lineage", "tree", "vamsa", "panorama", "timeline", "calendar", "katha", "lectures", "anthology", "audios", "videos", "songs", "verses", "themes", "dictionary", "parikrama", "gallery", "harmonist", "find"]);
export const isWide = (page: string) => WIDE.has(page);

export interface PanelState {
  /** the list on the left and the results: open */
  side: boolean;
  results: boolean;
  /** folded by the page and not by hand: they come back */
  sideFolded: boolean;
  resultsFolded: boolean;
}

/** What is open on going from one page to another. `pinned`: the list never folds by itself; `keep`: it has just been
 *  opened by hand together with this page. */
export function onPage(s: PanelState, was: string, page: string, pinned: boolean, keep: boolean): PanelState {
  const next = { ...s };
  if (isWide(page)) {
    if (s.side && !pinned && !keep) Object.assign(next, { side: false, sideFolded: true });
  } else if (s.sideFolded) Object.assign(next, { side: true, sideFolded: false });
  // the results give way only to a text
  if (page === "doc" && was !== "doc" && s.results) Object.assign(next, { results: false, resultsFolded: true });
  else if (page !== "doc" && was === "doc" && s.resultsFolded) Object.assign(next, { results: true, resultsFolded: false });
  return next;
}

/** A screen opened from the bar with words typed: «Versos» shows the verses that have them (Whisper, 25-12-2026: he typed a
 *  line, pressed «Verses» and saw nothing); the others are seen whole. */
export const showsResults = (page: string, typed: boolean) => typed && page === "verses";

interface Panels {
  page: string;
  side: boolean;
  setSide: (open: boolean) => void;
  pinned: boolean;
  results: boolean;
  setResults: (open: boolean) => void;
}

export function useSidePanel(p: Panels) {
  const now = useRef(p);
  now.current = p;
  const folded = useRef({ side: false, results: false });
  // the page for which the list has just been opened by hand: it stays
  const keep = useRef<string | null>(null);
  const before = useRef(p.page);

  /** the list gives way (a record opened from another one) */
  const fold = useCallback(() => {
    if (now.current.side && !now.current.pinned) {
      folded.current.side = true;
      now.current.setSide(false);
    }
  }, []);
  /** the list is opened or closed by hand: nothing to bring back. `page`: the page being opened with it */
  const byHand = useCallback((page?: string) => {
    folded.current.side = false;
    keep.current = page ?? null;
  }, []);

  /** a screen opened from the bar is seen whole: the results of a search close, and do not come back by themselves */
  const whole = useCallback(() => {
    folded.current.results = false;
    now.current.setResults(false);
  }, []);

  useEffect(() => {
    const { page, side, results, pinned, setSide, setResults } = now.current;
    const s = { side, results, sideFolded: folded.current.side, resultsFolded: folded.current.results };
    const next = onPage(s, before.current, page, pinned, keep.current === page);
    before.current = page;
    keep.current = null;
    folded.current = { side: next.sideFolded, results: next.resultsFolded };
    if (next.side !== side) setSide(next.side);
    if (next.results !== results) setResults(next.results);
  }, [p.page]);

  return { fold, byHand, whole };
}
