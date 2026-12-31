import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, ChevronDown, FileText, Film, Folder, Headphones, Library, ListTree, MapPin, Mic, Quote, SearchX, SlidersHorizontal, UserRound, X } from "lucide-react";
import { DocListItem, fileUrl, Hit, hueOf, PersonListItem, Place, SearchResult, Sort } from "../api";
import { foldName, highlightParts, Term } from "../fold";
import { Lang, T } from "../i18n";
import { inTab, listsTexts, RESULT_TABS, ResultTab, tabCounts } from "../resultTabs";
import { pageRef, shortRef, titleOf, VerseKey, VersesAt } from "../verseRefs";
import { formatLecDate } from "./Anthology";
import { langShown, Rec } from "./Audios";
import { recMatch, titleOfRec, useRecordings } from "./recordings";
import { FoundVerses, inTheirs } from "./useVerses";
import { VerseCard } from "./VerseCard";
import { AnimatedNumber, CollectionChip, collectionLabel } from "./ui";
import { useAudioData } from "../audioData";
import { LibOpening, openInLib, useExtracts, useInLibraries, whereIn } from "./useCatalog";

export interface Filters {
  collections: string[];
  scope: { dir: string; label: string } | null;
  doc: { id: number; title: string } | null;
  person: { id: number; name: string } | null;
  /** only texts of records in the Guru Paramparā */
  paramparaOnly: boolean;
  /** only these kinds: "md" (notes), "pdf", "doc" (Word) */
  kinds: string[];
}

export const EMPTY_FILTERS: Filters = { collections: [], scope: null, doc: null, person: null, paramparaOnly: false, kinds: [] };

export const hasFilter = (f: Filters) =>
  f.collections.length > 0 || !!f.scope || !!f.doc || !!f.person || f.paramparaOnly || f.kinds.length > 0;

/** how to search: in the texts, only in the titles, or by what it means */
export type SearchMode = "text" | "titles" | "meaning";

interface Props extends LibOpening {
  t: T;
  lang: Lang;
  /** the tab, for words looked for in the whole library (null: only the texts of a folder, a record, a text; or no words) */
  tab: ResultTab | null;
  onTab: (k: ResultTab) => void;
  query: string;
  verses: FoundVerses & { busy: boolean; preparing: boolean };
  places: Place[];
  docs: DocListItem[];
  persons: PersonListItem[];
  /** «Advanced search», with the same words */
  onAdvanced: () => void;
  onVerse: (v: VerseKey) => void;
  /** a chapter or a canto of «Versos» */
  onVersePage: (at: VersesAt) => void;
  onPlace: (id: number) => void;
  onAudio: (rel: string) => void;
  onVideo: (rel: string) => void;
  onOpenDoc: (docId: number, ordinal?: number, terms?: Term[]) => void;
  mode: SearchMode;
  onMode: (m: SearchMode) => void;
  /** words that begin with what is typed */
  prefix: boolean;
  onPrefix: (on: boolean) => void;
  sort: Sort;
  onSort: (s: Sort) => void;
  result: SearchResult | null;
  hits: Hit[];
  loading: boolean;
  selected: number;
  onSelect: (i: number) => void;
  onPerson: (id: number) => void;
  onLoadMore: () => void;
  filters: Filters;
  onFilters: (f: Filters) => void;
  hasQuery: boolean;
  generation: number;
}

/** the places with those words: first the ones called so, then those whose text says it */
export function findPlaces(places: Place[], q: string): { named: Place[]; told: Place[] } {
  const words = foldName(q).split(/\s+/).filter(Boolean);
  if (words.join("").length < 3) return { named: [], told: [] };
  const all = (s: string) => {
    const hay = foldName(s);
    return words.every((w) => hay.includes(w));
  };
  const named = places.filter((p) => all(`${p.name} ${p.aka}`));
  const first = (p: Place) => (foldName(p.name).startsWith(words[0]) ? 0 : 1);
  named.sort((a, b) => first(a) - first(b));
  return { named, told: places.filter((p) => !named.includes(p) && all(`${p.region} ${p.about}`)) };
}
/** how many of each kind are seen in «Todo» */
const FEW = { persons: 3, places: 6, verses: 2 };
/** of the libraries of the records, in «Todo» */
const FEW_LIB = 3;
/** and of the recordings, in «Charlas», before asking for them all */
const FEW_RECS = 5;

