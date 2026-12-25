import { useSyncExternalStore } from "react";
import { listen } from "@tauri-apps/api/event";
import { api, Converted } from "./api";

/** One PDF of «Ajustes › Convertor PDF»: it goes on although the window of the settings is closed. */
export interface Job {
  path: string;
  /** the name of its file */
  name: string;
  state: "waiting" | "reading" | "read" | "adding" | "added" | "failed";
  /** pages read, of how many, and since when */
  done: number;
  of: number;
  since: number;
  /** its pages are photos: they are read one by one, and that is slow */
  photo: boolean;
  book?: Converted;
  title: string;
  author: string;
  error?: string;
  /** the book in the library, and its EPUB */
  id?: number;
  epub?: string | null;
}

let jobs: Job[] = [];
const watchers = new Set<() => void>();
const set = (next: Job[]) => {
  jobs = next;
  watchers.forEach((f) => f());
};
const change = (path: string, what: Partial<Job>) => set(jobs.map((j) => (j.path === path ? { ...j, ...what } : j)));
const watch = (f: () => void) => {
  watchers.add(f);
  return () => void watchers.delete(f);
};
export const useJobs = () => useSyncExternalStore(watch, () => jobs);

export const nameOf = (path: string) => path.replace(/\\/g, "/").split("/").pop() ?? path;

/** Whole minutes that are left, by how long it has taken until now (null: it cannot be said yet). */
export function minutesLeft(j: Pick<Job, "done" | "of" | "since">, now: number): number | null {
  const gone = now - j.since;
  if (!j.of || j.done < Math.max(2, j.of * 0.02) || gone < 8000) return null;
  return Math.ceil(((gone / j.done) * (j.of - j.done)) / 60000);
}

let busy = false;
/** The ones that wait, one after another; `onDone` when each one is read, or could not be. */
async function work(onDone: (j: Job) => void) {
  if (busy) return;
  busy = true;
  const stop = await listen<{ step: string; pages?: number; done?: number; of?: number; kind?: string }>("convert-book", ({ payload: p }) => {
    const j = jobs.find((x) => x.state === "reading");
    if (!j) return;
    if (p.step === "look") change(j.path, { of: p.pages ?? 0, done: 0, since: Date.now(), photo: p.kind === "foto" });
    else change(j.path, { done: p.done ?? 0, of: p.of ?? j.of });
  });
  try {
    for (let j = jobs.find((x) => x.state === "waiting"); j; j = jobs.find((x) => x.state === "waiting")) {
      const { path } = j;
      change(path, { state: "reading", since: Date.now() });
      try {
        const book = await api.convertBook(path);
        change(path, { state: "read", book, title: book.title, author: book.author });
      } catch (e) {
        // (stopped by the user: it says nothing, and it is out of the list)
        if (!String(e)) set(jobs.filter((x) => x.path !== path));
        else change(path, { state: "failed", error: String(e) });
      }
      const now = jobs.find((x) => x.path === path);
      if (now) onDone(now);
    }
  } finally {
    busy = false;
    stop();
  }
}

export function convert(paths: string[], onDone: (j: Job) => void) {
  const fresh = paths.filter((p) => p.toLowerCase().endsWith(".pdf") && !jobs.some((j) => j.path === p && j.state !== "failed" && j.state !== "added"));
  if (!fresh.length) return;
  set([...jobs.filter((j) => !fresh.includes(j.path)), ...fresh.map((path): Job => ({ path, name: nameOf(path), state: "waiting", done: 0, of: 0, since: 0, photo: false, title: "", author: "" }))]);
  void work(onDone);
}

export const write = (path: string, what: Pick<Partial<Job>, "title" | "author">) => change(path, what);

/** Out of the list; if it is being read, it stops. What was read of it is kept in the workshop. */
export function drop(j: Job) {
  if (j.state === "reading") void api.convertStop();
  else set(jobs.filter((x) => x.path !== j.path));
}

export async function add(j: Job): Promise<Job> {
  change(j.path, { state: "adding" });
  try {
    const r = await api.convertAdd(j.book!.key, j.title.trim(), j.author.trim());
    change(j.path, { state: "added", id: r.id, epub: r.epub, error: r.failed ?? undefined });
  } catch (e) {
    change(j.path, { state: "read", error: String(e) });
  }
  return jobs.find((x) => x.path === j.path) ?? j;
}
