// The player of «Audios» and «Vídeos» (Whisper, 18-11-2026; the videos too since 24-12-2026): one for the whole window, so
// that a lecture goes on while moving around the app; the page and the bar at the bottom show the same controls. It
// remembers where each recording was left (positions.ts). The songs of «Versos» are played here too (26-12-2026).
import { useEffect, useState } from "react";
import { audioKey, updateAudio } from "./audioData";
import { keepLeft, leftAt, loadLefts } from "./positions";
import type { SetAt } from "./verseSets";

export interface Track {
  /** path inside the Audios (or Vídeos) folder */
  rel: string;
  url: string;
  title: string;
  /** date · place, under the title */
  sub: string;
  /** one of «Vídeos»: it has a picture to show */
  video?: boolean;
  /** A song, and where its words are (`at`; none: it is not in the book). It begins at the beginning, at its own speed. Its list is
   *  who sings it, and when it ends it does not go on to the same song by another singer; or (`by`) what that singer sings, and
   *  then it does. */
  song?: { at?: SetAt; by?: string };
}

/** turning itself off: after those seconds of listening, or at the end of this recording */
export type Sleep = null | "end" | number;

interface State {
  list: Track[];
  index: number;
  playing: boolean;
  time: number;
  duration: number;
  rate: number;
  error: boolean;
  /** 0–1 */
  volume: number;
  muted: boolean;
  sleep: Sleep;
  /** a video with a picture (some are only sound) */
  picture: boolean;
  /** the video is on its page; if not, in the small window over the bar */
  inPage: boolean;
  /** its page shows its controls: the bar is not needed */
  seen: boolean;
}

const RATE_KEY = "bio.audioRate";
const VOLUME_KEY = "bio.audioVolume";
function readNumber(key: string, or: number): number {
  try {
    const v = localStorage.getItem(key);
    const n = v === null ? NaN : +v;
    return isFinite(n) ? n : or;
  } catch {
    return or;
  }
}
function keepNumber(key: string, n: number) {
  try {
    localStorage.setItem(key, String(n));
  } catch {
    /* not remembered */
  }
}
/** where a recording was left (seconds), if anywhere */
export const savedPosition = leftAt;

let st: State = {
  list: [],
  index: 0,
  playing: false,
  time: 0,
  duration: 0,
  rate: readNumber(RATE_KEY, 1) || 1,
  error: false,
  volume: Math.min(1, Math.max(0, readNumber(VOLUME_KEY, 1))),
  muted: false,
  sleep: null,
  picture: true,
  inPage: false,
  seen: false,
};
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const set = (p: Partial<State>) => {
  st = { ...st, ...p };
  emit();
};

// ------------------------------------------------------------------ the two elements

const els: { audio?: HTMLMediaElement; video?: HTMLVideoElement } = {};
/** the one in use */
let el: HTMLMediaElement | null = null;
/** seconds between two writings of where it is */
const EVERY = 15;
let lastSaved = 0;
/** when the last moment of listening was counted (for turning itself off) */
let lastTick = 0;

const cur = () => st.list[st.index] as Track | undefined;
function savePlace() {
  const tr = cur();
  if (!tr || tr.song || !el || !el.duration) return;
  lastSaved = el.currentTime;
  keepLeft(tr.rel, el.currentTime, el.duration);
}

