import { useMemo } from "react";
import { BookOpenText, CalendarDays, Clock, Database, Headphones, Library, MapPin, FileText, HardDrive, Sparkles, Star, Upload, UserRound, Users, X } from "lucide-react";
import { Bookmark, DocListItem, fileUrl, hueOf, isFavorite, PersonListItem, Place, SearchResult, Status } from "../api";
import { Lang, T } from "../i18n";
import { AnimatedNumber } from "./ui";
import { coverHidden, LotusDivider, LotusMandala, NoPhoto } from "./Logo";
import { Calendar } from "./Calendar";
import { TodayYears } from "./TodayYears";
import type { RailZone } from "./Rail";
import { moveId, useReorder } from "./reorder";
import { usePref } from "../prefs";
import { NO_PLACES, Places, READING_PREF } from "../reading";

const NO_ORDER: number[] = [];

/** «Recently opened»: a text (docId) or a record (personId) */
export interface RecentDoc {
  docId?: number;
  personId?: number;
  title: string;
  collection: string;
}

interface Props {
  t: T;
  lang: Lang;
  status: Status | null;
  facets: SearchResult["facets"];
  persons: PersonListItem[];
  recent: RecentDoc[];
  bookmarks: Bookmark[];
  onCollection: (name: string) => void;
  onPerson: (id: number) => void;
  onRecent: (r: RecentDoc) => void;
  onBookmark: (b: Bookmark) => void;
  onImportDefaults: () => void;
  /** changes when the data changes (the calendar is read again) */
  reload: number;
  places: Place[];
  onPlace: (id: number) => void;
  onCalendar: () => void;
  /** «Recently opened» emptied */
  onClearRecent: () => void;
  /** «Today, in other years»: the texts, to find the written lectures of this day */
  docs: DocListItem[];
  onOpenDoc: (docId: number, ordinal?: number) => void;
  onAudio: (rel: string) => void;
  /** a zone of the bar, from its door on this page */
  onZone: (z: RailZone) => void;
}

/** The size of the library: records, texts, original files, database (Panorama › Status). */
export function StatTiles({ t, lang, status }: { t: T; lang: Lang; status: Status | null }) {
  const stats = [
    { icon: Users, value: status?.persons ?? 0, label: t.statPersons },
    { icon: FileText, value: status?.docs ?? 0, label: t.statDocs },
    { icon: HardDrive, value: status?.filesMb ?? 0, label: t.statFiles, fmt: (n: number) => `${Math.round(n).toLocaleString(lang)} MB` },
    { icon: Database, value: (status?.dbSize ?? 0) / 1048576, label: t.statDb, fmt: (n: number) => `${Math.round(n).toLocaleString(lang)} MB` },
  ];
  return (
    <div className="stats">
      {stats.map((s, i) => (
        <div key={i} className="stat" style={{ animationDelay: `${i * 60}ms` }}>
          <s.icon size={18} />
          <strong>
            <AnimatedNumber value={s.value} format={s.fmt ?? ((n) => Math.round(n).toLocaleString(lang))} />
          </strong>
          <span>{s.label}</span>
        </div>
      ))}
    </div>
  );
}

/** a favourite's card (21-11-2026, Whisper): the name without «Śrīla» / «Śrī» before it and «Mahārāja» after it, so
 *  that it is not cut — «Śrīla Bhaktivedānta Svāmī Prabhupāda» → «Bhaktivedānta Svāmī Prabhupāda»; the record and the
 *  tooltip keep it whole. «Śrīmatī» stays (it is part of how she is called), and a name that would be left empty too. */
export function shortName(name: string): string {
  const s = name.replace(/^(?:Śrīla|Śrī|Sri|Srila)\s+/, "").replace(/\s+Mahārāja$/, "").trim();
  return s || name;
}

/** The same one all day, another one tomorrow. */
function ofTheDay<X>(list: X[]): X | null {
  if (!list.length) return null;
  const d = new Date();
  const day = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  return list[(day * 7919) % list.length];
}

