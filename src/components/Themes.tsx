// «Temas» (28-12-2026, Whisper: «I propose the themes…»): the chapters of the Śrī Ślokāmṛtam and of the Gauḍīya Kaṇṭhahāra put
// together under sambandha, abhidheya and prayojana (themes.ts). On the first page, all of them, with a box that finds a topic of
// the two books; on the page of one, its verses one after another beside their index, and what the library has about it.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, ExternalLink, Layers, Search, WholeWord, X } from "lucide-react";
import { api, DocListItem, PersonListItem, Place, SetItem, SetSection, Topics, VerseSet } from "../api";
import type { Match } from "../catalog";
import { renderMarkdown } from "../markdown";
import { usePersisted } from "../persisted";
import { letterSize } from "../reading";
import { aboutTheme, findTopics, GROUPS, indexOf, Piece, piecesOf, Quotes, refsIn, songsOf, Spot, spotKey, Theme, ThemeKey, THEMES, Topic, versesIn } from "../themes";
import type { VersesAt } from "../verseRefs";
import { numbered, SetAt } from "../verseSets";
import { Openers, useFoundRow } from "./FoundRow";
import { ItemPane, Shower, SongPane } from "./ItemPane";
import { PageHead } from "./PageHead";
import { useSongPicker } from "./SongAudio";
import { useSongs } from "./Songs";
import { useCatalog } from "./useCatalog";
import { Row, SetVerse, useVerseSets } from "./VerseSets";

const TABS = ["verses", "document", "book", "song", "audio", "video"] as const;
type Tab = (typeof TABS)[number];
/** how many rows at a time */
const ROWS = 60;
/** with this room, what is chosen in a list is seen beside it; with less, it opens on its page */
const ROOM = 980;

/** a theme, and a place in it to begin at */
export interface ThemeAt {
  theme: ThemeKey;
  spot?: Spot;
}
interface Props extends Openers, Shower {
  /** how wide the page is */
  room: number;
  docs: DocListItem[];
  persons: PersonListItem[];
  places: Place[];
  at?: ThemeAt;
  onAt: (at?: ThemeAt) => void;
  /** a place of «Versos» */
  onVerses: (at?: VersesAt) => void;
  /** «Advanced search» with these words */
  onFind: (words: string) => void;
}

// back from what was opened, everything is as it was: the first page, and each theme (opened from the first page, it begins again)
let home = { typed: "", top: 0 };
interface Seen {
  tab: Tab;
  /** how far down each of its lists is */
  tops: Partial<Record<Tab, number>>;
  rows: number;
  /** what is seen beside each list (none: the first one) */
  picked: Partial<Record<Tab, string>>;
}
const seen = new Map<ThemeKey, Seen>();

let topicsNow: Topics[] | null = null;
function useTopics(again: unknown): Topics[] | null {
  const [now, setNow] = useState(topicsNow);
  useEffect(() => {
    let alive = true;
    api.verseTopics().then((l) => alive && setNow((topicsNow = l)), () => alive && setNow((was) => was ?? []));
    return () => void (alive = false);
  }, [again]);
  return now;
}

export function Themes(p: Props) {
  const { t, docs, at } = p;
  const sets = useVerseSets(docs);
  const topics = useTopics(sets);
  const all = useMemo(() => (sets ? THEMES.map((theme) => ({ theme, pieces: piecesOf(theme, sets) })).filter((x) => x.pieces.length) : []), [sets]);
  if (!sets || !topics) return <div className="verses-page themes-page"><PageHead t={t} icon={Layers} title={t.themes.title} sub={t.themes.sub} help={t.themes.help} /></div>;
  const i = all.findIndex((x) => x.theme.key === at?.theme);
  const open = (theme: ThemeKey, spot?: Spot) => {
    seen.delete(theme);
    p.onAt({ theme, spot });
  };
  if (i < 0) return <Home p={p} all={all} topics={topics} onOpen={open} />;
  return <ThemePage key={all[i].theme.key} p={p} sets={sets} theme={all[i].theme} pieces={all[i].pieces} topics={topics} spot={at!.spot} before={all[i - 1]?.theme} after={all[i + 1]?.theme} onOpen={open} />;
}

