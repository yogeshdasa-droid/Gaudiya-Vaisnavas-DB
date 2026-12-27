// «Written lectures» (27-12-2026): the list of Śrīla Gurudeva's written lectures stays beside the text that is read, by
// years and months, so one goes from a lecture to another without going back; without a lecture open, beside the list
// there is what was being read, the lectures of these days in other years and the years × months.
import { Fragment, ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { BookHeart, BookOpen, Check, ChevronsLeft, Mic, Search, X } from "lucide-react";
import { Hit, searchIn } from "../api";
import type { Term } from "../fold";
import { toMark } from "../find";
import { Lang, T } from "../i18n";
import { findLectures, groupsOf, Lecture, LECTURES, nearDay, ReadOnes, READ_PREF, yearsOf } from "../lectures";
import { usePersisted } from "../persisted";
import { usePref } from "../prefs";
import { NO_PLACES, Places, READING_PREF } from "../reading";
import { formatLecDate } from "./Anthology";
import { LectureGrid } from "./LectureGrid";
import { PageHead } from "./PageHead";

export type OpenLecture = (docId: number, ordinal?: number, terms?: Term[]) => void;
/** a month of the grid, to be shown in the list (`n` tells two requests apart) */
export interface LecturesAt {
  month: string;
  n: number;
}

const NONE: ReadOnes = {};
const locale = (lang: Lang) => (lang === "es" ? "es-ES" : "en-GB");
const monthName = (ym: string, lang: Lang) => new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1, 1).toLocaleDateString(locale(lang), { month: "long" });
/** «17 feb» */
const dayMonth = (date: string, lang: Lang) =>
  new Date(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8) || 1).toLocaleDateString(locale(lang), date.length === 10 ? { day: "numeric", month: "short" } : { month: "short" }).replace(".", "");
/** «1930–1977» → «1930–77», to fit */
const shortYear = (y: string) => y.replace(/^(\d{4})\D(?:\d\d)(\d\d)$/, "$1–$2");

const whenOf = (date: string, lang: Lang) => (date.length === 7 ? `${monthName(date, lang)} ${date.slice(0, 4)}` : date.length === 4 ? date : formatLecDate(date, lang));

// what was typed, the last lecture opened and the last month asked for, while the window is open: one comes back to the
// list as it was
const before: { typed: string; last: number | null; asked: number } = { typed: "", last: null, asked: 0 };

interface ListProps {
  t: T;
  lang: Lang;
  lectures: Lecture[];
  /** the texts of no year («Daily Quotes») */
  loose: { id: number; title: string }[];
  /** the text that is open */
  docId: number | null;
  at?: LecturesAt;
  onOpen: OpenLecture;
  /** fold the list away (only while a lecture is read) */
  onFold?: () => void;
}

