// «Parikramā» (29-12-2026, Whisper: «go well under the section Dhama, under Tirthas and Deities»): the round of a holy place, as in the
// Śrī Vraja-maṇḍala Parikramā. Its stops in order, on the left; the path on the map; and the page of the stop that is chosen, with
// what the library says of it. The other tabs, as those of a theme: the talks, books and recordings about the whole place.
import { ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, Footprints, Play, Search } from "lucide-react";
import { AUDIOS_LIB, DocListItem, fileUrl, libUrl, PersonListItem, Place } from "../api";
import { audioKey, useAudioData } from "../audioData";
import { player } from "../audioPlayer";
import { inOrder, Match, matching } from "../catalog";
import { GOVARDHANA, isAbout, kmOf, marksIt, pointsOf, Stop, stopsOf } from "../parikramas";
import { FOUND } from "../themes";
import { ROOM, useBeside } from "./Beside";
import { Openers, useFoundRow } from "./FoundRow";
import type { Shower } from "./ItemPane";
import { PageHead } from "./PageHead";
import { RouteMap } from "./RouteMap";
import { Catalog, useCatalog, useExtracts, useInTexts, usePrepared } from "./useCatalog";

const TABS = ["route", ...FOUND] as const;
type Tab = (typeof TABS)[number];
/** how many rows of a list at a time, and of each kind under a stop */
const ROWS = 60;
const SOME = 6;
const NONE: Match[] = [];

interface Props extends Openers, Shower {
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
let was: Was = { tab: "route", stop: 0, rows: ROWS, tops: {}, picked: {} };

export function Parikrama(p: Props) {
  const { t, lang, docs, persons, places } = p;
  const P = t.parikrama;
  const rule = GOVARDHANA;
  const [at, setAt] = useState(was);
  const go = (next: Partial<Was>) => setAt((a) => (was = { ...a, ...next }));
  const path = useMemo(() => pointsOf(rule.path), [rule]);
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
        title={P.title}
        sub={P.list[rule.key]}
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
          <StopList t={t} lang={lang} stops={stops} on={at.stop} onPick={(stop) => go({ stop })}>
            {P.sum(rule.miles, kmOf(path).toLocaleString(lang, { maximumFractionDigits: 1 }))}
          </StopList>
          <RouteMap t={t} path={path} stops={stops} on={at.stop} onPick={(stop) => go({ stop })} credit={rule.credit} />
          <StopPage key={at.stop} p={p} catalog={catalog} stops={stops} stop={stops[at.stop]} onStop={(stop) => go({ stop })} />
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

/** what is said of a stop beside its name: how far it is, and what is not sure of it */
const saysOf = (P: Props["t"]["parikrama"], lang: string, s: Stop) =>
  [s.n === 0 ? P.start : s.off ? P.off : s.km !== undefined ? P.km(s.km.toLocaleString(lang, { maximumFractionDigits: 1, minimumFractionDigits: 1 })) : "", s.at && !s.point ? P.noPoint : s.about ? P.about : ""].filter(Boolean).join(" · ");

function StopList({ t, lang, stops, on, onPick, children }: { t: Props["t"]; lang: string; stops: Stop[]; on: number; onPick: (n: number) => void; children: ReactNode }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    box.current?.querySelector(".on")?.scrollIntoView({ block: "nearest" });
  }, [on]);
  return (
    <nav
      className="route-list"
      ref={box}
      onKeyDown={(e) => {
        const to = e.key === "ArrowDown" ? on + 1 : e.key === "ArrowUp" ? on - 1 : -1;
        if (!stops[to]) return;
        e.preventDefault();
        onPick(to);
        box.current?.querySelectorAll("button")[to]?.focus();
      }}
    >
      <p>{children}</p>
      {stops.map((s) => (
        <button key={s.n} className={s.n === on ? "on" : ""} aria-current={s.n === on} onClick={() => onPick(s.n)}>
          <b className={s.off ? "off" : ""}>{s.n || "★"}</b>
          <span>
            {s.name}
            <small>{saysOf(t.parikrama, lang, s)}</small>
          </span>
          {s.at?.hasPhoto && <img src={`${fileUrl("placephoto", s.at.id)}?v=${encodeURIComponent(s.at.modified)}`} alt="" loading="lazy" />}
        </button>
      ))}
    </nav>
  );
}

function StopPage({ p, catalog, stops, stop, onStop }: { p: Props; catalog: Catalog; stops: Stop[]; stop: Stop; onStop: (n: number) => void }) {
  const P = p.t.parikrama;
  const [before, after] = [stops[stop.n - 1], stops[stop.n + 1] ?? stops[0]];
  const says = saysOf(P, p.lang, stop);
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
    const all = inOrder(matching(catalog.items, stop.find, found?.texts ?? null), "best");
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
