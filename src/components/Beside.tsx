// A list with what is chosen in it seen beside it (29-12-2026, Whisper: «that blank screen can show what is chosen»): the lists of
// Themes and of Parikramā.
import { ReactNode, useState } from "react";
import type { Match } from "../catalog";
import { usePersisted } from "../persisted";
import { Openers, useFoundRow } from "./FoundRow";
import { ItemPane, Shower } from "./ItemPane";
import { Splitter } from "./ui";
import type { Catalog } from "./useCatalog";

/** with this room, what is chosen in a list is seen beside it; with less, it opens on its page */
export const ROOM = 980;

/** The line between a list and what is seen beside it, to be dragged (31-12-2026, Whisper, of the songs: «esa línea que se pueda
 *  desplazar»); each page remembers where it was left, and a double click puts it back. `start`: how wide the list is before that. */
export function useSplit(key: string, room: number, start: number) {
  // (0: it was never moved)
  const [kept, setKept] = usePersisted(key, 0);
  const fit = (w: number) => Math.round(Math.min(Math.max(LIST, room - PAGE), Math.max(LIST, w)));
  const line = <Splitter onDrag={(dx) => setKept((k) => fit(fit(k || start) + dx))} onDoubleClick={() => setKept(0)} />;
  return { width: fit(kept || start), line };
}
/** what a list and the page beside it need, at least */
const LIST = 330, PAGE = 440;

/** The rows of a list and the page beside them. `picked`: the key of the one that is chosen (none: the first of the list). */
export function useBeside(p: Openers & Shower, catalog: Catalog, found: Match[], beside: boolean, picked: string | undefined, onPick: (key: string) => void) {
  // (the first one opens by itself: nobody chose it)
  const [hand, setHand] = useState("");
  const mine = found.find((m) => m.item.key === picked) ?? found[0];
  const pick = (m: Match) => {
    setHand(m.item.key);
    onPick(m.item.key);
  };
  const rows = useFoundRow(p, catalog, found, null, undefined, beside ? { key: mine?.item.key ?? "", onPick: pick } : undefined);
  /** what is chosen, on a page of its own */
  const whole = !mine || ("lib" in mine.item.open && mine.item.kind === "audio") ? undefined : () => ("rec" in mine.item.open ? (mine.item.open.rec === "video" ? p.onVideo : p.onAudio)(mine.item.open.rel) : rows.open(mine));
  const pane: ReactNode = mine && <ItemPane t={p.t} p={p} m={mine} catalog={catalog} quiet={hand !== mine.item.key} about={rows.about(mine)} playing={rows.playing(mine.item)} onPlay={() => rows.open(mine)} />;
  return { rows, pane, whole };
}
