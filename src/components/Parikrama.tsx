// «Parikramā» (29-12-2026, Whisper: «go well under the section Dhama, under Tirthas and Deities»): the round of a holy place, as in the
// Śrī Vraja-maṇḍala Parikramā. Its stops in order, on the left; the path on the map; and the page of the stop that is chosen, with
// what the library says of it. The other tabs, as those of a theme: the talks, books and recordings about the whole place.
import { ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, Footprints, Play, Search } from "lucide-react";
import { AUDIOS_LIB, DocListItem, fileUrl, libUrl, PersonListItem, Place } from "../api";
import { audioKey, useAudioData } from "../audioData";
import { player } from "../audioPlayer";
import { inOrder, Match } from "../catalog";
import { DayRule, isAbout, kmOf, marksIt, matchesOf, PARIKRAMAS, ParikramaKey, ParikramaRule, pathsOf, Stop, stopsOf } from "../parikramas";
import { FOUND } from "../themes";
import { ROOM, useBeside } from "./Beside";
import { Openers, useFoundRow } from "./FoundRow";
import type { Shower } from "./ItemPane";
import { PageHead } from "./PageHead";
import { Fit, RouteMap } from "./RouteMap";
import { Catalog, useCatalog, useExtracts, useInTexts, usePrepared } from "./useCatalog";

const TABS = ["route", ...FOUND] as const;
type Tab = (typeof TABS)[number];
/** how many rows of a list at a time, and of each kind under a stop */
const ROWS = 60;
const SOME = 6;
const NONE: Match[] = [];

interface Props extends Openers, Shower {
  /** the round that is open (none: all of them) */
  at?: ParikramaKey;
  onAt: (key?: ParikramaKey) => void;
  /** how wide the page is */
  room: number;
  docs: DocListItem[];
  persons: PersonListItem[];
  places: Place[];
  /** the page of a tīrtha, with something more at its end */
  placePage: (place: Place, more: ReactNode) => ReactNode;
  /** «Advanced search» with these words */
  onFind: (words: string) => void;
}

// back from what was opened, everything is as it was
interface Was {
  tab: Tab;
  stop: number;
  rows: number;
  tops: Partial<Record<Tab, number>>;
  picked: Partial<Record<Tab, string>>;
}
const seen = new Map<ParikramaKey, Was>();

export function Parikrama(p: Props) {
  const rule = PARIKRAMAS.find((r) => r.key === p.at);
  return rule ? <Round key={rule.key} p={p} rule={rule} /> : <Rounds {...p} />;
}

/** a length: what is walked in a moment, in metres */
const lengthOf = (km: number, lang: string) => (km < 2 ? `${Math.round(km * 100) * 10} m` : `${km.toLocaleString(lang, { maximumFractionDigits: 1 })} km`);

const sum = (l: number[]) => l.reduce((a, b) => a + b, 0);