/** a collection and its folders («Lectures Gurudeva», «Lectures Gurudeva/2003»…) as one */
interface FacetGroup {
  name: string;
  count: number;
  parts: { name: string; count: number }[];
}
function groupFacets(facets: { name: string; count: number }[]): FacetGroup[] {
  const by = new Map<string, FacetGroup>();
  for (const f of facets) {
    const top = f.name.split("/")[0];
    const g = by.get(top) ?? { name: top, count: 0, parts: [] };
    g.count += f.count;
    g.parts.push(f);
    by.set(top, g);
  }
  // the parts by name (the years in order), the groups by how much they have
  for (const g of by.values()) g.parts.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  return [...by.values()].sort((a, b) => b.count - a.count);
}

function Highlighted({ text, terms }: { text: string; terms: Term[] }) {
  return (
    <>
      {highlightParts(text, terms).map((p, i) => (p.hit ? <mark key={i}>{p.s}</mark> : <span key={i}>{p.s}</span>))}
    </>
  );
}

function Skeleton() {
  return (
    <div className="hit skeleton">
      <div className="sk sk-title" />
      <div className="sk sk-meta" />
      <div className="sk sk-line" />
      <div className="sk sk-line short" />
    </div>
  );
}

function ScopeChip({ icon, label, onClear }: { icon: React.ReactNode; label: string; onClear: () => void }) {
  return (
    <span className="scope" title={label}>
      {icon} <span>{label}</span>
      <button onClick={onClear}>
        <X size={12} />
      </button>
    </span>
  );
}

/** one kind of thing among the others: its name, how many, and the way to all of them */
function Kind({ t, lang, icon, name, n, more, open, onAll, children }: { t: T; lang: Lang; icon: ReactNode; name: string; n: number; more?: boolean; open?: boolean; onAll?: () => void; children?: ReactNode }) {
  return (
    <section className="res-kind">
      <h3>
        {icon} {name}
        {onAll && (more || open) ? (
          <button className="link-btn small" onClick={onAll}>
            {open ? t.resFewer : t.resSeeAll(n.toLocaleString(lang))}
          </button>
        ) : (
          n > 0 && <span className="n">{n.toLocaleString(lang)}</span>
        )}
      </h3>
      {children}
    </section>
  );
}

/** the height of the list when it gave way to a text: it comes back at the same one (31-12-2026) */
let keptAt = { of: "", top: 0 };