function Home({ p, all, topics, onOpen }: { p: Props; all: { theme: Theme; pieces: Piece[] }[]; topics: Topics[]; onOpen: (theme: ThemeKey, spot?: Spot) => void }) {
  const { t } = p;
  const T = t.themes;
  const [typed, setTyped] = useState(home.typed);
  const box = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    box.current?.scrollTo({ top: home.top });
    input.current?.focus({ preventScroll: true });
  }, []);
  const type = (s: string) => {
    setTyped((home.typed = s));
    box.current?.scrollTo({ top: 0 });
  };
  const index = useMemo(() => {
    // (the themes themselves are found too, by their names and by what is said of them)
    const themes: Topic[] = all.map(({ theme, pieces }) => ({ theme: theme.key, spot: { doc: 0, ordinal: 0 }, n: "", name: T.list[theme.key].join(" · "), verses: versesIn(pieces), inside: [] }));
    return { themes, topics: all.flatMap(({ theme, pieces }) => pieces.flatMap((x) => indexOf(theme.key, x, topics))) };
  }, [all, topics, T]);
  const q = typed.trim();
  const themes = useMemo(() => findTopics(index.themes, q), [index, q]);
  const found = useMemo(() => findTopics(index.topics, q), [index, q]);
  const card = ({ theme, pieces }: { theme: Theme; pieces: Piece[] }) => (
    <button key={theme.key} className="theme-card" onClick={() => onOpen(theme.key)}>
      <b>{T.list[theme.key][0]}</b>
      <span>{T.list[theme.key][1]}</span>
      <em>{t.versesN(versesIn(pieces))}</em>
    </button>
  );
  return (
    <div className="verses-page themes-page" ref={box} onScroll={(e) => (home.top = e.currentTarget.scrollTop)}>
      <PageHead t={t} icon={Layers} title={T.title} sub={T.sub} help={T.help} />
      {!all.length && <p className="muted">{T.noBooks}</p>}
      <div className="vs-find">
        <div className="person-filter">
          <Search size={14} />
          <input ref={input} value={typed} placeholder={T.find} spellCheck={false} onChange={(e) => type(e.target.value)} onKeyDown={(e) => e.key === "Escape" && typed && type("")} />
          {typed && (
            <button className="icon-btn" title={t.clearSearch} onClick={() => type("")}>
              <X size={13} />
            </button>
          )}
        </div>
      </div>
      {q ? (
        <>
          {themes.length > 0 && <div className="theme-cards found">{all.filter((x) => themes.some((y) => y.theme === x.theme.key)).map(card)}</div>}
          <div className="verse-chapters theme-topics">
            {found.map((x) => (
              <Row key={spotKey(x.spot)} t={t} name={x.name} author={T.list[x.theme][0]} count={t.versesN(x.verses)} onClick={() => onOpen(x.theme, x.spot)} />
            ))}
          </div>
          {!found.length && !themes.length && <p className="muted">{T.noTopic}</p>}
          <button className="btn small theme-more" title={T.moreHint} onClick={() => p.onFind(q)}>
            <Search size={14} /> {T.more}
          </button>
        </>
      ) : (
        GROUPS.map((g) => {
          const own = all.filter((x) => x.theme.group === g);
          return own.length ? (
            <section key={g} className="theme-group">
              <h2>
                {T.groups[g][0]} <small>{T.groups[g][1]}</small>
              </h2>
              <div className="theme-cards">{own.map(card)}</div>
            </section>
          ) : null;
        })
      )}
    </div>
  );
}

const NO_REFS = new Set<string>();
interface Read {
  piece: Piece;
  section: SetSection;
  items: SetItem[];
}

