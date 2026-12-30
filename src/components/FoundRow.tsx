// A thing of the library in a list, and what a click on it does: it plays, or it opens where the words are. It is the row of
// «Advanced search» (Find.tsx) and of «Temas» (Themes.tsx).
import { ReactNode, useState } from "react";
import { BookOpen, Captions, ExternalLink, FileText, Film, Headphones, MapPin, Music, Pause, Play, Quote, UserRound } from "lucide-react";
import { api, AUDIOS_LIB, fileUrl, libUrl, SONGS_LIB, VIDEOS_LIB } from "../api";
import { player, Track, useNow } from "../audioPlayer";
import type { Item, Kind, Match } from "../catalog";
import type { Term } from "../fold";
import { Lang, T } from "../i18n";
import type { SetAt } from "../verseSets";
import { formatLecDate } from "./Anthology";
import { monthOf } from "./Audios";
import { EpubButton } from "./EpubButton";
import { thumbKey } from "./audios/names";
import { Catalog, InTexts, LibOpening, openInLib, QUEUE, whereIn } from "./useCatalog";
import { VideoThumb } from "./VideoThumb";

const ICONS: Record<Kind, typeof Film> = { audio: Headphones, video: Film, document: FileText, book: BookOpen, person: UserRound, place: MapPin };

/** where each thing is opened (App says it) */
export interface Openers extends LibOpening {
  t: T;
  lang: Lang;
  onOpenDoc: (docId: number, ordinal?: number, terms?: Term[]) => void;
  onPerson: (id: number) => void;
  onPlace: (id: number) => void;
  onAudio: (rel: string) => void;
  onVideo: (rel: string) => void;
  onSong: (at: SetAt) => void;
  /** the one of the library of a record that is playing */
  playingLib: string | null;
}

export const langName = (t: T, l: string) => (l === "es" ? t.find.spanish : t.au.langs[l] ?? l);

/** a list with a page beside it: a click chooses, and only the button of a recording plays it */
export interface Pick {
  key: string;
  onPick: (m: Match) => void;
}
interface Rows {
  /** `note`: one thing more to say of it */
  row: (m: Match, note?: string) => ReactNode;
  /** it plays, or it opens on its page */
  open: (m: Match) => void;
  /** what is said of it, under its name */
  about: (m: Match) => string;
  playing: (x: Item) => boolean;
}
/** The rows of a list. `list`: all of it, for what is played after the one that is clicked; `html`: what each one says of what
 *  was looked for (`found`). */
export function useFoundRow(p: Openers, catalog: Catalog, list: Match[], found: InTexts | null = null, html?: Map<string, string>, pick?: Pick): Rows {
  const { t, lang } = p;
  const now = useNow();
  const dateOf = (x: Item) => (x.date.length === 10 ? formatLecDate(x.date, lang) : x.date.length === 7 ? monthOf(x.date, lang) : x.years.length > 1 ? `${x.years[0]}–${x.years[x.years.length - 1]}` : x.date);
  const sub = (x: Item) => [dateOf(x), x.place].filter(Boolean).join(" · ");
  const track = (x: Item): Track | null => {
    if ("song" in x.open) {
      const { song: s, by } = x.open;
      return { rel: s, url: libUrl(SONGS_LIB, s), title: x.title, sub: by || t.song.other, song: { at: catalog.songAt.get(x.key), by } };
    }
    if (!("rec" in x.open) || !x.open.playable) return null;
    const video = x.open.rec === "video";
    return { rel: x.open.rel, url: libUrl(video ? VIDEOS_LIB : AUDIOS_LIB, x.open.rel), title: x.title, sub: sub(x), ...(video ? { video: true } : {}) };
  };
  const fail = (e: unknown) => p.onToast(String(e));
  const open = (m: Match) => {
    const x = m.item, o = x.open;
    if ("doc" in o) return m.inText ? p.onOpenDoc(o.doc, m.inText.at, found?.terms) : p.onOpenDoc(o.doc);
    if ("person" in o) {
      // (whose name is not what was typed: the text of the record, where it says it)
      const said = found?.docs.get(x.key);
      return said === undefined || m.named || !m.inText ? p.onPerson(o.person) : p.onOpenDoc(said, m.inText.at, found!.terms);
    }
    if ("place" in o) return p.onPlace(o.place);
    if ("lib" in o) return openInLib(m, list, catalog.entries, found, p);
    const mine = track(x);
    if (!mine) return void ("rec" in o && api.libraryOpen(o.rec === "video" ? VIDEOS_LIB : AUDIOS_LIB, o.rel).catch(fail));
    if (mine.video) {
      p.onVideo(mine.rel);
      return player.play([mine], 0);
    }
    const from = Math.max(0, list.indexOf(m) - 5);
    const queue = list.slice(from, from + QUEUE).flatMap((y) => (y.item.kind === "audio" && !("lib" in y.item.open) ? [track(y.item)].filter((k) => k !== null) : []));
    player.play(queue, Math.max(0, queue.findIndex((k) => k.rel === mine.rel)));
  };
  const isPlaying = ({ open: o }: Item) => ("rel" in o && !("lib" in o) ? now.rel === o.rel && now.playing : "song" in o ? now.rel === o.song && now.playing : "lib" in o && p.playingLib === o.rel);
  const row = (m: Match, note?: string) => {
    const x = m.item, o = x.open;
    const song = catalog.songAt.get(x.key);
    return (
      <Row
        key={x.key}
        t={t}
        m={m}
        html={html?.get(x.key)}
        catalog={catalog}
        about={aboutOf(t, x, sub(x), note)}
        playing={isPlaying(x)}
        onOpen={() => open(m)}
        picked={pick && pick.key === x.key}
        onPick={pick && (() => pick.onPick(m))}
        onText={x.doc ? () => p.onOpenDoc(x.doc!.id, x.doc!.ordinal) : song ? () => p.onSong(song) : undefined}
        onPage={"rec" in o && x.kind === "audio" ? () => p.onAudio(o.rel) : undefined}
      />
    );
  };
  return { row, open, about: (m) => aboutOf(t, m.item, sub(m.item)), playing: isPlaying };
}