function media(video: boolean): HTMLMediaElement {
  const there = video ? els.video : els.audio;
  if (there) return there;
  const a = video ? document.createElement("video") : new Audio();
  if (a instanceof HTMLVideoElement) {
    a.playsInline = true;
    els.video = a;
  } else els.audio = a;
  a.preload = "metadata";
  const on = (ev: string, f: () => void) => a.addEventListener(ev, () => a === el && f());
  on("play", () => {
    lastTick = performance.now();
    set({ playing: true });
  });
  on("pause", () => {
    savePlace();
    set({ playing: false });
  });
  on("loadedmetadata", () => set({ duration: a.duration || 0, picture: !(a instanceof HTMLVideoElement) || a.videoWidth > 0 }));
  on("error", () => set({ error: true, playing: false }));
  on("timeupdate", () => {
    const now = performance.now();
    let sleep = st.sleep;
    if (typeof sleep === "number" && !a.paused) {
      // (a pause, or the PC asleep, does not count)
      sleep = Math.max(0, sleep - Math.min(now - lastTick, 5000) / 1000);
      if (!sleep) {
        a.pause();
        sleep = null;
      }
    }
    lastTick = now;
    set({ time: a.currentTime, sleep });
    if (Math.abs(a.currentTime - lastSaved) > EVERY) savePlace();
  });
  on("ended", () => {
    const tr = cur();
    if (tr && !tr.song) {
      keepLeft(tr.rel, 0, 0);
      // listened to the end: marked «listened» (Whisper, 18-11-2026)
      void updateAudio(audioKey(tr.rel), (e) => ({ ...e, heard: true }));
    }
    if (st.sleep === "end") set({ playing: false, sleep: null });
    else if ((!tr?.song || tr.song.by !== undefined) && st.index + 1 < st.list.length) load(st.index + 1, true);
    else set({ playing: false });
  });
  return a;
}

function empty(a: HTMLMediaElement) {
  a.pause();
  a.removeAttribute("src");
  a.load();
}

function load(index: number, play: boolean, at?: number) {
  const tr = st.list[index];
  if (!tr) return;
  const a = media(!!tr.video);
  if (el && el !== a) {
    const old = el;
    el = null;
    empty(old);
  }
  el = a;
  set({ index, time: 0, duration: 0, error: false, picture: true });
  a.src = tr.url;
  a.playbackRate = tr.song ? 1 : st.rate;
  a.volume = st.volume;
  a.muted = st.muted;
  const from = at ?? (tr.song ? 0 : savedPosition(tr.rel));
  lastSaved = from;
  if (from) a.addEventListener("loadedmetadata", () => cur() === tr && (a.currentTime = from), { once: true });
  arrange();
  if (play) void a.play().catch(() => set({ playing: false }));
  tell(tr);
}

/** the keys of the keyboard or the headphones, and the window Windows shows with what is playing */
function tell(tr: Track) {
  const m = navigator.mediaSession;
  if (!m) return;
  m.metadata = new MediaMetadata({ title: tr.title, artist: tr.sub });
  m.setActionHandler("previoustrack", () => player.prev());
  m.setActionHandler("nexttrack", () => player.next());
  m.setActionHandler("seekbackward", () => player.skip(-15));
  m.setActionHandler("seekforward", () => player.skip(15));
}

// ------------------------------------------------------------------ where the video is seen

let page: HTMLElement | null = null;
let dock: HTMLElement | null = null;
/** The video goes on its page; when that is left, in the small window. Moved in one go, it does not stop. */
function arrange() {
  const v = els.video;
  const to = page ?? dock;
  if (v && to && v.parentElement !== to) to.append(v);
}
/** the place for the video on its page (null: the page is left) */
export function showOnPage(at: HTMLElement | null) {
  page = at;
  arrange();
  if (st.inPage !== !!at) set({ inPage: !!at });
}
export function showInDock(at: HTMLElement | null) {
  dock = at;
  arrange();
}
/** the page of what is playing shows (or not) its controls */
export function controlsSeen(seen: boolean) {
  if (st.seen !== seen) set({ seen });
}

// ------------------------------------------------------------------ the controls

/** Other players of the window (a record's library) stop this one, and this one them. */
let onStart: (() => void) | null = null;
export function setOnStart(f: (() => void) | null) {
  onStart = f;
}
const start = () => void el?.play().catch(() => {});
/** the last list asked for (another may be asked for while the places are being read) */
let asked: Track[] | null = null;
function begin(list: Track[], index: number, at?: number) {
  savePlace();
  onStart?.();
  asked = list;
  void loadLefts().then(() => {
    if (asked !== list) return;
    st = { ...st, list };
    load(index, true, at);
  });
}

