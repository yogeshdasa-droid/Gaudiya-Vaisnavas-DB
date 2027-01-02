import { useState } from "react";
import { Archive, BarChart3, BookA, BookCopy, CalendarDays, ChevronDown, Clock3, Flower2, Footprints, GitFork, Headphones, History, Home, Images, Layers, MapPin, Mic, Music, Newspaper, Quote, Search, Settings as Gear, Star, Users } from "lucide-react";
import { T } from "../i18n";
import type { SideTab } from "./Sidebar";
import { APP_NAME, LogoMark } from "./Logo";

export type RailView = "home" | "find" | "parikrama" | "calendar" | "timeline" | "lineage" | "panorama" | "lectures" | "anthology" | "audios" | "songs" | "verses" | "themes" | "dictionary" | "gallery" | "harmonist";

interface Props {
  t: T;
  /** only icons (narrow window) */
  compact: boolean;
  view: string;
  sideTab: SideTab;
  sideOpen: boolean;
  onView: (v: RailView) => void;
  /** the open panel again closes it */
  onSide: (tab: SideTab) => void;
  /** where each button goes (Ajustes › Barra de botones) */
  layout: RailLayout;
}

/** The bar in five zones, each with its title (Whisper, 21-11-2026 — «the app is a bit all over the place»): who
 *  (Vaiṣṇavas), where (Dhāma), when (Time), what they said (Hari-kathā) and the books (Library). No menus that open:
 *  every button in sight. A zone's title folds it. Each button can go to another zone or be hidden, and the order
 *  inside a zone changed (Ajustes › General › «Botones de la barra»). Since 25-12-2026 the Tree and Vaṁśa are tabs of
 *  Linaje, and the videos of the audios (ScreenTabs), and «Search all» is the search box on top. The songs, that were
 *  one more tab there, have their own button since 29-12-2026 (Whisper: «sounds perfect»). */
export const RAIL_ZONES = ["people", "dhama", "time", "katha", "library"] as const;
export type RailZone = (typeof RAIL_ZONES)[number];
export type RailPlace = RailZone | "hidden";
export type RailLayout = { order: string[]; place: Record<string, RailPlace> };
export const RAIL_DEFAULT: RailLayout = {
  // the History is never used (Whisper) → hidden
  order: ["persons", "lineage", "gallery", "places", "deities", "parikrama", "calendar", "timeline", "panorama", "lectures", "anthology", "audios", "songs", "library", "harmonist", "verses", "themes", "dictionary", "bookmarks", "history"],
  place: {
    persons: "people", lineage: "people", gallery: "people",
    places: "dhama", deities: "dhama", parikrama: "dhama",
    calendar: "time", timeline: "time", panorama: "time",
    lectures: "katha", anthology: "katha", audios: "katha", songs: "katha",
    library: "library", harmonist: "library", verses: "library", themes: "library", dictionary: "library", bookmarks: "library", history: "hidden",
  },
};
/** the buttons that are now a tab of another one */
const INSIDE: Record<string, string> = { tree: "lineage", vamsa: "lineage", videos: "audios" };
/** a saved layout with the buttons added later in their default place (and unknown ones dropped) */
export function railLayout(saved: Partial<RailLayout> | null | undefined): RailLayout {
  const known = new Set(RAIL_DEFAULT.order);
  const order = (saved?.order ?? []).filter((k, i, a) => known.has(k) && a.indexOf(k) === i);
  RAIL_DEFAULT.order.forEach((k, i) => {
    if (order.includes(k)) return;
    // after the default neighbour before it
    const prev = RAIL_DEFAULT.order.slice(0, i).reverse().find((p) => order.includes(p));
    order.splice(prev ? order.indexOf(prev) + 1 : 0, 0, k);
  });
  const ok = new Set<string>([...RAIL_ZONES, "hidden"]);
  const place: Record<string, RailPlace> = {};
  for (const k of order) {
    const p = saved?.place?.[k];
    place[k] = p && ok.has(p) ? p : RAIL_DEFAULT.place[k];
  }
  // whoever had hidden Linaje and not the Tree keeps a button for it
  for (const [old, host] of Object.entries(INSIDE)) {
    const p = saved?.place?.[old];
    if (place[host] === "hidden" && p && p !== "hidden" && ok.has(p)) place[host] = p;
  }
  return { order, place };
}
type Entry = { icon: typeof Gear; label: string; view?: RailView; /** the screens that are tabs of it */ also?: string[]; side?: SideTab };
/** every button of the bar: its icon, its name and what it opens */
export function railEntries(t: T): Record<string, Entry> {
  return {
    persons: { icon: Users, label: t.railRecords, side: "persons" },
    lineage: { icon: GitFork, label: t.lineage, view: "lineage", also: ["tree", "vamsa"] },
    gallery: { icon: Images, label: t.pictures.title, view: "gallery" },
    places: { icon: MapPin, label: t.tirthas, side: "places" },
    deities: { icon: Flower2, label: t.deities, side: "deities" },
    parikrama: { icon: Footprints, label: t.parikrama.title, view: "parikrama" },
    calendar: { icon: CalendarDays, label: t.calendarShort, view: "calendar" },
    timeline: { icon: Clock3, label: t.timeline, view: "timeline" },
    panorama: { icon: BarChart3, label: t.panorama, view: "panorama" },
    lectures: { icon: Mic, label: t.lecturesGurudeva, view: "lectures" },
    anthology: { icon: BookCopy, label: t.anthology, view: "anthology" },
    audios: { icon: Headphones, label: t.audiosVideos, view: "audios", also: ["videos"] },
    songs: { icon: Music, label: t.songs, view: "songs" },
    library: { icon: Archive, label: t.library, side: "library" },
    harmonist: { icon: Newspaper, label: t.harmonist.title, view: "harmonist" },
    verses: { icon: Quote, label: t.verses, view: "verses" },
    themes: { icon: Layers, label: t.themes.title, view: "themes" },
    dictionary: { icon: BookA, label: t.dict.title, view: "dictionary" },
    bookmarks: { icon: Star, label: t.bookmarks, side: "bookmarks" },
    history: { icon: History, label: t.history, side: "history" },
  };
}
/** the title of each zone */
export const zoneName = (t: T, z: RailZone) => t.railZone[z];

