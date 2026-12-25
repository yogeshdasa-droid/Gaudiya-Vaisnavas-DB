// How texts are read (24-12-2026): the letter, the paper, the margins… («Aa» in the reader), the same for every text of
// the app, and the place where each text was left.
import { useSyncExternalStore } from "react";
import { stored } from "./persisted";
import { loadPrefs, prefNow, prefsReady, setPref } from "./prefs";

export type Letter = "mono" | "serif" | "sans";
export type Paper = "auto" | "white" | "sepia" | "black";
export interface Reading {
  /** Whisper, 24-12-2026: «que los textos sean siempre esa fuente» (the typewriter one, Cascadia Code) */
  letter: Letter;
  paper: Paper;
  /** 0 narrow, 1, 2 wide */
  margin: number;
  line: number;
  justify: boolean;
  /** by pages, like the device; false: the text slides */
  pages: boolean;
}
export const USUAL: Reading = { letter: "mono", paper: "auto", margin: 1, line: 1, justify: true, pages: true };

export const LETTERS: Record<Letter, string> = {
  mono: '"Cascadia Code", "Cascadia Mono", Consolas, monospace',
  serif: '"Literata Variable", Cambria, Georgia, serif',
  sans: "var(--font-ui)",
};
/** the typewriter letter is wide: drawn a little smaller, as many words fit as with the others */
const SCALE: Record<Letter, number> = { mono: 0.9, serif: 1, sans: 0.96 };
const LINE = [1.45, 1.7, 2];
export const MARGIN = [22, 46, 84];

const pick = <T,>(v: unknown, of: readonly T[], or: T): T => (of.includes(v as T) ? (v as T) : or);
/** what was kept, whatever is in it → settings that can be used */
export function tidyReading(x: unknown): Reading {
  const r = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
  return {
    letter: pick(r.letter, ["mono", "serif", "sans"] as const, USUAL.letter),
    paper: pick(r.paper, ["auto", "white", "sepia", "black"] as const, USUAL.paper),
    margin: pick(r.margin, [0, 1, 2], USUAL.margin),
    line: pick(r.line, [0, 1, 2], USUAL.line),
    justify: r.justify !== false,
    pages: r.pages !== false,
  };
}

let now = tidyReading(stored<unknown>("reading", null));
const subs = new Set<() => void>();
function draw() {
  const s = document.documentElement.style;
  s.setProperty("--font-text", LETTERS[now.letter]);
  s.setProperty("--read-scale", String(SCALE[now.letter]));
  s.setProperty("--read-line", String(LINE[now.line]));
  s.setProperty("--read-align", now.justify ? "justify" : "left");
  document.documentElement.dataset.letter = now.letter;
  document.documentElement.dataset.paper = now.paper;
}
if (typeof document !== "undefined") draw();

export function setReading(change: Partial<Reading>) {
  now = tidyReading({ ...now, ...change });
  try {
    localStorage.setItem("bio.reading", JSON.stringify(now));
  } catch {
    /* storage unavailable */
  }
  draw();
  subs.forEach((f) => f());
}
export const useReading = (): Reading =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => void subs.delete(f)),
    () => now,
  );
/** the size of a text's letters */
export const letterSize = (px: number) => `calc(${px}px * var(--read-scale, 1))`;

// ---------------------------------------------------------------- where each text was left

/** the part, the letter in it, how much of the text is read (0–1), and when */
export interface Place {
  o: number;
  c: number;
  p: number;
  t: number;
  /** the page of its PDF, if it was being read so */
  pg?: number;
}
export type Places = Record<string, Place>;
export const NO_PLACES: Places = {};
/** where they are kept (prefs.ts) */
export const READING_PREF = "reading";
const NAME = READING_PREF;
const KEEP = 300;

/** A place more in the list: at the very beginning, or at the end, there is nothing to remember. */
export function withPlace(all: Places, docId: number, place: Place, keep = KEEP): Places {
  const next = { ...all };
  delete next[docId];
  if ((place.o > 0 || place.c > 0 || (place.pg ?? 1) > 1) && place.p < 0.985) next[docId] = place;
  const ids = Object.keys(next);
  if (ids.length > keep)
    ids
      .sort((a, b) => next[a].t - next[b].t)
      .slice(0, ids.length - keep)
      .forEach((id) => delete next[id]);
  return next;
}

/** Where a text was left, if it was. */
export async function placeLeft(docId: number): Promise<Place | null> {
  await loadPrefs();
  return prefNow<Places>(NAME, {})[docId] ?? null;
}
let waiting: { docId: number; place: Place } | null = null;
let timer = 0;
/** Writes down what is waiting (also when the window is being closed). */
export function flushPlace() {
  window.clearTimeout(timer);
  if (!waiting) return;
  const { docId, place } = waiting;
  waiting = null;
  void loadPrefs().then(() => {
    if (!prefsReady()) return;
    const all = prefNow<Places>(NAME, {});
    const next = withPlace(all, docId, place);
    if (JSON.stringify(next) !== JSON.stringify(all)) setPref(NAME, next);
  });
}
export function keepPlace(docId: number, place: Place) {
  if (waiting && waiting.docId !== docId) flushPlace();
  waiting = { docId, place };
  window.clearTimeout(timer);
  timer = window.setTimeout(flushPlace, 900);
}
if (typeof window !== "undefined") window.addEventListener("pagehide", flushPlace);