/** what is said of it, but its name (its verse, if its name does not say it already) */
function aboutOf(t: T, x: Item, sub: string, note?: string): string {
  const verse = x.title.includes(x.verse.slice(x.verse.lastIndexOf(" ") + 1)) ? "" : x.verse;
  const type = x.kind !== "person" && x.kind !== "place" && x.type && x.type !== "lecture" ? t.find.types[x.type] : "";
  return [sub, x.who, verse, type, x.lang && x.lang !== "en" && x.lang !== "sa" ? langName(t, x.lang) : "", note].filter(Boolean).join(" · ");
}

function Row({ t, m, html, catalog, about, playing, picked, onOpen, onPick, onText, onPage }: { t: T; m: Match; html?: string; catalog: Catalog; about: string; playing: boolean; picked?: boolean; onOpen: () => void; onPick?: () => void; onText?: () => void; onPage?: () => void }) {
  const x = m.item;
  const F = t.find;
  const I = x.type === "song" ? Music : ICONS[x.kind];
  const listen = playing ? F.pause : F.play;
  const where = m.inText && html ? whereIn(t, x, m.inText) : "";
  return (
    <article className={`find-row${playing ? " on" : ""}${picked ? " picked" : ""}`} {...("person" in x.open ? { "data-ctx": "person", "data-id": x.open.person } : {})}>
      {onPick && x.kind === "audio" && (
        <button className="find-play" onClick={() => (onPick(), onOpen())} title={listen}>
          <Picture x={x} catalog={catalog} playing={playing} />
        </button>
      )}
      <button className="find-open" onClick={onPick ?? onOpen} aria-pressed={onPick && !!picked} title={x.kind === "audio" && !onPick ? listen : undefined}>
        {!(onPick && x.kind === "audio") && <Picture x={x} catalog={catalog} playing={playing} />}
        <span className="find-text">
          <span className="find-title">{x.title}</span>
          {about && <span className="find-about">{about}</span>}
          {html && (
            <span className="find-said">
              {where && <b>{where} · </b>}
              <span className="snippet" dangerouslySetInnerHTML={{ __html: html }} />
            </span>
          )}
        </span>
      </button>
      {/* (beside its page, that has it all, only what cannot be guessed) */}
      {!onPick && (
        <span className="find-end">
          {x.kind === "book" && "doc" in x.open && <EpubButton t={t} id={x.open.doc} />}
          {x.kind === "video" && x.text && !onText && (
            <span className="find-has" title={F.subtitles}>
              <Captions size={15} />
            </span>
          )}
          {onText && (
            <button className="icon-btn" onClick={onText} title={x.type === "song" ? F.words : t.au.written}>
              {x.type === "song" ? <Quote size={15} /> : <FileText size={15} />}
            </button>
          )}
          {onPage && (
            <button className="icon-btn" onClick={onPage} title={F.itsPage}>
              <ExternalLink size={15} />
            </button>
          )}
          <span className={`find-kind ${x.kind}`}>
            <I size={13} /> {F.kind[x.kind]}
          </span>
        </span>
      )}
    </article>
  );
}

/** what is seen of each thing on the left: the button that plays it, a picture of the video, the cover, the photograph */
function Picture({ x, catalog, playing }: { x: Item; catalog: Catalog; playing: boolean }) {
  const [broken, setBroken] = useState(false);
  const I = ICONS[x.kind];
  const o = x.open;
  if (x.kind === "audio") return <span className="find-pic play">{playing ? <Pause size={17} /> : <Play size={17} />}</span>;
  if (x.kind === "video") {
    const e = "lib" in o ? catalog.entries.get(`${o.lib}|${o.rel}`) : undefined;
    const r = "rec" in o ? catalog.recs.get(x.key) : undefined;
    if (e && "lib" in o) return <span className="find-pic"><VideoThumb url={libUrl(o.lib, o.rel)} cacheKey={`${e.rel}|${e.size}`} /></span>;
    if (r?.playable) return <span className="find-pic"><VideoThumb url={libUrl(VIDEOS_LIB, r.rel)} cacheKey={thumbKey(r)} /></span>;
  }
  const src = "person" in o ? (x.photo ? fileUrl("photo", o.person) : "") : "place" in o ? (x.photo ? fileUrl("placephoto", o.place) : "") : "doc" in o && x.kind === "book" ? fileUrl("cover", o.doc) : "lib" in o && x.photo ? libUrl(o.lib, x.photo) : "";
  return <span className={`find-pic${x.kind === "book" ? " book" : x.kind === "person" ? " face" : ""}`}>{src && !broken ? <img src={src} alt="" loading="lazy" onError={() => setBroken(true)} /> : <I size={18} />}</span>;
}