/** «Seguir leyendo»: the texts that were left half read, the last ones first; each opens where it was left */
function GoOn({ t, docs, persons, onOpen }: { t: T; docs: DocListItem[]; persons: PersonListItem[]; onOpen: (docId: number) => void }) {
  const [places, setPlaces] = usePref<Places>(READING_PREF, NO_PLACES);
  const list = useMemo(() => {
    const byId = new Map(docs.map((d) => [d.id, d]));
    return Object.entries(places)
      .flatMap(([id, at]) => (byId.has(+id) ? [{ d: byId.get(+id)!, at }] : []))
      .sort((a, b) => b.at.t - a.at.t)
      .slice(0, 4);
  }, [places, docs]);
  if (!list.length) return null;
  const whose = (d: DocListItem) => persons.find((p) => p.id === d.personId)?.name ?? d.dir.split("/").pop() ?? "";
  return (
    <section>
      <h2>
        <BookOpenText size={14} /> {t.rd.goOn}
      </h2>
      <div className="go-on">
        {list.map(({ d, at }) => (
          <div key={d.id} className="go-on-card">
            <button className="go-on-open" data-ctx="doc" data-id={d.id} onClick={() => onOpen(d.id)} title={d.title}>
              <strong>{d.title}</strong>
              {whose(d) !== d.title && <span className="muted small">{whose(d)}</span>}
              <span className="go-on-read">
                <i>
                  <b style={{ width: `${Math.max(2, at.p * 100)}%` }} />
                </i>
                {Math.round(at.p * 100)} %
              </span>
            </button>
            <button
              className="icon-btn"
              title={t.rd.goOnForget}
              onClick={() => {
                const rest = { ...places };
                delete rest[d.id];
                setPlaces(rest);
              }}
            >
              <X size={13} />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Home({ t, lang, status, persons, recent, bookmarks, onPerson, onRecent, onBookmark, onImportDefaults, reload, places, onPlace, onCalendar, onClearRecent, docs, onOpenDoc, onAudio, onZone }: Props) {
  const empty = status !== null && status.docs === 0 && !status.busy;
  // something to discover each day: a record of the Guru Paramparā and a holy place
  const person = useMemo(() => ofTheDay([...persons].filter((p) => p.tree).sort((a, b) => a.id - b.id)), [persons]);
  const place = useMemo(() => ofTheDay([...places].filter((p) => p.about.trim()).sort((a, b) => a.id - b.id)), [places]);
  // the records marked with the star, to reach them at once
  // first in the order dragged by hand (kept with the data), the rest by generation in the Guru Paramparā
  // (how many gurus above: Mahāprabhu before the Gosvāmīs… Prabhupāda last), then by name
  const [favOrder, setFavOrder] = usePref("favOrder", NO_ORDER);
  const favorites = useMemo(() => {
    const byId = new Map(persons.map((p) => [p.id, p]));
    const depth = (p: PersonListItem) => {
      let n = 0;
      for (let q = p.tree?.parent ?? null; q !== null && n < 200; q = byId.get(q)?.tree?.parent ?? null) n++;
      return p.tree ? n : 1e6;
    };
    const hand = (id: number) => (favOrder.includes(id) ? favOrder.indexOf(id) : 1e9);
    return persons
      .filter(isFavorite)
      .map((p) => ({ p, d: depth(p) }))
      .sort((a, b) => hand(a.p.id) - hand(b.p.id) || a.d - b.d || a.p.name.localeCompare(b.p.name))
      .map((x) => x.p);
  }, [persons, favOrder]);
  const favDrag = useReorder("fav", (from, onto) => {
    setFavOrder(moveId(favorites.map((f) => f.id), from, onto));
  });
  // (what is half read is in «Seguir leyendo»)
  const [halfRead] = usePref<Places>(READING_PREF, NO_PLACES);
  const lately = recent.filter((r) => !r.docId || !halfRead[r.docId]).slice(0, 6);
  const firstLine = (s: string) => {
    const one = s.split("\n")[0].trim();
    return one.length > 220 ? one.slice(0, 220).replace(/\s+\S*$/, "") + "…" : one;
  };
  return (
    <div className="home">
      <div className="home-inner">
        <header className="hero">
          <div className="hero-icon hero-lotus">
            <LotusMandala rays={false} />
          </div>
          <div>
            <h1 className="hero-title">{t.welcome}</h1>
            <p>{t.tagline}</p>
            {/* the Paramparā Tree, Timeline and Panorama buttons went to the bar (Whisper, 17-11-2026) */}
          </div>
        </header>
        {/* today, and going on with what was being read: first of all (24-12-2026) */}
        {!empty && <Calendar t={t} lang={lang} reload={reload} onPerson={onPerson} onOpen={onCalendar} />}
        <GoOn t={t} docs={docs} persons={persons} onOpen={(id) => onOpenDoc(id)} />
        {lately.length > 0 && (
          <section className="home-recent">
            <h2>
              <Clock size={14} /> {t.recent}
              <button className="link-btn small home-clear" onClick={onClearRecent} title={t.recentClearHint}>
                {t.recentClear}
              </button>
            </h2>
            <div className="mini-list">
              {lately.map((r) =>
                r.personId ? (
                  <button key={`p${r.personId}`} data-ctx="person" data-id={r.personId} onClick={() => onRecent(r)} title={r.title}>
                    <UserRound size={13} />
                    <span>{persons.find((p) => p.id === r.personId)?.name ?? r.title}</span>
                  </button>
                ) : (
                  <button key={`d${r.docId}`} onClick={() => onRecent(r)} title={`${r.title}\n${r.collection}`} style={{ "--h": hueOf(r.collection) } as React.CSSProperties}>
                    <i className="dot" />
                    <span>{r.title}</span>
                    <em>{r.collection}</em>
                  </button>
                ),
              )}
            </div>
          </section>
        )}

        {empty && (
          <div className="empty-state">
            <Upload size={34} />
            <h2>{t.emptyTitle}</h2>
            <p>{t.emptyText}</p>
            <button className="btn" onClick={onImportDefaults}>
              <Upload size={15} /> {t.importDefaults}
            </button>
          </div>
        )}

        {favorites.length > 0 && (
          <section>
            <h2>
              <Star size={14} /> {t.favorites}
            </h2>
            <div className="fav-grid">
              {favorites.map((f) => (
                <button
                  key={f.id}
                  className={`fav-card ${favDrag.cls(f.id)}`}
                  data-ctx="person"
                  data-id={f.id}
                  onClick={favDrag.click(() => onPerson(f.id))}
                  title={(f.aka ? `${f.name}\n${f.aka}` : f.name) + "\n" + t.dragFavHint}
                  {...favDrag.item(f.id)}
                >
                  <span className="fav-photo">
                    {f.hasPhoto ? (
                      <img src={fileUrl("photo", f.id)} alt="" loading="lazy" />
                    ) : f.coverDoc && !coverHidden.has(f.id) ? (
                      <img src={fileUrl("cover", f.coverDoc)} alt="" loading="lazy" />
                    ) : (
                      <NoPhoto name={f.name} />
                    )}
                  </span>
                  <span className="fav-name">{shortName(f.name)}</span>
                </button>
              ))}
            </div>
          </section>
        )}


        {(person || place) && (
          <section>
            <h2>
              <Sparkles size={14} /> {t.ofTheDay}
            </h2>
            <div className="of-day">
              {person && (
                <button className="of-day-card" data-ctx="person" data-id={person.id} onClick={() => onPerson(person.id)}>
                  <span className="pc-cover">
                    {person.hasPhoto ? (
                      <img src={fileUrl("photo", person.id)} alt="" loading="lazy" />
                    ) : person.coverDoc && !coverHidden.has(person.id) ? (
                      <img src={fileUrl("cover", person.coverDoc)} alt="" loading="lazy" />
                    ) : (
                      <NoPhoto name={person.name} />
                    )}
                  </span>
                  <span className="of-day-text">
                    <em>{t.personOfDay}</em>
                    <strong>{person.name}</strong>
                    {person.aka && <span className="muted small">{person.aka}</span>}
                  </span>
                </button>
              )}
              {place && (
                <button className="of-day-card" onClick={() => onPlace(place.id)}>
                  <span className="pc-cover place">
                    {place.hasPhoto ? <img src={`${fileUrl("placephoto", place.id)}?v=${encodeURIComponent(place.modified)}`} alt="" loading="lazy" /> : <MapPin size={22} />}
                  </span>
                  <span className="of-day-text">
                    <em>{t.placeOfDay}</em>
                    <strong>{place.name}</strong>
                    {place.region && <span className="muted small">{place.region}</span>}
                    <span className="small">{firstLine(place.about)}</span>
                  </span>
                </button>
              )}
            </div>
          </section>
        )}

        {!empty && <TodayYears t={t} lang={lang} docs={docs} reload={reload} onPerson={onPerson} onOpenDoc={onOpenDoc} onAudio={onAudio} />}


        <LotusDivider />
        <div className="home-cols">
          {bookmarks.length > 0 && (
            <section>
              <h2>
                <Star size={14} /> {t.recentBookmarks}
              </h2>
              <div className="mini-list">
                {bookmarks.slice(0, 8).map((b) => (
                  <button key={b.id} onClick={() => onBookmark(b)} disabled={!b.docId}>
                    <Star size={12} />
                    <span>{b.colour ? `«${b.quote.replace(/\s+/g, " ")}»` : b.title}</span>
                    <em>{b.note || (b.colour ? b.title : "")}</em>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* the five zones of the bar as doors (21-11-2026), each with what it holds */}
        {!empty && (
          <div className="zone-doors">
            {(
              [
                ["people", Users, persons.length.toLocaleString(lang), t.zoneDoorPeople],
                ["dhama", MapPin, places.length.toLocaleString(lang), t.zoneDoorDhama],
                ["time", CalendarDays, new Date().toLocaleDateString(lang, { day: "numeric", month: "long" }), t.zoneDoorTime],
                ["katha", Headphones, "", t.zoneDoorKatha],
                ["library", Library, (status?.docs ?? docs.length).toLocaleString(lang), t.zoneDoorLibrary],
              ] as [RailZone, typeof Users, string, string][]
            ).map(([z, I, n, hint]) => (
              <button key={z} className="zone-door" onClick={() => onZone(z)} title={hint}>
                <I size={20} />
                <span className="zone-door-name">{t.railZone[z]}</span>
                {n && <span className="zone-door-n">{n}</span>}
                <span className="zone-door-hint">{hint}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
