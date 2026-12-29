// «Advanced search» (28-12-2026, Whisper, after the archive of taptajivanam.com: «with filters: audio, video, documents… after
// all ours is a database»). Everything there is in one list that the filters narrow, each with how many it would give; words
// are looked for in the names and inside the texts (also in the subtitles and in the libraries of the records). One click
// plays it, or opens it where the words are. Without words it is a way of going through what there is.
import { ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { BookOpen, Quote, Search, SearchX, SlidersHorizontal, X } from "lucide-react";
import type { DocListItem, PersonListItem, Place } from "../api";
import { BOOK_ORDER, count, Facet, FACETS, hasPicks, inOrder, Kind, matching, NO_PICKS, Picks, SortBy, SORTS, toggled, TYPES } from "../catalog";
import type { Lang, T } from "../i18n";
import type { VerseKey, VersesAt } from "../verseRefs";
import { langName, Openers, useFoundRow } from "./FoundRow";
import { PageHead } from "./PageHead";
import { findPlaces } from "./Results";
import { useCatalog, useExtracts, useInTexts, usePrepared } from "./useCatalog";
import { inTheirs, useVerses } from "./useVerses";
import { VerseCard } from "./VerseCard";

/** the names of the books, by their letters (catalog.ts) */
const BOOK_NAMES: Record<string, string> = {
  SB: "Śrīmad-Bhāgavatam", BG: "Bhagavad-gītā", CC: "Caitanya-caritāmṛta", CB: "Caitanya-bhāgavata", BRS: "Bhakti-rasāmṛta-sindhu", NOI: "Upadeśāmṛta", ISO: "Īśopaniṣad",
  BSAM: "Brahma-saṁhitā", JD: "Jaiva-dharma", SIKSA: "Śikṣāṣṭaka", MSIKSA: "Manaḥ-śikṣā", VG: "Veṇu-gīta", GOPIG: "Gopī-gīta",
};
type Tab = Kind | "all" | "verses";
const TABS: Tab[] = ["all", "audio", "video", "document", "book", "verses", "person", "place"];

/** how many rows at a time; and of a filter, its values before asking for them all */
const ROWS = 60;
const FEW = 7;

/** the page as it was left: back from what was opened, everything is in its place */
interface Was {
  typed: string;
  tab: Tab;
  picks: Picks;
  inTexts: boolean;
  /** null: the best first with words typed, by date without them */
  sort: SortBy | null;
  rows: number;
  top: number;
  /** the filters that show all their values */
  open: Facet[];
}
let was: Was = { typed: "", tab: "all", picks: NO_PICKS, inTexts: true, sort: null, rows: ROWS, top: 0, open: [] };

interface Props extends Openers {
  docs: DocListItem[];
  persons: PersonListItem[];
  places: Place[];
  /** words brought from the search box on top */
  words?: { q: string; n: number };
  onVerse: (v: VerseKey) => void;
  onVersePage: (at: VersesAt) => void;
}

export function Find(p: Props) {
  const { t, lang, docs } = p;
  const F = t.find;
  const catalog = useCatalog({ t, lang, docs, persons: p.persons, places: p.places });
  const prepared = usePrepared(catalog);
  const [at, setAt] = useState<Was>(() => (p.words ? (was = { ...was, typed: p.words.q, picks: NO_PICKS, tab: "all", rows: ROWS, top: 0 }) : was));
  /** another search, or another filter: from the first of the list */
  const go = (next: Partial<Was>) => setAt((a) => (was = { ...a, rows: ROWS, top: 0, ...next }));
  useEffect(() => {
    if (p.words && p.words.q !== was.typed) go({ typed: p.words.q, picks: NO_PICKS, tab: "all" });
  }, [p.words?.n]); // eslint-disable-line react-hooks/exhaustive-deps
  const box = useRef<HTMLInputElement>(null), list = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus({ preventScroll: true }), []);

  const q = at.typed.trim();
  const { found, busy } = useInTexts(at.inTexts ? q : "", catalog, false, false, prepared?.again ?? 0);
  // (while the texts are looked in, what the names say is already seen)
  const texts = useMemo(() => {
    const m = new Map(found?.texts);
    // the tīrthas whose own text says it
    if (at.inTexts && q) for (const x of findPlaces(p.places, q).told) m.set(`place:${x.id}`, { at: 0, times: 1, score: -6 });
    return m;
  }, [found, at.inTexts, q, p.places]);
  const matches = useMemo(() => matching(catalog.items, q, texts), [catalog, q, texts]);
  const kind = at.tab === "all" || at.tab === "verses" ? null : at.tab;
  const counted = useMemo(() => count(matches, kind, at.picks), [matches, kind, at.picks]);
  const sort = at.sort ?? (q ? "best" : "old");
  const sorted = useMemo(() => inOrder(counted.list, sort), [counted, sort]);
  const verses = useVerses(at.tab === "verses" || q.length > 2 ? q : "", docs);
  const shown = sorted.slice(0, at.rows);
  const html = useExtracts(shown, found);

  useLayoutEffect(() => {
    if (catalog.items.length) list.current?.scrollTo({ top: was.top });
  }, [catalog.ready, at.typed, at.tab, at.picks, at.sort]); // eslint-disable-line react-hooks/exhaustive-deps

  const every = [...counted.kinds.values()].reduce((a, b) => a + b, 0);
  const nOf = (k: Tab) => (k === "all" ? every : k === "verses" ? (q ? verses.list.length : null) : counted.kinds.get(k) ?? 0);

  // ---- the filters
  const label = (f: Facet, v: string): string =>
    f === "type" ? F.types[v as keyof typeof F.types] : f === "lang" ? langName(t, v) : f === "book" ? BOOK_NAMES[v] ?? v : f === "text" ? F.withText[v as "yes" | "no"] : v;
  const facets = FACETS.map((f) => ({ f, values: [...counted.facets[f]] })).filter(({ f, values }) => values.length > (at.picks[f].length ? 0 : f === "text" ? 1 : 0));
  const pick = (f: Facet, v: string) => go({ picks: toggled(at.picks, f, v) });
  const [narrow, setNarrow] = useState(false);

  const { row } = useFoundRow(p, catalog, sorted, found, html);

  return (
    <div className="find-page">
      <PageHead t={t} icon={Search} title={F.title} sub={catalog.ready ? F.of(catalog.items.length.toLocaleString(lang)) : F.reading} help={F.help}>
        <div className="find-box">
          <Search size={18} />
          <input ref={box} data-find value={at.typed} spellCheck={false} placeholder={F.placeholder} title={t.searchBoxHint} onChange={(e) => go({ typed: e.target.value })} onKeyDown={(e) => e.key === "Escape" && go({ typed: "" })} />
          {at.typed && (
            <button className="icon-btn" onClick={() => (go({ typed: "" }), box.current?.focus())} title={t.close}>
              <X size={16} />
            </button>
          )}
        </div>
        <label className={`toggle ${at.inTexts ? "on" : ""}`} title={F.inTextsHint}>
          <input type="checkbox" checked={at.inTexts} onChange={(e) => go({ inTexts: e.target.checked })} />
          <span className="switch" />
          {F.inTexts}
        </label>
      </PageHead>
      <div className="find-tabs res-tabs" role="tablist">
        {TABS.map((k) => {
          const n = nOf(k);
          return (
            <button key={k} role="tab" aria-selected={at.tab === k} className={`${at.tab === k ? "on" : ""}${n === 0 ? " none" : ""}`} onClick={() => go({ tab: k })}>
              {F.tabs[k]}
              {!!n && <span className="n">{n.toLocaleString(lang)}{k === "verses" && n >= 40 ? "+" : ""}</span>}
            </button>
          );
        })}
      </div>
      <div className={`find-body${narrow ? " with-filters" : ""}`}>
        {at.tab !== "verses" && (
          <aside className="find-filters">
            {facets.map(({ f, values }) => (
              <FacetBox key={f} t={t} lang={lang} f={f} values={values} picked={at.picks[f]} label={(v) => label(f, v)} open={at.open.includes(f)}
                onOpen={() => setAt((a) => (was = { ...a, open: a.open.includes(f) ? a.open.filter((x) => x !== f) : [...a.open, f] }))} onPick={(v) => pick(f, v)} />
            ))}
          </aside>
        )}
        <div className="find-list" ref={list} onScroll={(e) => {
          const el = e.currentTarget;
          was.top = el.scrollTop;
          if (el.scrollHeight - el.scrollTop - el.clientHeight < 900 && at.rows < sorted.length) setAt((a) => (was = { ...a, rows: a.rows + ROWS, top: el.scrollTop }));
        }}>
          {at.tab === "verses" ? (
            <VersesFound p={p} q={q} verses={verses} />
          ) : (
            <>
              <div className="find-line">
                <button className="btn ghost small find-more" onClick={() => setNarrow(!narrow)}>
                  <SlidersHorizontal size={14} /> {F.filters}
                </button>
                <strong>{F.results(counted.list.length, counted.list.length.toLocaleString(lang))}</strong>
                {FACETS.flatMap((f) => at.picks[f].map((v) => (
                  <button key={f + v} className="find-chip" onClick={() => pick(f, v)} title={F.remove}>
                    {label(f, v)} <X size={12} />
                  </button>
                )))}
                {hasPicks(at.picks) && (
                  <button className="link-btn small" onClick={() => go({ picks: NO_PICKS })}>
                    {t.clearFilters}
                  </button>
                )}
                <span className="grow" />
                <select className="sort-by" value={sort} title={t.sortBy} onChange={(e) => go({ sort: e.target.value as SortBy })}>
                  {SORTS.filter((s) => s !== "best" || q).map((s) => (
                    <option key={s} value={s}>
                      {F.sorts[s]}
                    </option>
                  ))}
                </select>
              </div>
              <span className={`loading-bar ${busy || !catalog.ready ? "on" : ""}`} />
              {prepared && prepared.done < prepared.of && at.inTexts && <p className="muted small find-note">{F.preparing(prepared.done + 1, prepared.of)}</p>}
              {!!found?.also.length && <p className="res-also">{t.resAlso(found.also)}</p>}
              {shown.map((m) => row(m))}
              {catalog.ready && !busy && !counted.list.length && (
                <div className="empty-state small">
                  <SearchX size={34} />
                  <p>{t.noResults}</p>
                  <p className="muted small">{hasPicks(at.picks) ? F.nothingHere : t.noResultsHint}</p>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function FacetBox({ t, lang, f, values, picked, label, open, onOpen, onPick }: { t: T; lang: Lang; f: Facet; values: [string, number][]; picked: string[]; label: (v: string) => string; open: boolean; onOpen: () => void; onPick: (v: string) => void }) {
  const [typed, setTyped] = useState("");
  const F = t.find;
  const order = (a: [string, number], b: [string, number]) => (f === "type" ? TYPES.indexOf(a[0] as never) - TYPES.indexOf(b[0] as never) : f === "book" ? BOOK_ORDER.indexOf(a[0]) - BOOK_ORDER.indexOf(b[0]) : b[1] - a[1] || label(a[0]).localeCompare(label(b[0])));
  const all = f === "year" ? [...values].sort((a, b) => a[0].localeCompare(b[0])) : [...values].sort(open && f !== "type" && f !== "book" ? (a, b) => label(a[0]).localeCompare(label(b[0])) : order);
  const say = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const wanted = open && typed ? all.filter(([v]) => say(label(v)).includes(say(typed))) : all;
  // the chosen ones are always in sight
  const few = f === "year" || open || all.length <= FEW + 2 ? wanted : [...all.filter(([v]) => picked.includes(v)), ...all.filter(([v]) => !picked.includes(v))].slice(0, Math.max(FEW, picked.length));
  return (
    <section className={`find-facet ${f}`}>
      <h3>{F.facets[f]}</h3>
      {open && all.length > 20 && <input className="find-in-facet" value={typed} placeholder={F.findIn} spellCheck={false} onChange={(e) => setTyped(e.target.value)} />}
      <div className={f === "year" ? "find-years" : "find-values"}>
        {few.map(([v, n]) => (
          <button key={v} className={picked.includes(v) ? "on" : ""} aria-pressed={picked.includes(v)} onClick={() => onPick(v)} title={f === "year" ? F.results(n, n.toLocaleString(lang)) : label(v)}>
            <span>{label(v)}</span>
            <span className="n">{n.toLocaleString(lang)}</span>
          </button>
        ))}
      </div>
      {f !== "year" && all.length > FEW + 2 && (
        <button className="link-btn small" onClick={() => (setTyped(""), onOpen())}>
          {open ? t.less : F.all(all.length)}
        </button>
      )}
    </section>
  );
}

function VersesFound({ p, q, verses }: { p: Props; q: string; verses: ReturnType<typeof useVerses> }): ReactNode {
  const { t, lang } = p;
  if (!q || (!verses.list.length && !verses.busy && !verses.page))
    return (
      <div className="empty-state small">
        <Quote size={34} />
        <p>{q ? (verses.preparing ? t.versesNotYet : t.versesNothing) : t.find.versesHow}</p>
        <p className="muted small">{t.versesHelp2}</p>
      </div>
    );
  return (
    <div className="res-verses">
      {verses.page && (
        <button className="btn small" onClick={() => p.onVersePage(verses.page!)}>
          <BookOpen size={15} /> {t.find.wholeChapter}
        </button>
      )}
      <span className={`loading-bar ${verses.busy ? "on" : ""}`} />
      {verses.list.map((v) => (
        <VerseCard key={`${v.id}:${v.doc_id}:${v.ordinal}`} t={t} v={inTheirs(v, lang)} onVerse={p.onVerse} onOpenDoc={p.onOpenDoc} />
      ))}
    </div>
  );
}