export const player = {
  /** plays `list` from `index` (the same recording again: goes on / pauses) */
  play(list: Track[], index: number) {
    if (cur() && cur()!.rel === list[index]?.rel && el?.src) {
      st = { ...st, list, index };
      if (el.paused) start();
      else el.pause();
      emit();
      return;
    }
    begin(list, index);
  },
  /** plays `list` from `index` at the second `at` (a time in the written lecture: «[14:10]») */
  playAt(list: Track[], index: number, at: number) {
    if (cur() && cur()!.rel === list[index]?.rel && el?.src) {
      st = { ...st, list, index };
      el.currentTime = at;
      if (el.paused) start();
      emit();
      return;
    }
    begin(list, index, at);
  },
  /** a recording of the list is called another way: the bar at the bottom says it at once */
  rename(rel: string, f: (tr: Track) => Track) {
    if (!st.list.some((tr) => tr.rel === rel)) return;
    set({ list: st.list.map((tr) => (tr.rel === rel ? f(tr) : tr)) });
    if (cur()?.rel === rel) tell(cur()!);
  },
  toggle() {
    if (!el?.src) return;
    if (el.paused) {
      onStart?.();
      start();
    } else el.pause();
  },
  seek(t: number) {
    if (!el) return;
    el.currentTime = Math.max(0, Math.min(t, el.duration || t));
    set({ time: el.currentTime });
  },
  skip(d: number) {
    if (el) this.seek(el.currentTime + d);
  },
  next() {
    if (st.index + 1 >= st.list.length) return;
    savePlace();
    load(st.index + 1, true);
  },
  prev() {
    if (el && el.currentTime > 5) this.seek(0);
    else if (st.index > 0) load(st.index - 1, true);
  },
  rate(r: number) {
    set({ rate: r });
    if (el && !cur()?.song) el.playbackRate = r;
    keepNumber(RATE_KEY, r);
  },
  volume(v: number) {
    const volume = Math.min(1, Math.max(0, Math.round(v * 100) / 100));
    set({ volume, muted: false });
    if (el) [el.volume, el.muted] = [volume, false];
    keepNumber(VOLUME_KEY, volume);
  },
  mute() {
    // (at zero, the button brings the sound back)
    if (!st.volume) return this.volume(0.5);
    set({ muted: !st.muted });
    if (el) el.muted = st.muted;
  },
  sleep(s: Sleep) {
    lastTick = performance.now();
    set({ sleep: s });
  },
  pause() {
    el?.pause();
  },
  close() {
    asked = null;
    if (el) {
      savePlace();
      const old = el;
      el = null;
      empty(old);
    }
    if (navigator.mediaSession) navigator.mediaSession.metadata = null;
    set({ list: [], index: 0, playing: false, time: 0, duration: 0, error: false, sleep: null });
  },
};
if (typeof window !== "undefined") window.addEventListener("pagehide", savePlace);

export function usePlayer() {
  const [s, setS] = useState(st);
  useEffect(() => {
    const f = () => setS(st);
    subs.add(f);
    f();
    return () => void subs.delete(f);
  }, []);
  return { ...s, track: s.list[s.index] as Track | undefined };
}

/** what is playing and whether it goes on, without its time (which changes four times a second): for the lists */
export function useNow(): { rel?: string; playing: boolean } {
  const now = () => ({ rel: cur()?.rel, playing: st.playing });
  const [s, setS] = useState(now);
  useEffect(() => {
    const f = () => setS((o) => (o.rel === cur()?.rel && o.playing === st.playing ? o : now()));
    subs.add(f);
    f();
    return () => void subs.delete(f);
  }, []);
  return s;
}
/** something is in the player, playing or not */
export const hasTrack = () => !!cur();

export function clock(s: number): string {
  if (!isFinite(s) || s < 0) s = 0;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  return (h ? `${h}:${String(m).padStart(2, "0")}` : `${m}`) + `:${String(sec).padStart(2, "0")}`;
}
