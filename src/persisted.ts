// The window's own preferences (language, sizes, what is open…): in localStorage, under «bio.». What the user has
// arranged by hand goes in the database instead (prefs.ts).
import { useEffect, useState } from "react";
import type { Lang } from "./i18n";

export function stored<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem("bio." + key);
    return v === null ? fallback : (JSON.parse(v) as T);
  } catch {
    return fallback;
  }
}

export const storedLang = (): Lang => (stored<string>("language", "es") === "en" ? "en" : "es");

export function usePersisted<T>(key: string, fallback: T) {
  const [v, setV] = useState<T>(() => stored(key, fallback));
  useEffect(() => {
    try {
      localStorage.setItem("bio." + key, JSON.stringify(v));
    } catch {
      /* storage unavailable */
    }
  }, [key, v]);
  return [v, setV] as const;
}
