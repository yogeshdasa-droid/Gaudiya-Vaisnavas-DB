// What the user arranges by hand — the order of the favourites and of a record's texts, «Mi paramparā» — is kept in the
// database (meta «pref:…»), so that it goes in the backup copies. Until 24-12-2026 it was only in the window's own
// memory (localStorage): what is there is brought once, and left there as it was.
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { api } from "./api";

let values: Record<string, string> = {};
let loading: Promise<void> | null = null;
let read = false;
let saving: Promise<unknown> = Promise.resolve();
let failed: (e: unknown) => void = () => {};
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

/** where the errors of saving are shown */
export const setPrefsError = (f: (e: unknown) => void) => void (failed = f);

const isJson = (s: string) => {
  try {
    JSON.parse(s);
    return true;
  } catch {
    return false;
  }
};

/** Of what the window remembers, what has to be brought to the database: [name, value]. */
export function toBring(storage: [string, string][], have: Record<string, string>): [string, string][] {
  const out: [string, string][] = [];
  for (const [key, value] of storage) {
    const name = key === "bio.myLine" ? "myLine" : key === "favOrder" || /^docOrder:\d+$/.test(key) ? key : null;
    if (name && !(name in have) && value !== "[]" && isJson(value)) out.push([name, value]);
  }
  return out;
}

function remembered(): [string, string][] {
  try {
    return Object.keys(localStorage).map((k) => [k, localStorage.getItem(k) ?? ""]);
  } catch {
    return [];
  }
}

/** What there is has been read: before that, nothing can be made from it and written back (the rest would be lost). */
export const prefsReady = () => read;

export function loadPrefs(): Promise<void> {
  if (!loading)
    loading = api.getPrefs().then(
      async (have) => {
        // (what may have been changed while it was being read stays)
        values = { ...have, ...values };
        read = true;
        emit();
        if (have.brought) return;
        for (const [name, value] of toBring(remembered(), values)) {
          await api.setPref(name, value);
          values = { ...values, [name]: value };
        }
        await api.setPref("brought", "1");
        emit();
      },
    ).catch((e) => {
      loading = null;
      failed(e);
    });
  return loading;
}

/** Keeps a value (null: forgets it). */
export function setPref(name: string, value: unknown) {
  const next = { ...values };
  const text = value === null || value === undefined ? null : JSON.stringify(value);
  if (text === null) delete next[name];
  else next[name] = text;
  values = next;
  emit();
  saving = saving.then(() => api.setPref(name, text)).catch((e) => failed(e));
}

/** A value as it is now (after `loadPrefs`). */
export function prefNow<T>(name: string, fallback: T): T {
  try {
    return values[name] === undefined ? fallback : (JSON.parse(values[name]) as T);
  } catch {
    return fallback;
  }
}

const subscribe = (f: () => void) => {
  subs.add(f);
  void loadPrefs();
  return () => void subs.delete(f);
};

export function usePref<T>(name: string, fallback: T): [T, (v: T | null) => void] {
  const raw = useSyncExternalStore(subscribe, () => values[name]);
  const value = useMemo(() => {
    try {
      return raw === undefined ? fallback : (JSON.parse(raw) as T);
    } catch {
      return fallback;
    }
  }, [raw]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = useCallback((v: T | null) => setPref(name, v), [name]);
  return [value, set];
}