const FOLD_KEY = "bio.railFolded";
const readFolded = (): RailZone[] => {
  try {
    return JSON.parse(localStorage.getItem(FOLD_KEY) ?? "[]");
  } catch {
    return [];
  }
};

/** The Windows 11 style's bar: big icons with their names, like K-Desktop (on the left, or in one row on top). */
export function Rail({ t, compact, view, sideTab, sideOpen, onView, onSide, layout }: Props) {
  const E = railEntries(t);
  const [folded, setFolded] = useState<RailZone[]>(readFolded);
  const fold = (z: RailZone) =>
    setFolded((f) => {
      const n = f.includes(z) ? f.filter((x) => x !== z) : [...f, z];
      try {
        localStorage.setItem(FOLD_KEY, JSON.stringify(n));
      } catch {
        /* not kept: it still folds now */
      }
      return n;
    });
  // one button in gold and no more (25-12-2026): with a panel and a screen open at once, the last one pressed; the other is
  // only a little lighter
  const isOn = (k: string) => (E[k].view ? view === E[k].view || !!E[k].also?.includes(view) : sideOpen && sideTab === E[k].side);
  const [last, setLast] = useState("");
  const all = layout.order.filter(isOn);
  const main = all.includes(last) || ((last === "home" || last === "find") && view === last) ? last : view === "home" || view === "find" ? view : (all.find((k) => E[k].view) ?? all[0]);
  const look = (k: string, on: boolean) => (on ? (k === main ? "on" : "open") : "");
  const button = (k: string) => {
    const e = E[k];
    const click = () => (setLast(k), e.view ? onView(e.view) : onSide(e.side!));
    return (
      <button key={k} className={look(k, isOn(k))} onClick={click} title={compact ? e.label : undefined}>
        <e.icon size={17} />
        <span>{e.label}</span>
      </button>
    );
  };
  const inZone = (z: RailZone) => layout.order.filter((k) => layout.place[k] === z);
  return (
    <nav className={`rail ${compact ? "compact" : ""}`}>
      <div className="rail-brand" role="button" tabIndex={0} onClick={() => onView("home")} onKeyDown={(e) => e.key === "Enter" && onView("home")} title={t.home}>
        <span className="logo mark">
          <LogoMark />
        </span>
        <span>{APP_NAME}</span>
      </div>
      <button className={look("home", view === "home")} onClick={() => (setLast("home"), onView("home"))} title={compact ? t.home : undefined}>
        <Home size={17} />
        <span>{t.home}</span>
      </button>
      <button className={look("find", view === "find")} onClick={() => (setLast("find"), onView("find"))} title={t.find.open}>
        <Search size={17} />
        <span>{t.find.short}</span>
      </button>
      {RAIL_ZONES.map((z) => {
        const keys = inZone(z);
        if (!keys.length) return null;
        const shut = folded.includes(z);
        // a folded zone still shows the button in use
        const shown = shut ? keys.filter(isOn) : keys;
        return (
          <div key={z} className={`rail-zone${shut ? " shut" : ""}`}>
            <div className="rail-zone-head" role="button" tabIndex={0} onClick={() => fold(z)} onKeyDown={(e) => e.key === "Enter" && fold(z)} title={shut ? t.railUnfold : t.railFold}>
              <span>{zoneName(t, z)}</span>
              <ChevronDown size={13} />
            </div>
            {shown.map(button)}
          </div>
        );
      })}
    </nav>
  );
}