export function LectureList({ t, lang, lectures, loose, docId, at, onOpen, onFold }: ListProps) {
  const L = t.lects;
  const years = useMemo(() => yearsOf(lectures), [lectures]);
  const [kept, setYear] = usePersisted("lecYear", "");
  const year = years.some((y) => y.year === kept) ? kept : (years.find((y) => y.year === "2001") ?? years[0])?.year;
  const [typed, setTyped] = useState(before.typed);
  useEffect(() => void (before.typed = typed), [typed]);
  const words = typed.trim();
  const [read] = usePref<ReadOnes>(READ_PREF, NONE);
  const [places] = usePref<Places>(READING_PREF, NO_PLACES);
  const box = useRef<HTMLDivElement>(null);

  // the lecture that is read: its year, and its line in sight
  const current = useMemo(() => lectures.find((l) => l.id === docId), [lectures, docId]);
  useEffect(() => {
    if (current) setYear(current.year);
  }, [current]); // eslint-disable-line react-hooks/exhaustive-deps
  const last = docId ?? before.last;
  useEffect(() => {
    before.last = last;
    // (not from the top on a year chosen by hand: only when its lecture is there)
    const row = last === null ? null : box.current?.querySelector<HTMLElement>(`[data-id="${last}"]`);
    if (row) inSight(box.current!, row);
    else box.current?.scrollTo({ top: 0 });
  }, [last, year, words]);
  // a month pressed in the grid
  useEffect(() => {
    if (!at || at.n === before.asked) return;
    before.asked = at.n;
    const there = lectures.find((l) => l.date.startsWith(at.month));
    if (!there) return;
    setTyped("");
    setYear(there.year);
    const h = window.setTimeout(() => {
      const head = box.current?.querySelector<HTMLElement>(`[data-group="${at.month}"], [data-group="${at.month.slice(0, 4)}"]`);
      if (head) box.current!.scrollTo({ top: head.offsetTop - 4, behavior: "smooth" });
    }, 60);
    return () => window.clearTimeout(h);
  }, [at]); // eslint-disable-line react-hooks/exhaustive-deps

  // what is typed: in the titles and dates at once, and inside the lectures a moment later
  const found = useMemo(() => (words ? findLectures(lectures, words) : null), [lectures, words]);
  const [inside, setInside] = useState<{ words: string; hits: Hit[]; terms: Term[] } | null>(null);
  useEffect(() => {
    if (words.length < 3) return setInside(null);
    let alive = true;
    const h = window.setTimeout(
      () =>
        searchIn(words, LECTURES, 200).then(
          (r) => alive && setInside({ words, hits: r.hits, terms: toMark(words, r.terms) }),
          () => alive && setInside({ words, hits: [], terms: [] }),
        ),
      300,
    );
    return () => {
      alive = false;
      window.clearTimeout(h);
    };
  }, [words]);
  // (each lecture once, at its best place; the ones already found by their title are above)
  const texts = useMemo(() => {
    if (!inside || !found) return [];
    const by = new Map(lectures.map((l) => [l.id, l]));
    const seen = new Set(found.map((l) => l.id));
    return inside.hits.flatMap((h) => {
      const l = by.get(h.docId);
      if (!l || seen.has(l.id)) return [];
      seen.add(l.id);
      return [{ l, h }];
    });
  }, [inside, found, lectures]);

  const row = (l: Lecture, day: string, more?: ReactNode, open = () => onOpen(l.id)) => {
    const p = places[l.id]?.p ?? 0;
    return (
      <button key={l.id} data-ctx="doc" data-id={l.id} className={`lec-row${l.id === docId ? " on" : ""}`} aria-current={l.id === docId || undefined} onClick={open} title={l.title}>
        <em>{day}</em>
        <span className="lec-name">
          {l.name}
          {more}
        </span>
        {p > 0.02 ? <small title={L.half}>{Math.round(p * 100)} %</small> : read[l.id] ? <Check size={13} aria-label={L.read} /> : null}
      </button>
    );
  };
  const ofYear = useMemo(() => lectures.filter((l) => l.year === year), [lectures, year]);
  const byYears = !!year && year.length > 4;

  return (
    <aside className="lec-list">
      <div className="lec-top">
        <div className="person-filter lec-find">
          <Search size={14} />
          <input value={typed} placeholder={L.find} title={L.findHint} spellCheck={false} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => e.key === "Escape" && typed && (e.stopPropagation(), setTyped(""))} />
          {typed && (
            <button className="icon-btn" title={t.close} onClick={() => setTyped("")}>
              <X size={13} />
            </button>
          )}
          {onFold && (
            <button className="icon-btn" title={L.hide} onClick={onFold}>
              <ChevronsLeft size={15} />
            </button>
          )}
        </div>
        {!words && (
          <div className="lec-years">
            {years.map((y) => (
              <button key={y.year} className={`${y.year === year ? "on" : ""}${y.year.length > 4 ? " two" : ""}`} onClick={() => setYear(y.year)} title={`${y.year} · ${L.count(y.n)}`}>
                {shortYear(y.year)}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className={`lec-rows${found || byYears ? " days" : ""}`} ref={box}>
        {found ? (
          <>
            <h4>{L.count(found.length)}</h4>
            {groupsOf(found, "year").map((g) => (
              <Fragment key={g.key}>
                <h5 data-group={g.key}>{g.key}</h5>
                {g.list.map((l) => row(l, l.date.length > 4 ? dayMonth(l.date, lang) : ""))}
              </Fragment>
            ))}
            {words.length >= 3 && <h4>{inside?.words === words ? L.inside(texts.length) : L.looking}</h4>}
            {inside?.words === words &&
              texts.map(({ l, h }) =>
                row(
                  l,
                  l.date.slice(0, 4),
                  <small className="snippet" dangerouslySetInnerHTML={{ __html: h.snippet }} />,
                  () => onOpen(l.id, h.ordinal, inside.terms),
                ),
              )}
          </>
        ) : (
          <>
            {year && (
              <h4>
                {year} · {L.count(ofYear.length)}
              </h4>
            )}
            {groupsOf(ofYear, byYears ? "year" : "month").map((g) => (
              <Fragment key={g.key}>
                <h5 data-group={g.key}>{byYears ? g.key : g.key ? monthName(g.key, lang) : L.noDay}</h5>
                {g.list.map((l) => row(l, byYears ? dayMonth(l.date, lang) : l.date.length === 10 ? String(+l.date.slice(8)) : ""))}
              </Fragment>
            ))}
            {loose.length > 0 && (
              <>
                <h5>{L.others}</h5>
                {loose.map((d) => (
                  <button key={d.id} data-ctx="doc" data-id={d.id} className={`lec-row${d.id === docId ? " on" : ""}`} onClick={() => onOpen(d.id)} title={d.title}>
                    <em>
                      <BookHeart size={13} />
                    </em>
                    <span className="lec-name">{d.title}</span>
                  </button>
                ))}
              </>
            )}
          </>
        )}
      </div>
    </aside>
  );
}

/** the line is brought to sight only if it is not: the list does not jump on going to the next one */
function inSight(box: HTMLElement, row: HTMLElement) {
  const a = box.getBoundingClientRect();
  const b = row.getBoundingClientRect();
  if (b.top < a.top + 30 || b.bottom > a.bottom - 60) box.scrollTop += b.top - a.top - a.height / 3;
}

interface HomeProps {
  t: T;
  lang: Lang;
  lectures: Lecture[];
  onOpen: OpenLecture;
  onMonth: (month: string) => void;
  /** the row of the parts of Hari-kathā, when they are not in the bar */
  tabs?: ReactNode;
}

/** beside the list, while no lecture is open */
export function LecturesHome({ t, lang, lectures, onOpen, onMonth, tabs }: HomeProps) {
  const L = t.lects;
  const [places] = usePref<Places>(READING_PREF, NO_PLACES);
  const going = useMemo(
    () =>
      lectures
        .flatMap((l) => (places[l.id] ? [{ l, p: places[l.id] }] : []))
        .sort((a, b) => b.p.t - a.p.t)
        .slice(0, 4),
    [lectures, places],
  );
  const now = new Date();
  const day = `${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const near = useMemo(() => nearDay(lectures, day, 3).slice(0, 8), [lectures, day]);
  const written = useMemo(() => lectures.map((l) => ({ doc: l.id, title: l.name, date: l.date, src: "lec" as const })), [lectures]);
  const line = (l: Lecture, end: string) => (
    <button key={l.id} className="lec-card" data-ctx="doc" data-id={l.id} onClick={() => onOpen(l.id)}>
      <BookOpen size={14} />
      <span>{l.name}</span>
      <em>{end}</em>
    </button>
  );
  return (
    <div className="lec-home">
      {tabs}
      <PageHead t={t} icon={Mic} title={t.lecturesGurudeva} sub={L.count(lectures.length)} help={L.help} />
      <div className="lec-home-body">
        {going.length > 0 && (
          <section>
            <h3>{L.going}</h3>
            {going.map(({ l, p }) => line(l, `${whenOf(l.date, lang)} · ${Math.round(p.p * 100)} %`))}
          </section>
        )}
        {near.length > 0 && (
          <section>
            <h3>{L.near}</h3>
            {near.map(({ l }) => line(l, formatLecDate(l.date, lang)))}
          </section>
        )}
        <section>
          <h3>{L.grid}</h3>
          <LectureGrid t={t} lang={lang} recs={[]} written={written} countWritten month="" year="" onMonth={onMonth} onYear={onMonth} onOpenDoc={onOpen} only={{ cell: L.count, hint: L.gridHint, year: L.yearHint }} />
        </section>
      </div>
    </div>
  );
}
