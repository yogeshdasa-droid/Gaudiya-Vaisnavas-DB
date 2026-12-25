// «Hoy» on Home (25-12-2026, Whisper: «a richer Hoy»): the vaiṣṇava of the day — whose appearance or disappearance it is by
// the calendar or, if it is nobody's, one of the Guru Paramparā —, Śrīla Gurudeva's talks that name them, a verse of their
// texts (or one of the most quoted in the library) and their holy place. All of it is of the same person when there is any.
import { ReactNode, useEffect, useMemo, useState } from "react";
import { BookOpen, ChevronRight, Headphones, MapPin, Quote } from "lucide-react";
import { api, CalEvent, DocListItem, fileUrl, Person, PersonListItem, Place, VerseHit } from "../api";
import { Lang, T } from "../i18n";
import { plainText } from "../markdown";
import { placesOfPerson } from "../places";
import type { Term } from "../fold";
import type { VerseKey } from "../verseRefs";
import { inTheirs, usePreparing } from "./useVerses";
import { useAudioData } from "../audioData";
import { formatLecDate } from "./Anthology";
import { coverHidden, NoPhoto } from "./Logo";
import { namesOf, NO_TALKS, TalkRows, Talks, talksAbout } from "./Talks";
import { VerseCard } from "./VerseCard";

const today = () => {
  const d = new Date();
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
};
/** The same one all day, another one tomorrow. */
function ofTheDay<X extends { id: number }>(list: X[]): X | null {
  return list.length ? [...list].sort((a, b) => a.id - b.id)[(today() * 7919) % list.length] : null;
}
/** the first lines of a text, cut at a word */
function begin(text: string, max: number): string {
  const s = plainText(text);
  return s.length <= max ? s : s.slice(0, max).replace(/\s+\S*$/, "") + "…";
}

/** how many of the talks are seen, and how many written lectures are looked at to find them */
const TALKS = 3;
const LOOK_AT = 60;
/** found once for the session: Home is opened many times a day */
const kept = new Map<string, Talks>();

interface Props {
  t: T;
  lang: Lang;
  persons: PersonListItem[];
  places: Place[];
  docs: DocListItem[];
  /** changes when the data changes */
  reload: number;
  onPerson: (id: number) => void;
  onPlace: (id: number) => void;
  onVerse: (v: VerseKey) => void;
  onOpenDoc: (docId: number, ordinal?: number, terms?: Term[]) => void;
  onAudio: (rel: string) => void;
}