function ThemePage({ p, sets, theme, pieces, topics, spot, before, after, onOpen }: { p: Props; sets: VerseSet[]; theme: Theme; pieces: Piece[]; topics: Topics[]; spot?: Spot; before?: Theme; after?: Theme; onOpen: (theme: ThemeKey, spot?: Spot) => void }) {
  const { t, lang, docs } = p;
  const T = t.themes;
  const [at, setAt] = useState<Seen>(() => seen.get(theme.key) ?? { tab: "verses", tops: {}, rows: ROWS, picked: {} });
  const go = (next: Partial<Seen>) => setAt((a) => ({ ...a, ...next }));
  const list = useRef<HTMLDivElement>(null);

  // ---- its verses
  const [read, setRead] = useState<Read[] | null>(null);
  const [quoted, setQuoted] = useState<Map<number, Quotes> | null>(null);
  useEffect(() => {
    let alive = true;
    const all = pieces.flatMap((piece) => piece.sections.map((section) => ({ piece, section })));
    void Promise.all(all.map(({ piece, section }) => api.verseSetSection(piece.set.doc, section.ordinal).then((items) => ({ piece, section, items }), () => ({ piece, section, items: [] })))).then((l) => alive && setRead(l));
    api.versesQuotedIn(all.map(({ piece, section }) => [piece.set.doc, section.ordinal])).then(
      (l) => alive && setQuoted(new Map(l.map((x) => [x.doc_id, x]))),
      () => alive && setQuoted(new Map()),
    );
    return () => void (alive = false);
  }, [pieces]);
  const refs = useMemo(() => (read ? refsIn(read.flatMap((x) => x.items)) : NO_REFS), [read]);

  // ---- and what there is about it
  const catalog = useCatalog({ t, lang, docs, persons: p.persons, places: p.places });
  const about = useMemo(() => aboutTheme(theme, catalog.items, refs, quoted ?? new Map()), [theme, catalog, refs, quoted]);
  const songs = useSongs(docs);
  const sung = useMemo(() => {
    if (!songs) return [];
    const keys = songsOf(theme, songs.sets, songs.audio.all);
    return songs.audio.all.songs.filter((s) => keys.has(s.key));
  }, [theme, songs]);
  const picker = useSongPicker(t, songs?.audio ?? null);
  const found = at.tab === "verses" || at.tab === "song" ? null : about[at.tab];
  // ---- what is chosen in a list, beside it; when nothing is, the first
  const beside = p.room >= ROOM && at.tab !== "verses";
  const [hand, setHand] = useState("");
  const pick = (key: string) => {
    setHand(key);
    go({ picked: { ...at.picked, [at.tab]: key } });
  };
  const mine = found?.find((m) => m.item.key === at.picked[at.tab]) ?? found?.[0];
  const song = at.tab === "song" ? (sung.find((s) => s.key === at.picked.song) ?? sung[0]) : undefined;
  const rows = useFoundRow(p, catalog, found ?? [], null, undefined, beside ? { key: mine?.item.key ?? "", onPick: (m) => pick(m.item.key) } : undefined);
  /** on a page of its own */
  const openWhole = (m: Match) => ("rec" in m.item.open ? (m.item.open.rec === "video" ? p.onVideo : p.onAudio)(m.item.open.rel) : rows.open(m));
  const whole = song ? () => p.onSong(song.at as SetAt) : mine && !("lib" in mine.item.open && mine.item.kind === "audio") ? () => openWhole(mine) : undefined;
  const ready = !!read && !!quoted && catalog.ready;
  const nOf = (k: Tab) => (k === "verses" ? versesIn(pieces) : k === "song" ? sung.length : about[k].length);

  // ---- where it is
  const [here, setHere] = useState<string>("");
  const goTo = (s: Spot) => {
    const el = list.current?.querySelector(`[data-spot="${spotKey(s)}"]`);
    if (el) list.current!.scrollBy({ top: el.getBoundingClientRect().top - list.current!.getBoundingClientRect().top - 8 });
  };
  const look = () => {
    const box = list.current;
    if (!box || at.tab !== "verses") return;
    const top = box.getBoundingClientRect().top + 40;
    let last = "";
    for (const el of box.querySelectorAll<HTMLElement>("[data-spot]")) {
      if (el.getBoundingClientRect().top > top && last) break;
      last = el.dataset.spot!;
    }
    setHere(last);
  };
  const shown = at.tab === "verses" ? !!read : at.tab === "song" ? !!songs : ready;
  useLayoutEffect(() => {
    if (!shown) return;
    const was = seen.get(theme.key);
    // (a topic that was chosen on the first page, the first time)
    if (!was && spot && at.tab === "verses") goTo(spot);
    else list.current?.scrollTo({ top: at.tops[at.tab] ?? 0 });
    look();
  }, [shown, at.tab]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (shown) seen.set(theme.key, at);
  }, [shown, at, theme]);
  const index = useMemo(() => pieces.map((piece) => ({ piece, topics: indexOf(theme.key, piece, topics) })), [theme, pieces, topics]);
  const line = useRef<HTMLElement>(null);
  useEffect(() => {
    line.current?.querySelector(".on")?.scrollIntoView({ block: "nearest" });
  }, [here]);

  const [words, setWords] = usePersisted("versesWords", false);
  const [name, what] = T.list[theme.key];
  const step = (to: Theme | undefined, title: string, back: boolean) => (
    <button className="btn ghost" disabled={!to} title={to ? `${title}: ${T.list[to.key][0]}` : undefined} onClick={() => to && onOpen(to.key)}>
      {back ? <ChevronLeft size={15} /> : <ChevronRight size={15} />}
    </button>
  );
  const entry = (x: Topic, inside = false) => {
    const key = spotKey(x.spot), on = here === key || (!inside && !!x.inside.length && here.startsWith(`${key}:`));
    return (
      <div key={key}>
        <button className={`${inside ? "inside" : ""}${here === key ? " on" : on ? " open" : ""}`} title={x.name} onClick={() => goTo(x.spot)}>
          {x.n && <b>{x.n}</b>}
          <span>{x.name}</span>
          {(!inside || x.verses > 1) && <em>{x.verses}</em>}
        </button>
        {on && x.inside.map((y) => entry(y, true))}
      </div>
    );
  };
  return (
    <div className="find-page theme-page">
      <PageHead
        t={t}
        icon={Layers}
        title={
          <span className="verse-crumbs">
            <button onClick={() => p.onAt()}>{T.title}</button>
            <ChevronRight size={15} />
            <span>{name}</span>
          </span>
        }
        sub={what}
        actions={
          <>
            {at.tab === "verses" && (
              <button className={`btn ghost${words ? " active" : ""}`} aria-pressed={words} onClick={() => setWords(!words)} title={t.versesWords}>
                <WholeWord size={16} />
              </button>
            )}
            {beside && whole && (
              <button className="btn ghost" title={T.whole} onClick={whole}>
                <ExternalLink size={15} />
              </button>
            )}
            <button className="btn ghost" title={T.moreHint} onClick={() => p.onFind(theme.words)}>
              <Search size={15} />
            </button>
            {step(before, T.before, true)}
            {step(after, T.after, false)}
          </>
        }
      />
      <div className="find-tabs res-tabs" role="tablist">
        {TABS.map((k) => {
          const n = nOf(k);
          return !n && (k === "song" ? songs : ready) ? null : (
            <button key={k} role="tab" aria-selected={at.tab === k} className={at.tab === k ? "on" : ""} onClick={() => go({ tab: k, rows: ROWS })}>
              {T.tabs[k]}
              {n > 0 && <span className="n">{n.toLocaleString(lang)}</span>}
            </button>
          );
        })}
      </div>
      <div className={`find-body ${at.tab === "verses" ? "with-index" : beside ? "with-pane" : ""}`}>
        {at.tab === "verses" && (
          <nav className="find-filters theme-index" ref={line}>
            {index.map(({ piece, topics: l }) => (
              <section key={`${piece.set.doc}|${piece.part.name}`}>
                <h3>{piece.set.title}</h3>
                {pieces.filter((x) => x.set === piece.set).length > 1 && <p>{numbered(piece.part.name).name}</p>}
                {l.map((x) => entry(x))}
              </section>
            ))}
          </nav>
        )}
        <div
          key={at.tab}
          className="find-list"
          ref={list}
          onScroll={(e) => {
            const el = e.currentTarget;
            at.tops[at.tab] = el.scrollTop;
            look();
            if (found && el.scrollHeight - el.scrollTop - el.clientHeight < 900 && at.rows < found.length) go({ rows: at.rows + ROWS });
          }}
        >
          {at.tab === "verses" ? (
            read && <Verses p={p} read={read} words={words} />
          ) : at.tab === "song" ? (
            <div className="verse-chapters songs">
              {sung.map((s) => (
                <div key={s.key} className={beside && s === song ? "picked" : undefined}>
                  <Row t={t} name={s.name} first={s.first} author={s.author} count={t.versesStanzas(s.verses)} onClick={() => (beside ? pick(s.key) : p.onSong(s.at as SetAt))} audio={songs!.audio} at={s.at} onAdd={picker.open} />
                </div>
              ))}
            </div>
          ) : (
            <div className="theme-found">{found!.slice(0, at.rows).map((m) => rows.row(m, m.quotes && !m.named ? T.quotes(m.quotes) : undefined))}</div>
          )}
          {at.tab !== "verses" && ready && (
            <button className="btn small theme-more" title={T.moreHint} onClick={() => p.onFind(theme.words)}>
              <Search size={14} /> {T.more}
            </button>
          )}
        </div>
        {beside && shown && (
          <div className="theme-pane" key={`beside-${at.tab}`}>
            {song && <SongPane t={t} sets={sets} at={song.at as SetAt} fontSize={p.fontSize} onVerses={p.onVerses} onOpenDoc={p.onOpenDoc} />}
            {mine && <ItemPane t={t} p={p} m={mine} catalog={catalog} quiet={hand !== mine.item.key} about={rows.about(mine)} playing={rows.playing(mine.item)} onPlay={() => rows.open(mine)} />}
          </div>
        )}
      </div>
      {picker.dialog}
    </div>
  );
}

