// What the library says of a holy place: the minutes marked in the recordings, and the talks, books and recordings that name it.
// It is at the end of each stop of «Parikramā», and from 31-12-2026 of every tīrtha (Whisper: «si le doy a Kuliyā en Tīrthas,
// que me salga la info que viene en Parikramā»), with the rounds that pass by it under its name.
import { useMemo } from "react";
import { Footprints, Play, Search } from "lucide-react";
import { AUDIOS_LIB, DocListItem, libUrl, PersonListItem, Place } from "../api";
import { audioKey, useAudioData } from "../audioData";
import { player } from "../audioPlayer";
import { inOrder } from "../catalog";
import type { T } from "../i18n";
import { asStop, marksIt, matchesOf, ParikramaKey, roundsAt, Stop } from "../parikramas";
import { FOUND } from "../themes";
import { Openers, useFoundRow } from "./FoundRow";
import { Catalog, useCatalog, useExtracts, useInTexts, usePrepared } from "./useCatalog";

/** how many of each kind */
const SOME = 6;

interface Finds extends Openers {
  /** «Advanced search» with these words */
  onFind: (words: string) => void;
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** What the library says of a stop: the minutes marked in the recordings, and a few of each kind of thing that names it. */
export function StopFinds({ p, catalog, stop }: { p: Finds; catalog: Catalog; stop: Stop }) {
  const { t, lang } = p;
  const P = t.parikrama;
  const prepared = usePrepared(catalog);
  const { found, busy } = useInTexts(stop.find, catalog, false, false, prepared?.again ?? 0);
  const kinds = useMemo(() => {
    const all = inOrder(matchesOf(stop, catalog.items, found?.texts ?? null), "best");
    return FOUND.map((kind) => ({ kind, list: all.filter((m) => m.item.kind === kind && m.item.type !== "life") })).filter((x) => x.list.length);
  }, [catalog, stop, found]);
  const shown = useMemo(() => kinds.flatMap((x) => x.list.slice(0, SOME)), [kinds]);
  const html = useExtracts(shown, found);
  const { row } = useFoundRow(p, catalog, shown, found, html);
  const own = useAudioData();
  const marks = useMemo(
    () =>
      catalog.items.flatMap((x) => {
        const o = x.open;
        if (!("rec" in o) || o.rec !== "audio" || !o.playable) return [];
        return (own[audioKey(o.rel)]?.marks ?? []).filter((m) => m.note && marksIt(stop, m.note)).map((m) => ({ ...m, rel: o.rel, title: x.title }));
      }),
    [catalog, own, stop],
  );
  if (!catalog.ready || (busy && !kinds.length)) return <p className="muted stop-finds">{t.find.reading}</p>;
  if (!kinds.length && !marks.length) return <p className="muted stop-finds">{P.nothing}</p>;
  return (
    <section className="stop-finds">
      <h2>{P.finds}</h2>
      {marks.map((m) => (
        <button key={`${m.rel}|${m.t}`} className="stop-mark" onClick={() => player.playAt([{ rel: m.rel, url: libUrl(AUDIOS_LIB, m.rel), title: m.title, sub: "" }], 0, m.t)}>
          <Play size={14} /> <b>{clock(m.t)}</b> {m.note} <small>{m.title}</small>
        </button>
      ))}
      {kinds.map(({ kind, list }) => (
        <div key={kind}>
          <h3>
            {t.themes.tabs[kind]} <small>{list.length.toLocaleString(lang)}</small>
          </h3>
          {list.slice(0, SOME).map((m) => row(m))}
        </div>
      ))}
      {kinds.some((x) => x.list.length > SOME) && (
        <button className="btn small" title={P.moreHint} onClick={() => p.onFind(stop.find)}>
          <Search size={14} /> {P.more}
        </button>
      )}
    </section>
  );
}

/** The same, for the page of a tīrtha: its list of everything is made here. */
export function PlaceFinds(p: Finds & { place: Place; docs: DocListItem[]; persons: PersonListItem[]; places: Place[] }) {
  const { t, lang, place, docs, persons, places } = p;
  const catalog = useCatalog({ t, lang, docs, persons, places });
  const stop = useMemo(() => asStop(place, roundsAt(place, places)), [place, places]);
  return <StopFinds p={p} catalog={catalog} stop={stop} />;
}

/** The rounds that pass by a tīrtha: a click opens each one at this stop. */
export function PlaceRounds({ t, place, places, onRound }: { t: T; place: Place; places: Place[]; onRound: (key: ParikramaKey, stop?: number) => void }) {
  const P = t.parikrama;
  const rounds = useMemo(() => roundsAt(place, places), [place, places]);
  if (!rounds.length) return null;
  return (
    <div className="place-rounds">
      {rounds.map(({ rule, n }) => {
        const [name] = P.list[rule.key];
        const day = n && rule.stops[n].day, last = rule.stops.length - 1;
        return (
          <button key={rule.key} className="btn ghost small" title={n === undefined ? P.openAll(name) : P.openAt(name)} onClick={() => onRound(rule.key, n)}>
            <Footprints size={14} /> <b>{name}</b> {n === undefined ? P.stops(last) : [day && P.day(day), n ? P.stop(n, last) : rule.moves ? P.startMoves : rule.days ? P.startDays : P.start].filter(Boolean).join(" · ")}
          </button>
        );
      })}
    </div>
  );
}