export function Today({ t, lang, persons, places, docs, reload, onPerson, onPlace, onVerse, onOpenDoc, onAudio }: Props) {
  const D = t.day;
  // whose day it is (undefined: not known yet)
  const [event, setEvent] = useState<CalEvent | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    api.upcoming(new Date(), 1).then(
      ([day]) => {
        const all = (day?.events ?? []).filter((e) => e.personId !== null && (e.kind === "appearance" || e.kind === "disappearance"));
        if (alive) setEvent(all.find((e) => e.hasPhoto) ?? all[0] ?? null);
      },
      () => alive && setEvent(null),
    );
    return () => void (alive = false);
  }, [reload]);
  const who = useMemo(() => {
    if (event === undefined) return null;
    return persons.find((p) => p.id === event?.personId) ?? ofTheDay(persons.filter((p) => p.tree && (p.hasPhoto || p.docs > 0)));
  }, [event, persons]);
  const id = who?.id ?? null;

  const [person, setPerson] = useState<Person | null>(null);
  const [verse, setVerse] = useState<{ verse: VerseHit; theirs: boolean } | null>(null);
  // (the base of verses may still be on its way: when it is ready, the verse comes)
  const preparing = usePreparing();
  useEffect(() => {
    setPerson((p) => (p?.id === id ? p : null));
    if (id === null) return;
    let alive = true;
    api.getPerson(id).then((p) => alive && setPerson(p), () => {});
    return () => void (alive = false);
  }, [id, reload]);
  useEffect(() => {
    if (id === null || preparing) return;
    let alive = true;
    api.verseOfDay(id, today()).then((v) => alive && setVerse(v), () => {});
    return () => void (alive = false);
  }, [id, reload, preparing]);

  // their talks: a moment later, so as not to hold up the first screen
  const links = useAudioData();
  const [talks, setTalks] = useState<Talks | null>(null);
  const name = who?.name ?? "";
  const aka = who?.aka ?? "";
  useEffect(() => {
    const names = namesOf(name, aka);
    if (!names.length || !docs.length) return;
    const key = `${names.join()}|${docs.length}`;
    if (kept.has(key)) return setTalks(kept.get(key)!);
    let alive = true;
    setTalks(null);
    const h = window.setTimeout(() => {
      talksAbout(names, docs, links, LOOK_AT).then(
        (r) => {
          kept.set(key, r);
          if (alive) setTalks(r);
        },
        () => alive && setTalks(NO_TALKS),
      );
    }, 400);
    return () => {
      alive = false;
      window.clearTimeout(h);
    };
  }, [name, aka, docs, links]);
  // one of each lecture (its parts and copies are in its page)
  const recs = useMemo(() => {
    const seen = new Set<string>();
    return [...(talks?.title ?? []), ...(talks?.speech ?? [])]
      .filter(({ r }) => {
        const k = r.date ? `${r.date} ${r.place}` : r.title || r.name;
        return !seen.has(k) && !!seen.add(k);
      })
      .slice(0, TALKS);
  }, [talks]);
  const written = recs.length ? [] : (talks?.written ?? []).slice(0, TALKS);

  const theirs = useMemo(() => {
    const list = person ? placesOfPerson(person.id, person.place, places).map((x) => x.place) : [];
    const worth = (p: Place) => (p.hasPhoto ? 0 : 1) + (p.about.trim() ? 0 : 1);
    return list.sort((a, b) => worth(a) - worth(b));
  }, [person, places]);
  const place = theirs[0] ?? ofTheDay(places.filter((p) => p.about.trim()));

  if (!who) return null;
  const say = person?.notes ?? "";
  return (
    <section className="today">
      <div className="today-who">
        <button className="today-person" data-ctx="person" data-id={who.id} onClick={() => onPerson(who.id)}>
          <span className="today-photo">
            {who.hasPhoto ? (
              <img src={fileUrl("photo", who.id)} alt="" />
            ) : who.coverDoc && !coverHidden.has(who.id) ? (
              <img src={fileUrl("cover", who.coverDoc)} alt="" />
            ) : (
              <NoPhoto name={who.name} />
            )}
          </span>
          <span className="today-text">
            <em>{!event ? D.person : event.kind === "appearance" ? D.appearance : D.disappearance}</em>
            <strong>{who.name}</strong>
            {who.aka && <span className="muted small today-aka">{who.aka}</span>}
            {say.trim() && <span className="today-notes">{begin(say, 420)}</span>}
            <span className="today-more">
              {D.more} <ChevronRight size={13} />
            </span>
          </span>
        </button>
        <Part icon={<Headphones size={14} />} name={D.talks}>
          {!talks ? (
            <p className="muted small">{D.looking}</p>
          ) : recs.length ? (
            <TalkRows t={t} lang={lang} list={recs} onAudio={onAudio} onOpenDoc={onOpenDoc} />
          ) : written.length ? (
            written.map(({ lec, times }) => (
              <button key={`${lec.doc}:${lec.ord}`} className="res-rec" onClick={() => onOpenDoc(lec.doc, lec.ord)}>
                <span>
                  <BookOpen size={12} /> {lec.title}
                </span>
                <em>{[formatLecDate(lec.date, lang), t.personAudios.times(times)].join(" · ")}</em>
              </button>
            ))
          ) : (
            <p className="muted small">{D.noTalks}</p>
          )}
        </Part>
      </div>
      <div className="today-side">
        {verse && (
          <Part icon={<Quote size={14} />} name={verse.theirs ? D.theirVerse : D.verse}>
            <VerseCard t={t} v={inTheirs(verse.verse, lang)} compact brief onVerse={onVerse} onOpenDoc={onOpenDoc} />
          </Part>
        )}
        {place && (
          <Part icon={<MapPin size={14} />} name={theirs.length > 1 ? D.theirPlaces : theirs.length ? D.theirPlace : D.place}>
            <button className="today-place" onClick={() => onPlace(place.id)}>
              {place.hasPhoto && <img src={`${fileUrl("placephoto", place.id)}?v=${encodeURIComponent(place.modified)}`} alt="" loading="lazy" />}
              <span className="today-text">
                <strong>{place.name}</strong>
                {place.region && <span className="muted small">{place.region}</span>}
                {place.about.trim() && <span className="small">{begin(place.about.split("\n").find((l) => l.trim()) ?? "", 170)}</span>}
              </span>
            </button>
            {theirs.length > 1 && (
              <div className="res-chips">
                {theirs.slice(1, 5).map((p) => (
                  <button key={p.id} className="pick" onClick={() => onPlace(p.id)}>
                    {p.name}
                  </button>
                ))}
              </div>
            )}
          </Part>
        )}
      </div>
    </section>
  );
}

function Part({ icon, name, children }: { icon: ReactNode; name: string; children: ReactNode }) {
  return (
    <div className="today-part">
      <h3>
        {icon} {name}
      </h3>
      {children}
    </div>
  );
}