export function Results(p: Props) {
  const { t, lang, result, hits, loading, selected, onSelect, filters, onFilters, hasQuery, tab, verses } = p;
  const listRef = useRef<HTMLDivElement>(null);
  const terms = result?.terms ?? [];

  useEffect(() => {
    listRef.current?.querySelector(`[data-i="${selected}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selected]);
  // the recordings: the first ones, the rest on request
  const [allRecs, setAllRecs] = useState<{ audio?: boolean; video?: boolean }>({});
  const listOf = `${p.generation}/${tab}`;
  useEffect(() => {
    listRef.current?.scrollTo({ top: keptAt.of === listOf ? keptAt.top : 0 });
    setAllRecs({});
  }, [listOf]);

  // what is not a text: places and recordings, by the words themselves
  const words = tab ? p.query : "";
  const recordings = useRecordings();
  const audios = useMemo(() => recMatch(recordings?.audio ?? [], words).filter((r) => langShown(r.lang)), [recordings, words]);
  const videos = useMemo(() => recMatch(recordings?.video ?? [], words), [recordings, words]);
  const { named, told } = useMemo(() => findPlaces(p.places, words), [p.places, words]);
  const own = useAudioData();
  // the libraries of the records (Śrīla Prabhupāda's lectures, conversations and videos…): the first ones, and the way to all
  const inLibs = tab === "all" || tab === "talks";
  const libs = useInLibraries(inLibs && p.mode !== "meaning" ? p.query : "", p.docs, p.persons, p.prefix, p.mode === "titles");
  const libsShown = libs.list.slice(0, tab === "talks" ? FEW_RECS : FEW_LIB);
  const libsHtml = useExtracts(libsShown, libs.found);
  const persons = hasQuery && result && !filters.collections.length ? result.persons : [];
  const n = tabCounts(result?.facets ?? [], { persons: persons.length, verses: verses.list.length, versesByRef: verses.isRef, places: named.length + told.length, recordings: audios.length + videos.length });
  // (by the titles or the meaning, the records are not looked for: how many there are is not known until their tab is opened)
  const count = { ...n, persons: p.mode === "text" || tab === "persons" ? n.persons : null };
  // in «Todo», a collection chosen in the filters leaves only its texts
  const mixed = tab === "all" && !filters.collections.length;
  const texts = !tab || listsTexts(tab);
  const nVerses = verses.list.length;
  const nothing = !verses.busy && !nVerses && !verses.page;

  const toggleCollection = (name: string) => {
    const has = filters.collections.includes(name);
    onFilters({ ...filters, collections: has ? filters.collections.filter((c) => c !== name) : [...filters.collections, name] });
  };
  // the collections in folders («Lectures Gurudeva/2003»…) as one chip with the total (21-11-2026: 30 chips were too
  // many); chosen, its parts appear in a row below to narrow it
  const groups = groupFacets((result?.facets ?? []).filter((f) => !tab || filters.collections.includes(f.name) || inTab(tab, f.name)));
  const groupOn = (g: FacetGroup) => g.parts.every((x) => filters.collections.includes(x.name));
  const groupSome = (g: FacetGroup) => g.parts.some((x) => filters.collections.includes(x.name));
  const toggleGroup = (g: FacetGroup) => {
    const names = g.parts.map((x) => x.name);
    const rest = filters.collections.filter((c) => !names.includes(c));
    onFilters({ ...filters, collections: groupSome(g) ? rest : [...rest, ...names] });
  };
  // a part of a group: only that one (the first click), then several
  const togglePart = (g: FacetGroup, name: string) => {
    const names = g.parts.map((x) => x.name);
    const mine = filters.collections.filter((c) => names.includes(c));
    const rest = filters.collections.filter((c) => !names.includes(c));
    if (mine.length === names.length) return onFilters({ ...filters, collections: [...rest, name] });
    const next = mine.includes(name) ? mine.filter((c) => c !== name) : [...mine, name];
    onFilters({ ...filters, collections: [...rest, ...(next.length ? next : names)] });
  };
  const label = collectionLabel;
  const open = groups.find((g) => g.parts.length > 1 && groupSome(g));
  const scoped = !!filters.scope || !!filters.doc || !!filters.person;
  // the collections in one row (24-12-2026), the chosen ones first; «Más» has them all, and the other filters
  const [more, setMore] = useState(false);
  // (in «Todo» they are behind the button «Filtros»: the tabs already say where to look)
  const withFacets = more || tab !== "all" || filters.collections.length > 0;
  const shown = more ? groups : [...groups.filter(groupSome), ...groups.filter((g) => !groupSome(g))];
  const hidden = (filters.paramparaOnly ? 1 : 0) + filters.kinds.length + (hasQuery && p.prefix ? 1 : 0);
  const personRow = (ph: SearchResult["persons"][number]) => (
    <button key={ph.id} className="person-hit" data-ctx="person" data-id={ph.id} onClick={() => p.onPerson(ph.id)}>
      <span className="person-hit-name">
        <UserRound size={12} /> <Highlighted text={ph.name} terms={terms} />
        {ph.tree && <span className="parampara-dot" title={t.parampara} />}
      </span>
      {ph.snippet && <span className="snippet" dangerouslySetInnerHTML={{ __html: ph.snippet }} />}
    </button>
  );
  const placeRow = (pl: Place) => (
    <button key={pl.id} className="res-place" onClick={() => p.onPlace(pl.id)}>
      <span className="res-place-pic">{pl.hasPhoto ? <img src={`${fileUrl("placephoto", pl.id)}?v=${encodeURIComponent(pl.modified)}`} alt="" loading="lazy" /> : <MapPin size={16} />}</span>
      <span>
        <strong>{pl.name}</strong>
        {pl.region && <em>{pl.region}</em>}
        {pl.about.trim() && <span className="snippet">{pl.about.replace(/[#*_>\[\]]/g, "").trim().slice(0, 260)}</span>}
      </span>
    </button>
  );
  const recRow = (r: Rec, open: (rel: string) => void) => (
    <button key={r.rel} className="res-rec" onClick={() => open(r.rel)} title={r.name}>
      <span>{titleOfRec(r, own, t, lang)}</span>
      <em>{[r.date, r.part, r.place].filter(Boolean).join(" · ")}</em>
    </button>
  );
  const recs = (kind: "audio" | "video", list: Rec[], name: string, icon: ReactNode, open: (rel: string) => void) =>
    list.length > 0 && (
      <Kind t={t} lang={lang} icon={icon} name={name} n={list.length} more={list.length > FEW_RECS} open={allRecs[kind]} onAll={() => setAllRecs((x) => ({ ...x, [kind]: !x[kind] }))}>
        {(allRecs[kind] ? list : list.slice(0, FEW_RECS)).map((r) => recRow(r, open))}
      </Kind>
    );
  const verseCard = (v: FoundVerses["list"][number], brief: boolean) => <VerseCard key={`${v.id}:${v.doc_id}:${v.ordinal}`} t={t} v={inTheirs(v, lang)} brief={brief} onVerse={p.onVerse} onOpenDoc={p.onOpenDoc} />;
  const someLibs = libsShown.length > 0 && (
    <Kind t={t} lang={lang} icon={<Library size={14} />} name={t.find.inLibraries} n={libs.list.length}>
      {libsShown.map((m) => {
        const x = m.item, html = libsHtml.get(x.key), I = x.kind === "video" ? Film : x.kind === "audio" ? Headphones : FileText;
        const where = m.inText && html ? whereIn(t, x, m.inText) : "";
        return (
          <button key={x.key} className="res-rec in-lib" onClick={() => openInLib(m, libs.list, libs.entries, libs.found, p)}>
            <span>
              <I size={13} /> {x.title}
            </span>
            <em>{[x.date.length === 10 ? formatLecDate(x.date, lang) : x.date, x.place, x.who].filter(Boolean).join(" · ")}</em>
            {html && (
              <span className="snippet">
                {where && <b>{where} · </b>}
                <span dangerouslySetInnerHTML={{ __html: html }} />
              </span>
            )}
          </button>
        );
      })}
      <button className="link-btn small to-find" onClick={p.onAdvanced} title={t.find.open}>
        <SlidersHorizontal size={13} /> {t.find.seeAll}
      </button>
    </Kind>
  );
  const versePage = verses.page && (
    <button className="res-page" onClick={() => p.onVersePage(verses.page!)}>
      <BookOpen size={15} />
      <span>
        <strong>{t.versesOpenPage("work" in verses.page ? shortRef(verses.page) : "of" in verses.page ? pageRef(`${verses.page.of} ${verses.page.chapter ?? ""}`) : "")}</strong>
        {"work" in verses.page && verses.page.chapter !== undefined && <em>{titleOf(verses.page.work, verses.page.part, verses.page.chapter)}</em>}
      </span>
    </button>
  );
  const someVerses = !nothing && (
    <Kind t={t} lang={lang} icon={<Quote size={14} />} name={t.resTab.verses} n={count.verses ?? 0} more={(count.verses ?? 0) > FEW.verses} onAll={() => p.onTab("verses")}>
      {versePage}
      {verses.list.slice(0, FEW.verses).map((v) => verseCard(v, !(verses.isRef && nVerses === 1)))}
    </Kind>
  );
  const sortBy = (
    <select className="sort-by" value={p.sort} title={t.sortBy} onChange={(e) => p.onSort(e.target.value as Sort)}>
      <option value="relevance">{t.sortRelevance}</option>
      <option value="person">{t.sortPerson}</option>
      <option value="title">{t.sortTitle}</option>
    </select>
  );

  return (
    <div className="results">
      <div className="filters">
        {tab && (
          <div className="res-tabs" role="tablist">
            {RESULT_TABS.map((k) => (
              <button key={k} role="tab" aria-selected={tab === k} className={`${tab === k ? "on" : ""}${count[k] === 0 ? " none" : ""}`} title={t.resTabHint[k]} onClick={() => p.onTab(k)}>
                {t.resTab[k]}
                {!!count[k] && <span className="n">{k === "persons" && count[k]! >= 100 ? "100+" : count[k]!.toLocaleString(lang)}</span>}
              </button>
            ))}
          </div>
        )}
        {hasQuery && texts && (
        <div className="search-how">
          <div className="seg small search-mode" data-n={3} data-on={p.mode === "meaning" ? 2 : p.mode === "titles" ? 1 : 0}>
            {(
              [
                ["text", t.modeText, undefined],
                ["titles", t.modeTitles, undefined],
                ["meaning", t.modeMeaning, t.modeMeaningHint],
              ] as [SearchMode, string, string | undefined][]
            ).map(([m, name, hint]) => (
              <button key={m} className={p.mode === m ? "on" : ""} title={hint} onClick={() => p.onMode(m)}>
                {name}
              </button>
            ))}
          </div>
          {sortBy}
          {!withFacets && (
            <button className={`facet more ${hidden ? "some" : ""}`} title={`${t.resFilters}: ${t.moreFilters}`} aria-label={t.resFilters} onClick={() => setMore(true)}>
              <SlidersHorizontal size={14} />
              {hidden > 0 && <span className="n">{hidden}</span>}
            </button>
          )}
        </div>
        )}
        {texts && withFacets && (
        <div className="facet-line">
        <div className={`facets ${more ? "" : "one-row"}`}>
          <button className={`facet ${filters.collections.length === 0 ? "on" : ""}`} onClick={() => onFilters({ ...filters, collections: [] })}>
            {t.allCollections}
          </button>
          {shown.map((g) =>
            g.parts.length === 1 && g.parts[0].name === g.name ? (
              <button
                key={g.name}
                className={`facet ${filters.collections.includes(g.name) ? "on" : ""}`}
                style={{ "--h": hueOf(g.name) } as React.CSSProperties}
                onClick={() => toggleCollection(g.name)}
              >
                <i className="dot" />
                {label(g.name)}
                <span className="n">{g.count.toLocaleString(lang)}</span>
              </button>
            ) : (
              <button
                key={g.name}
                className={`facet group ${groupOn(g) ? "on" : groupSome(g) ? "some" : ""}`}
                style={{ "--h": hueOf(g.name) } as React.CSSProperties}
                onClick={() => toggleGroup(g)}
                title={t.facetGroupHint(g.parts.length)}
              >
                <i className="dot" />
                {label(g.name)}
                <span className="n">{g.count.toLocaleString(lang)}</span>
              </button>
            ),
          )}
        </div>
          <button className={`facet more ${more ? "open" : ""} ${hidden ? "some" : ""}`} aria-expanded={more} title={t.moreFilters} onClick={() => setMore(!more)}>
            {more ? t.less : t.more}
            {hidden > 0 && !more && <span className="n">{hidden}</span>}
            <ChevronDown size={13} />
          </button>
        </div>
        )}
        {texts && open && (
          <div className={`facets parts ${more ? "" : "one-row"}`}>
            <span className="parts-name">{label(open.name)}:</span>
            {open.parts.map((x) => (
              <button
                key={x.name}
                className={`facet small ${filters.collections.includes(x.name) && !groupOn(open) ? "on" : ""}`}
                onClick={() => togglePart(open, x.name)}
              >
                {x.name.slice(open.name.length + 1) || label(open.name)}
                <span className="n">{x.count.toLocaleString(lang)}</span>
              </button>
            ))}
          </div>
        )}
        {texts && more && (
        <div className="facets kinds">
          <button
            className={`facet ${filters.paramparaOnly ? "on" : ""}`}
            title={t.onlyParamparaHint}
            onClick={() => onFilters({ ...filters, paramparaOnly: !filters.paramparaOnly })}
          >
            <ListTree size={12} /> {t.parampara}
          </button>
          {(
            [
              ["md", t.kindNotes],
              ["pdf", "PDF"],
              ["doc", "Word"],
            ] as [string, string][]
          ).map(([k, label]) => (
            <button
              key={k}
              className={`facet ${filters.kinds.includes(k) ? "on" : ""}`}
              onClick={() =>
                onFilters({ ...filters, kinds: filters.kinds.includes(k) ? filters.kinds.filter((x) => x !== k) : [...filters.kinds, k] })
              }
            >
              {label}
            </button>
          ))}
          {hasQuery && (
            <label className={`toggle ${p.prefix ? "on" : ""}`} title={t.prefixHint}>
              <input type="checkbox" checked={p.prefix} onChange={(e) => p.onPrefix(e.target.checked)} />
              <span className="switch" />
              {t.prefix}
            </label>
          )}
        </div>
        )}
        {scoped && (
          <div className="filter-row">
            {filters.person && (
              <ScopeChip icon={<UserRound size={13} />} label={filters.person.name} onClear={() => onFilters({ ...filters, person: null })} />
            )}
            {filters.scope && <ScopeChip icon={<Folder size={13} />} label={filters.scope.label} onClear={() => onFilters({ ...filters, scope: null })} />}
            {filters.doc && <ScopeChip icon={<FileText size={13} />} label={filters.doc.title} onClear={() => onFilters({ ...filters, doc: null })} />}
            <button className="link-btn" onClick={() => onFilters(EMPTY_FILTERS)}>
              {t.clearFilters}
            </button>
          </div>
        )}
        <div className="result-count">
          {!tab && result && !result.error && (
            <>
              <strong>
                <AnimatedNumber value={result.total} format={(n) => (hasQuery ? t.results(Math.round(n)) : t.documents(Math.round(n)))} />
              </strong>
            </>
          )}
          {!hasQuery && sortBy}
          <span className={`loading-bar ${loading || (!!tab && verses.busy) ? "on" : ""}`} />
        </div>
      </div>

      <div className="result-list" ref={listRef} onScroll={(e) => (keptAt = { of: listOf, top: e.currentTarget.scrollTop })}>
        {result?.error && <div className="error-box">{result.error}</div>}
        {!result && [0, 1, 2, 3, 4].map((i) => <Skeleton key={i} />)}
        {result && !result.error && !loading && !verses.busy && (texts ? hits.length === 0 : !count[tab]) && (!inLibs || !libs.list.length) && (!mixed || (!persons.length && nothing && !count.places && !audios.length && !videos.length)) && (tab !== "talks" || (!audios.length && !videos.length)) && (tab !== "verses" || nothing) && (
          <div className="empty-state small">
            <SearchX size={34} />
            <p>{tab === "verses" ? (verses.preparing ? t.versesNotYet : t.versesNothing) : t.noResults}</p>
            <p className="muted small">{tab === "verses" ? t.versesHelp2 : t.noResultsHint}</p>
          </div>
        )}
        {(mixed || tab === "verses") && verses.preparing && <p className="muted small res-preparing">{t.versesPreparing}</p>}
        {mixed && (
          <div className="res-some">
            {/* a reference typed: its verse, first of all */}
            {verses.isRef && someVerses}
            {persons.length > 0 && (
              <Kind t={t} lang={lang} icon={<UserRound size={14} />} name={t.resTab.persons} n={persons.length} more={persons.length > FEW.persons} onAll={() => p.onTab("persons")}>
                {persons.slice(0, FEW.persons).map(personRow)}
              </Kind>
            )}
            {named.length > 0 && (
              <Kind t={t} lang={lang} icon={<MapPin size={14} />} name={t.resTab.places} n={count.places ?? 0} more={(count.places ?? 0) > Math.min(named.length, FEW.places)} onAll={() => p.onTab("places")}>
                <div className="res-chips">
                  {named.slice(0, FEW.places).map((pl) => (
                    <button key={pl.id} className="pick" onClick={() => p.onPlace(pl.id)}>
                      {pl.name}
                    </button>
                  ))}
                </div>
              </Kind>
            )}
            {!verses.isRef && someVerses}
            {audios.length + videos.length > 0 && (
              <button className="res-page" onClick={() => p.onTab("talks")}>
                <Headphones size={15} />
                <span>
                  <strong>{t.resRecordings(audios.length, videos.length)}</strong>
                </span>
              </button>
            )}
            {someLibs}
            {hits.length > 0 && result && (
              <Kind t={t} lang={lang} icon={<FileText size={14} />} name={t.resInTexts} n={result.total} />
            )}
          </div>
        )}
        {texts && !!result?.also.length && <p className="res-also">{t.resAlso(result.also)}</p>}
        {tab === "persons" && persons.map(personRow)}
        {!tab && persons.slice(0, 5).map(personRow)}
        {tab === "places" && [...named, ...told].map(placeRow)}
        {tab === "verses" && (
          <div className="res-verses">
            {versePage}
            {verses.list.map((v) => verseCard(v, false))}
          </div>
        )}
        {tab === "talks" && (
          <div className="res-some">
            {recs("audio", audios, t.audios, <Headphones size={14} />, p.onAudio)}
            {recs("video", videos, t.videos, <Film size={14} />, p.onVideo)}
            {someLibs}
            {hits.length > 0 && result && <Kind t={t} lang={lang} icon={<Mic size={14} />} name={t.resWritten} n={result.total} />}
          </div>
        )}
        {texts && hits.map((h, i) => (
          <article
            key={`${p.generation}:${h.sectionId}:${i}`}
            data-i={i}
            data-ctx="hit"
            className={`hit ${i === selected ? "selected" : ""}`}
            style={{ "--h": hueOf(h.collection), animationDelay: `${Math.min(i % 50, 12) * 22}ms` } as React.CSSProperties}
            onClick={() => onSelect(i)}
          >
            <div className="hit-title">
              <Highlighted text={h.title} terms={terms} />
            </div>
            {h.sections > 1 && h.heading && h.heading.toLowerCase() !== h.title.toLowerCase() && (
              <div className="hit-heading">
                § <Highlighted text={h.heading} terms={terms} />
              </div>
            )}
            <div className="hit-meta">
              <CollectionChip name={h.collection} />
              {h.person && h.personId && h.person.toLowerCase() !== h.title.toLowerCase() && (
                <button
                  className="person-chip"
                  title={t.openPerson}
                  onClick={(e) => {
                    e.stopPropagation();
                    p.onPerson(h.personId!);
                  }}
                >
                  <UserRound size={11} /> {h.person}
                  {h.tree && <span className="parampara-dot" title={t.parampara} />}
                </button>
              )}
              {hasQuery && h.hits > 0 && <span className="badge">{t.hitsInSection(h.hits)}</span>}
            </div>
            {h.snippet && <p className="snippet" dangerouslySetInnerHTML={{ __html: h.snippet }} />}
          </article>
        ))}
        {texts && result && hits.length < result.total && (
          <button className="load-more" onClick={p.onLoadMore} disabled={loading}>
            {t.loadMore} · {hits.length.toLocaleString(lang)} / {result.total.toLocaleString(lang)}
          </button>
        )}
      </div>
    </div>
  );
}