/** all of them, as cards */
function Rounds({ t, lang, places, onAt }: Props) {
  const P = t.parikrama;
  return (
    <div className="verses-page parikrama-home">
      <PageHead t={t} icon={Footprints} title={P.title} sub={P.sub} help={P.help} />
      {(["short", "long"] as const).map((g) => {
        const own = PARIKRAMAS.filter((r) => r.group === g);
        return own.length ? (
          <section key={g} className="theme-group">
            <h2>
              {P.groups[g][0]} <small>{P.groups[g][1]}</small>
            </h2>
            <div className="theme-cards">
              {own.map((r) => {
                const cover = places.find((x) => x.name === r.cover && x.hasPhoto);
                return (
                  <button key={r.key} className="theme-card route-card" onClick={() => onAt(r.key)}>
                    {cover && <img src={photoOf(cover)} alt="" />}
                    <b>{P.list[r.key][0]}</b>
                    <span>{P.list[r.key][1]}</span>
                    <em>
                      {[r.days && P.days(r.days.length), P.stops(r.stops.length - 1), lengthOf(sum(pathsOf(r).map(kmOf)), lang)].filter(Boolean).join(" · ")}
                    </em>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null;
      })}
    </div>
  );
}

function Round({ p, rule }: { p: Props; rule: ParikramaRule }) {
  const { t, lang, docs, persons, places } = p;
  const P = t.parikrama;
  const [name, what] = P.list[rule.key];
  const [at, setAt] = useState<Was>(() => seen.get(rule.key) ?? { tab: "route", stop: 0, rows: ROWS, tops: {}, picked: {} });
  const go = (next: Partial<Was>) => setAt((a) => ({ ...a, ...next }));
  useEffect(() => void seen.set(rule.key, at), [rule, at]);
  const paths = useMemo(() => pathsOf(rule), [rule]);
  /** how long each day is, and all of it */
  const kms = useMemo(() => paths.map(kmOf), [paths]);
  const long = sum(kms);
  // (a day chosen by its name: the map shows all its path)
  const [fit, setFit] = useState<Fit | null>(null);
  const stops = useMemo(() => stopsOf(rule, places), [rule, places]);
  const catalog = useCatalog({ t, lang, docs, persons, places });

  // ---- what there is about all of it (what was recorded on a parikramā, before)
  const about = useMemo(() => {
    const all = catalog.items.filter((x) => isAbout(rule, x)).map((item): Match => ({ item, named: true }));
    const walked = (m: Match) => Number(m.item.type === "parikrama");
    return Object.fromEntries(FOUND.map((k) => [k, inOrder(all.filter((m) => m.item.kind === k), "title").sort((a, b) => walked(b) - walked(a))])) as Record<(typeof FOUND)[number], Match[]>;
  }, [rule, catalog]);
  const found = at.tab === "route" ? NONE : about[at.tab];
  const beside = p.room >= ROOM && at.tab !== "route";
  const { rows, pane, whole } = useBeside(p, catalog, found, beside, at.picked[at.tab], (key) => go({ picked: { ...at.picked, [at.tab]: key } }));

  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (at.tab !== "route" && catalog.ready) list.current?.scrollTo({ top: at.tops[at.tab] ?? 0 });
  }, [at.tab, catalog.ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const words = at.tab === "route" ? stops[at.stop].find : rule.words;
  return (
    <div className="find-page theme-page parikrama-page">
      <PageHead
        t={t}
        icon={Footprints}
        title={
          <span className="verse-crumbs">
            <button onClick={() => p.onAt()}>{P.title}</button>
            <ChevronRight size={15} />
            <span>{name}</span>
          </span>
        }
        sub={what}
        help={P.help}
        actions={
          <>
            {beside && whole && (
              <button className="btn ghost" title={t.themes.whole} onClick={whole}>
                <ExternalLink size={15} />
              </button>
            )}
            <button className="btn ghost" title={P.moreHint} onClick={() => p.onFind(words)}>
              <Search size={15} />
            </button>
          </>
        }
      />
      <div className="find-tabs res-tabs" role="tablist">
        {TABS.map((k) => {
          const n = k === "route" ? rule.stops.length - 1 : about[k].length;
          return !n && catalog.ready ? null : (
            <button key={k} role="tab" aria-selected={at.tab === k} className={at.tab === k ? "on" : ""} onClick={() => go({ tab: k, rows: ROWS })}>
              {k === "route" ? P.route : t.themes.tabs[k]}
              {n > 0 && <span className="n">{n.toLocaleString(lang)}</span>}
            </button>
          );
        })}
      </div>
      {at.tab === "route" ? (
        <div className="route-body">
          <StopList t={t} lang={lang} rule={rule} kms={kms} stops={stops} on={at.stop} onPick={(stop) => go({ stop })} onDay={(day, stop) => (go({ stop }), setFit({ day }))} onRound={p.onAt}>
            {rule.source}. {rule.days ? P.sumDays(lengthOf(long, lang)) : P.sum(rule.miles, lengthOf(long, lang))}
          </StopList>
          <RouteMap t={t} paths={paths} stops={stops} on={at.stop} fit={fit} onPick={(stop) => go({ stop })} credit={rule.credit} />
          <StopPage key={at.stop} p={p} catalog={catalog} long={long} rule={rule} stops={stops} stop={stops[at.stop]} onStop={(stop) => go({ stop })} />
        </div>
      ) : (
        <div className={`find-body ${beside ? "with-pane" : ""}`}>
          <div
            key={at.tab}
            className="find-list"
            ref={list}
            onScroll={(e) => {
              const el = e.currentTarget;
              at.tops[at.tab] = el.scrollTop;
              if (el.scrollHeight - el.scrollTop - el.clientHeight < 900 && at.rows < found.length) go({ rows: at.rows + ROWS });
            }}
          >
            <div className="theme-found">{found.slice(0, at.rows).map((m) => rows.row(m))}</div>
          </div>
          {beside && catalog.ready && (
            <div className="theme-pane" key={`beside-${at.tab}`}>
              {pane}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const photoOf = (place: Place) => `${fileUrl("placephoto", place.id)}?v=${encodeURIComponent(place.modified)}`;

/** how far a stop is along a path that is so long */
const farOf = (P: Props["t"]["parikrama"], lang: string, km: number, long: number) => (long < 2 ? P.metres(Math.round(km * 100) * 10) : P.km(km.toLocaleString(lang, { maximumFractionDigits: 1, minimumFractionDigits: 1 })));

/** what is said of a stop beside its name: how far it is, and what is not sure of it */
const saysOf = (P: Props["t"]["parikrama"], lang: string, s: Stop, long: number, rule: ParikramaRule) =>
  [s.n === 0 ? (rule.moves ? P.startMoves : rule.days ? P.startDays : P.start) : s.off ? P.off : s.km !== undefined ? farOf(P, lang, s.km, long) : "", s.at && !s.point ? P.noPoint : s.about ? P.about : ""].filter(Boolean).join(" · ");

/** what is said of a day under its name: how long it is, its date and how one went */
const daySays = (P: Props["t"]["parikrama"], lang: string, d: DayRule, km: number) =>
  [lengthOf(km, lang), d.date && new Date(`${d.date}T12:00`).toLocaleDateString(lang, { day: "numeric", month: "long" }), d.bus && P.bus, d.says].filter(Boolean).join(" · ");

interface ListProps {
  t: Props["t"];
  lang: string;
  rule: ParikramaRule;
  /** how long the path of each day is */
  kms: number[];
  stops: Stop[];
  on: number;
  onPick: (n: number) => void;
  /** a day chosen by its name, and its first stop */
  onDay: (day: number, n: number) => void;
  /** the short round that is done one day */
  onRound: (key: ParikramaKey) => void;
  children: ReactNode;
}

function StopList({ t, lang, rule, kms, stops, on, onPick, onDay, onRound, children }: ListProps) {
  const P = t.parikrama;
  const long = sum(kms);
  /** the stops of each day (each with its own name over them, that does not go past the last of them) */
  const days = useMemo(() => {
    const l: Stop[][] = [];
    for (const s of stops) if (l.length && l[l.length - 1][0].day === s.day) l[l.length - 1].push(s);
      else l.push([s]);
    return l;
  }, [stops]);
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    box.current?.querySelector(".on")?.scrollIntoView({ block: "nearest" });
  }, [on]);
  return (
    <nav
      className={`route-list ${rule.days ? "of-days" : ""}`}
      ref={box}
      onKeyDown={(e) => {
        const to = e.key === "ArrowDown" ? on + 1 : e.key === "ArrowUp" ? on - 1 : -1;
        if (!stops[to]) return;
        e.preventDefault();
        onPick(to);
        box.current?.querySelector<HTMLElement>(`[data-n="${to}"]`)?.focus();
      }}
    >
      <p>{children}</p>
      {days.map((own) => {
        const { n: first, day } = own[0];
        const d = day ? rule.days?.[day - 1] : undefined;
        return (
          <div key={first}>
            {d && day && (
              <button
                className="route-day"
                title={P.dayHint}
                onClick={(e) => {
                  onDay(day, first);
                  e.currentTarget.parentElement!.scrollIntoView();
                }}
              >
                <strong>{P.day(day)}</strong> {d.name}
                <small>{daySays(P, lang, d, kms[day - 1])}</small>
              </button>
            )}
            {d?.round && (
              <button className="route-round" onClick={() => onRound(d.round!)}>
                <Footprints size={14} /> {P.seeRound(P.list[d.round][0])}
              </button>
            )}
            {own.map((s) => (
              <button key={s.n} data-n={s.n} className={s.n === on ? "on" : ""} aria-current={s.n === on} onClick={() => onPick(s.n)}>
                <b className={s.off ? "off" : ""}>{s.n || "★"}</b>
                <span>
                  {s.name}
                  <small>{saysOf(P, lang, s, long, rule)}</small>
                </span>
                {s.at?.hasPhoto && <img src={photoOf(s.at)} alt="" loading="lazy" />}
              </button>
            ))}
          </div>
        );
      })}
    </nav>
  );
}

function StopPage({ p, catalog, long, rule, stops, stop, onStop }: { p: Props; catalog: Catalog; long: number; rule: ParikramaRule; stops: Stop[]; stop: Stop; onStop: (n: number) => void }) {
  const P = p.t.parikrama;
  const [before, after] = [stops[stop.n - 1], stops[stop.n + 1] ?? stops[0]];
  const says = [stop.day && P.day(stop.day), saysOf(P, p.lang, stop, long, rule)].filter(Boolean).join(" · ");
  const finds = <StopFinds p={p} catalog={catalog} stop={stop} />;
  return (
    <div className="stop-page">
      <div className="stop-bar">
        <button className="btn ghost" disabled={!before} title={before && `${P.before}: ${before.name}`} onClick={() => onStop(before.n)}>
          <ChevronLeft size={16} />
        </button>
        <span>
          {stop.n > 0 && <b>{P.stop(stop.n, stops.length - 1)}</b>} {says}
        </span>
        <button className="btn ghost" title={`${after.n ? P.after : P.back}: ${after.name}`} onClick={() => onStop(after.n)}>
          <ChevronRight size={16} />
        </button>
      </div>
      {stop.at ? (
        p.placePage(stop.at, finds)
      ) : (
        <div className="stop-none">
          <h1>{stop.name}</h1>
          <p className="muted">{P.noPage}</p>
          {finds}
        </div>
      )}
    </div>
  );
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** What the library says of a stop: the minutes marked in the recordings, and a few of each kind of thing that names it. */
function StopFinds({ p, catalog, stop }: { p: Props; catalog: Catalog; stop: Stop }) {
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
