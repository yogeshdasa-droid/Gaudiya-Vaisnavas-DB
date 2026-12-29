import { BookCopy, Film, Headphones, Mic, Music, Search } from "lucide-react";
import { PageHead } from "./PageHead";
import { DocListItem } from "../api";
import { Lang, T } from "../i18n";
import { LECTURES } from "../lectures";
import { ANTHOLOGY } from "./Anthology";
import { useRecordings } from "./recordings";
import { useSongs } from "./Songs";

/** «Hari-kathā» (Whisper, 21-11-2026): Gurudeva's written lectures, the Anthology, the audios, the videos and the songs as one place.
 *  This page, from its door on Home, opens each one; to look in the four at once, the search box on top with its tab
 *  «Charlas» (25-12-2026: there was one more search box here). */
export type KathaTab = "lectures" | "anthology" | "audios" | "videos" | "songs";

/** the row of tabs over the parts of Hari-kathā: only when one of them is not in the bar (Ajustes › «Barra de botones»),
 *  since otherwise it says the same as the bar beside it (25-12-2026) */
export function KathaTabs({ t, on, onTab }: { t: T; on: KathaTab | "katha"; onTab: (k: KathaTab) => void }) {
  const tabs: [KathaTab, typeof Mic, string][] = [
    ["lectures", Mic, t.lecturesGurudeva],
    ["anthology", BookCopy, t.anthology],
    ["audios", Headphones, t.audiosVideos],
    ["songs", Music, t.songs],
  ];
  return (
    <nav className="katha-tabs">
      <div className="seg small">
        {tabs.map(([k, I, label]) => (
          <button key={k} className={on === k || (k === "audios" && on === "videos") ? "on" : ""} onClick={() => onTab(k)}>
            <I size={14} /> {label}
          </button>
        ))}
      </div>
    </nav>
  );
}

export function HariKatha({ t, lang, docs, onTab, onFind }: { t: T; lang: Lang; docs: DocListItem[]; onTab: (k: KathaTab) => void; /** to the search box on top */ onFind: () => void }) {
  const recs = useRecordings();
  const songs = useSongs(docs);
  const texts = (dir: string) => docs.filter((d) => d.dir.split("/")[0] === dir).length;
  const cards: [KathaTab, typeof Mic, string, number | undefined, string][] = [
    ["lectures", Mic, t.lecturesGurudeva, texts(LECTURES), t.kathaLecturesHint],
    ["anthology", BookCopy, t.anthology, texts(ANTHOLOGY), t.kathaAnthologyHint],
    ["audios", Headphones, t.audios, recs?.audio.length, t.kathaAudiosHint],
    ["videos", Film, t.videos, recs?.video.length, t.kathaVideosHint],
    ["songs", Music, t.songs, songs?.audio.auto.size, t.kathaSongsHint],
  ];
  return (
    <div className="katha-page">
      <PageHead
        t={t}
        icon={Headphones}
        title={t.railZone.katha}
        actions={
          <button className="btn ghost" onClick={onFind}>
            <Search size={15} /> {t.kathaFind}
          </button>
        }
      />
      <div className="katha-cards">
        {cards.map(([k, I, name, n, hint]) => (
          <button key={k} className="katha-card" onClick={() => onTab(k)}>
            <I size={26} />
            <span className="katha-card-name">{name}</span>
            <span className="katha-card-n">{n === undefined ? "…" : n.toLocaleString(lang)}</span>
            <span className="muted small">{hint}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