/** All the verses of a theme, as each book has them. */
function Verses({ p, read, words }: { p: Props; read: Read[]; words: boolean }) {
  const { t } = p;
  return (
    <article className="verse-sheet verse-list verse-set theme-verses" style={{ fontSize: letterSize(p.fontSize) }}>
      {read.map(({ piece, section, items }, i) => {
        const { n, name } = numbered(section.name);
        const first = i === 0 || read[i - 1].piece !== piece;
        let topic = -1;
        return (
          <section key={`${piece.set.doc}:${section.ordinal}`}>
            {first && (
              <header>
                <p>{piece.set.title}</p>
                <h1>{numbered(piece.part.name).name}</h1>
                <button className="link-btn" onClick={() => p.onOpenDoc(piece.set.doc, section.ordinal)}>
                  <BookOpen size={14} /> {t.themes.openBook}
                </button>
              </header>
            )}
            {name && (
              <h2 className="theme-section" data-spot={spotKey({ doc: piece.set.doc, ordinal: section.ordinal })}>
                {n && <small>{n}</small>} {name}
              </h2>
            )}
            {items.map((it, k) => {
              if (it.kind === "title") return <h2 key={k} data-spot={spotKey({ doc: piece.set.doc, ordinal: section.ordinal, topic: ++topic })} dangerouslySetInnerHTML={{ __html: renderMarkdown(it.text) }} />;
              if (it.kind === "note") return <div key={k} className="vs-note" dangerouslySetInnerHTML={{ __html: renderMarkdown(it.text) }} />;
              return <SetVerse key={k} t={t} v={it} words={words} open={() => (it.id ? p.onVerses({ one: { id: it.id } }) : p.onOpenDoc(piece.set.doc, section.ordinal))} />;
            })}
          </section>
        );
      })}
    </article>
  );
}

