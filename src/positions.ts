// Where each recording was left («Seguir escuchando», 24-12-2026): kept in the database like the other preferences
// (prefs.ts), so it goes in the backup copies. Until 0.22.1 it was only in the window's own memory («bio.audioPos»): what
// was there is brought once.
import { audioKey } from "./audioData";
import { loadPrefs, prefNow, prefsReady, setPref, usePref } from "./prefs";

/** the second, how long the recording lasts (0: not known), and when it was (0: before 24-12-2026) */
export interface Left {
  s: number;
  d: number;
  t: number;
}
export type Lefts = Record<string, Left>;
const NAME = "audioLeft";
const NONE: Lefts = {};
const KEEP = 400;

/** A place more: at the very beginning, or at the end, there is nothing to remember. */
export function withLeft(all: Lefts, key: string, left: Left, keep = KEEP): Lefts {
  const next = { ...all };
  delete next[key];
  if (left.s >= 15 && !(left.d && left.s > left.d - 20)) next[key] = { s: Math.round(left.s), d: Math.round(left.d || 0), t: left.t };
  const keys = Object.keys(next);
  if (keys.length > keep)
    keys
      .sort((a, b) => next[a].t - next[b].t)
      .slice(0, keys.length - keep)
      .forEach((k) => delete next[k]);
  return next;
}

/** what the window remembered until 0.22.1 (path → seconds) */
export function fromWindow(raw: string | null): Lefts {
  try {
    const out: Lefts = {};
    for (const [rel, s] of Object.entries(JSON.parse(raw || "{}") as Record<string, unknown>)) if (typeof s === "number" && s > 0) out[audioKey(rel)] = { s: Math.round(s), d: 0, t: 0 };
    return out;
  } catch {
    return {};
  }
}

let brought: Promise<void> | null = null;
/** ready to be read: the ones of before are brought the first time */
export function loadLefts(): Promise<void> {
  return (brought ??= loadPrefs().then(() => {
    if (!prefsReady()) {
      brought = null;
      return;
    }
    if (prefNow<Lefts | null>(NAME, null)) return;
    let raw: string | null = null;
    try {
      raw = localStorage.getItem("bio.audioPos");
    } catch {
      /* storage unavailable */
    }
    const old = fromWindow(raw);
    if (Object.keys(old).length) setPref(NAME, old);
  }));
}

/** the second a recording was left at (0: nowhere) */
export const leftAt = (rel: string): number => prefNow<Lefts>(NAME, NONE)[audioKey(rel)]?.s ?? 0;

/** Nothing is written until what there is has been read: it would be left with only the new one. */
export function keepLeft(rel: string, s: number, d: number) {
  if (!prefsReady()) return void loadLefts();
  const all = prefNow<Lefts>(NAME, NONE);
  const key = audioKey(rel);
  const next = withLeft(all, key, { s, d, t: Date.now() });
  if (key in next || key in all) setPref(NAME, next);
}
/** «not this one»: out of «Seguir escuchando» */
export function forgetLeft(keys: string[]) {
  if (!prefsReady()) return;
  const all = prefNow<Lefts>(NAME, NONE);
  if (!keys.some((k) => k in all)) return;
  setPref(NAME, Object.fromEntries(Object.entries(all).filter(([k]) => !keys.includes(k))));
}
export function useLefts(): Lefts {
  return usePref<Lefts>(NAME, NONE)[0];
}
