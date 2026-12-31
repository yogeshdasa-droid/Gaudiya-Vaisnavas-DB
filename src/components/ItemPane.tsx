// What is chosen in a list, beside it (29-12-2026, Whisper: «that blank screen can show what is chosen, as with the verses»): a
// text in its reader, a recording on its page, a song with its words, a file in the viewer of its library.
import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { FolderOpen, Pause, Play } from "lucide-react";
import { api, VerseSet } from "../api";
import type { Match } from "../catalog";
import type { T } from "../i18n";
import type { VersesAt } from "../verseRefs";
import type { SetAt } from "../verseSets";
import { isShown, LibViewer } from "./LibViewer";
import type { ReaderStyle, ReaderTarget } from "./Reader";
import type { Catalog } from "./useCatalog";
import { VerseSets } from "./VerseSets";

/** the pages of the app that are drawn inside this one (App has what they need) */
export interface Shower {
  /** `quiet`: nobody chose it (it is not among the last ones read) */
  reader: (target: ReaderTarget, quiet: boolean) => ReactNode;
  recording: (kind: "audio" | "video", rel: string) => ReactNode;
  readerStyle: ReaderStyle;
  fontSize: number;
  onToast: (m: string) => void;
}

/** `quiet`: it is the first of the list, that opens by itself; `playing` and `onPlay`, for an audio of a library */
export function ItemPane({ t, p, m, catalog, quiet, about, playing, onPlay }: { t: T; p: Shower; m: Match; catalog: Catalog; quiet: boolean; about: string; playing: boolean; onPlay: () => void }) {
  const x = m.item, o = x.open;
  const doc = "doc" in o ? o.doc : null;
  const target = useMemo((): ReaderTarget | null => (doc === null ? null : { docId: doc, ordinal: 0, terms: [], resume: true, nonce: Date.now() }), [doc]);
  if (target) return <>{p.reader(target, quiet)}</>;
  if ("rec" in o) return <>{p.recording(o.rec, o.rel)}</>;
  if (!("lib" in o)) return null;
  const e = catalog.entries.get(`${o.lib}|${o.rel}`);
  if (!e) return null;
  const outside = () => void api.libraryOpen(o.lib, o.rel).catch((err) => p.onToast(String(err)));
  return (
    <div className="lib-viewer">
      <header className="pane-head">
        <div>
          <h2>{x.title}</h2>
          {about && <p>{about}</p>}
        </div>
        <button className="btn ghost small" onClick={outside} title={t.lib.openOutsideHint}>
          <FolderOpen size={15} /> {t.lib.openOutside}
        </button>
      </header>
      {isShown(e) ? (
        <LibViewer t={t} id={o.lib} e={e} title={x.title} readerStyle={p.readerStyle} fontSize={p.fontSize} play={!quiet} onToast={p.onToast} />
      ) : (
        e.kind === "audio" && (
          <button className="btn pane-play" onClick={onPlay}>
            {playing ? <Pause size={16} /> : <Play size={16} />} {playing ? t.find.pause : t.find.play}
          </button>
        )
      )}
    </div>
  );
}

/** A song, with its words and who sings it. The steps to the others of its book stay here; the rest opens on its page. */
export function SongPane({ t, sets, at, fontSize, onVerses, onOpenDoc, onAt }: { t: T; sets: VerseSet[]; at: SetAt; fontSize: number; /** a place of «Versos» */ onVerses: (at?: VersesAt) => void; onOpenDoc: (docId: number, ordinal?: number) => void; /** its book is seen here too, and it says where it goes */ onAt?: (at: SetAt) => void }) {
  const [now, setNow] = useState(at);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => setNow(at), [at]);
  useEffect(() => void box.current?.scrollTo({ top: 0 }), [now]);
  return (
    <div className="verses-page" ref={box}>
      <VerseSets
        t={t}
        sets={sets}
        at={now}
        fontSize={fontSize}
        onAt={(to) => (to && "set" in to && (onAt || to.section !== undefined) ? (setNow(to), onAt?.(to)) : onVerses(to))}
        onVerse={(one) => onVerses({ one })}
        onOpenDoc={onOpenDoc}
      />
    </div>
  );
}
