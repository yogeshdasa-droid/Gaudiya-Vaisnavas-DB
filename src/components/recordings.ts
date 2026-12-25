// The recordings (Audios and Vídeos) for the searches: read once and kept for the session (the folders are big).
import { useEffect, useState } from "react";
import { foldName } from "../fold";
import { Lang, T } from "../i18n";
import { formatLecDate } from "./Anthology";
import { monthOf, Rec, scanAudios } from "./Audios";
import { withClearTitle } from "./audios/names";
import { audioKey, useAudioData } from "../audioData";

export interface Recordings {
  audio: Rec[];
  video: Rec[];
}
let kept: Recordings | null = null;
async function allRecs(): Promise<Recordings> {
  if (kept) return kept;
  const [a, v] = await Promise.all([scanAudios(false, "audio").catch(() => null), scanAudios(false, "video").catch(() => null)]);
  kept = { audio: a?.recs ?? [], video: v?.recs ?? [] };
  return kept;
}
export function useRecordings(): Recordings | null {
  const [recs, setRecs] = useState(kept);
  useEffect(() => {
    let alive = true;
    if (!recs) allRecs().then((r) => alive && setRecs(r), () => {});
    return () => void (alive = false);
  }, [recs]);
  return recs;
}
/** how a recording is called everywhere: the title given by hand or its own; if it says nothing («T36»), its place and date */
export function titleOfRec(r: Rec, own: ReturnType<typeof useAudioData>, t: T, lang: Lang): string {
  const date = (d: string) => (d.length === 10 ? formatLecDate(d, lang) : d.length === 7 ? monthOf(d, lang) : d);
  return own[audioKey(r.name)]?.title || withClearTitle(r, { date, lecture: t.au.lectureOf }).title || r.name;
}
/** every word in its title, place, date or file name */
export function recMatch(list: Rec[], q: string): Rec[] {
  const words = foldName(q).split(/\s+/).filter(Boolean);
  if (!words.length || q.trim().length < 2) return [];
  return list.filter((r) => words.every((w) => r.hay.includes(w)));
}
