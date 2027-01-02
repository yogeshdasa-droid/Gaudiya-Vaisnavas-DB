// «The Harmonist» (1-1-2027; Whisper: «could there be a section, and that they are seen as our books are, but with a search by date
// and the rest?»): the issues of the magazine by their covers, the original (1927–1937), Rays of The Harmonist and Harmonist Monthly; a row
// of years; the articles of each issue, and all of them from A to Z; and one box that looks in the dates, the titles and the words inside.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { BookOpen, Newspaper, Search, X } from "lucide-react";
import { api, DocListItem, fileUrl, Hit } from "../api";
import { toMark } from "../find";
import type { Term } from "../fold";
import { Article, articleName, articlesOf, contentsOf, findArticles, findIssues, groupsOf, Issue, issuesOf, Part, PARTS, roman, whenOf, yearsOf } from "../harmonist";
import type { Lang, T } from "../i18n";
import { EpubButton } from "./EpubButton";
import { PageHead } from "./PageHead";

const VIEWS = ["covers", "index", "az"] as const;
type View = (typeof VIEWS)[number];
/** how many places inside the texts are asked for */
const MOST = 80;

// back from an issue, the page is as it was
let was = { part: "all" as Part | "all", year: 0, view: "covers" as View, typed: "", top: 0, last: 0 };
let kept: { key: string; list: [number, number, string][] } = { key: "", list: [] };

interface Props {
  t: T;
  lang: Lang;
  docs: DocListItem[];
  /** the library changed */
  reload: number;
  onOpenDoc: (docId: number, ordinal?: number, terms?: Term[]) => void;
}

export function Harmonist({ t, lang, docs, reload, onOpenDoc }: Props) {
  const H = t.harmonist;
  const all = useMemo(() => issuesOf(docs), [docs]);
  const [at, setAt] = useState(was);
  const box = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null);
  const change = (next: Partial<typeof was>) => {
    setAt((a) => (was = { ...a, top: 0, last: 0, ...next }));
    box.current?.scrollTo({ top: 0 });
  };

  // the titles of the articles of every issue, in one go
  const key = `${reload}:${all.map((i) => i.id).join()}`;
  const [headings, setHeadings] = useState(kept.key === key ? kept.list : null);
  useEffect(() => {
    if (kept.key === key) return setHeadings(kept.list);
    let alive = true;
    api.getHeadings(all.map((i) => i.id)).then(
      (list) => ((kept = { key, list }), alive && setHeadings(list)),
      () => alive && setHeadings([]),
    );
    return () => void (alive = false);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const ofPart = useMemo(() => (at.part === "all" ? all : all.filter((i) => i.part === at.part)), [all, at.part]);
  const years = useMemo(() => yearsOf(ofPart), [ofPart]);
  const year = years.some((y) => y.year === at.year) ? at.year : 0;
  const list = useMemo(() => (year ? ofPart.filter((i) => i.years.includes(year)) : ofPart), [ofPart, year]);
  const articles = useMemo(() => articlesOf(list, headings ?? []), [list, headings]);
  const contents = useMemo(() => contentsOf(all, headings ?? []), [all, headings]);
  const total = useMemo(() => articlesOf(all, headings ?? []).length, [all, headings]);

  // ---- what is typed: the issues by their date, the articles by their title and, a moment later, the words inside
  const typed = at.typed.trim();
  const issuesFound = useMemo(() => findIssues(list, typed), [list, typed]);
  const articlesFound = useMemo(() => findArticles(articles, typed), [articles, typed]);
  const [inside, setInside] = useState<{ q: string; hits: Hit[]; total: number; terms: Term[] } | null>(null);
  useEffect(() => {
    // (a date is no words: «june 1932» is not looked for inside the texts if it is an issue)
    if (typed.length < 3 || !list.length) return setInside(null);
    let alive = true;
    const wait = window.setTimeout(() => {
      api.search({ query: typed, titlesOnly: false, prefix: true, sort: "relevance", collections: [], dir: null, docId: null, docs: list.map((i) => i.id), personId: null, offset: 0, limit: MOST }).then(
        (r) => alive && setInside({ q: typed, hits: r.hits, total: r.total, terms: toMark(typed, r.terms) }),
        () => alive && setInside({ q: typed, hits: [], total: 0, terms: [] }),
      );
    }, 300);
    return () => {
      alive = false;
      window.clearTimeout(wait);
    };
  }, [typed, list]);
  const byId = useMemo(() => new Map(all.map((i) => [i.id, i])), [all]);

  useLayoutEffect(() => {
    if (headings) box.current?.scrollTo({ top: was.top });
  }, [headings]);
  useEffect(() => input.current?.focus({ preventScroll: true }), []);

  const open = (i: Issue, ordinal?: number, terms?: Term[]) => {
    was.last = i.id;
    onOpenDoc(i.id, ordinal, terms);
  };
  const number = (i: Issue) => (i.part === "old" ? `Vol. ${roman(+i.vol)}, No. ${i.no}` : i.part === "rays" ? `No. ${i.no}` : H.year(i.no.replace(/\D+/g, "")) || i.no);
  /** «junio 1929 · Vol. XXVII, No. 1» */
  const named = (i: Issue) => `${whenOf(i, lang)}${i.no ? ` · ${number(i)}` : ""}`;
  const card = (i: Issue) => <Cover key={i.id} t={t} issue={i} when={whenOf(i, lang)} number={i.no ? number(i) : ""} last={at.last === i.id} says={(contents.get(i.id) ?? []).map((a) => a.name)} onOpen={() => open(i)} />;
  const covers = (l: Issue[]) => <div className="lib-items covers har-covers">{l.map(card)}</div>;
  const groups = groupsOf(list);
  const groupName = (g: (typeof groups)[number]) => (g.part === "old" ? `Vol. ${roman(+g.vol)}` : H.parts[g.part]);
  const groupWhen = (g: (typeof groups)[number]) => {
    const ends = [whenOf(g.list[0], lang), whenOf(g.list[g.list.length - 1], lang)];
    return ends[0] === ends[1] ? ends[0] : g.part === "old" ? ends.join(" – ") : `${g.list[0].years[0] ?? ""}–${g.list[g.list.length - 1].years.slice(-1)[0] ?? ""}`;
  };

  const articleRow = (a: Article) => (
    <div key={`${a.letter}${a.name}`} className="har-article">
      <button onClick={() => open(a.at[0].issue, a.at[0].ordinal)}>{a.name}</button>
      <span>
        {a.at.map(({ issue, ordinal }) => (
          <button key={issue.id} title={issue.title} onClick={() => open(issue, ordinal)}>
            {whenOf(issue, lang)}
          </button>
        ))}
      </span>
    </div>
  );
  const letters = useMemo(() => [...new Set(articles.map((a) => a.letter))], [articles]);

  const found = (
    <>
      {issuesFound.length > 0 && (
        <section className="lib-group">
          <h2 className="lib-dir">
            {H.issues} <span className="muted small">({issuesFound.length})</span>
          </h2>
          {covers(issuesFound)}
        </section>
      )}
      {articlesFound.length > 0 && (
        <section className="lib-group">
          <h2 className="lib-dir">
            {H.articles} <span className="muted small">({articlesFound.length})</span>
          </h2>
          <div className="har-az">{articlesFound.map(articleRow)}</div>
        </section>
      )}
      {typed.length >= 3 && (
        <section className="lib-group">
          <h2 className="lib-dir">
            {H.inside} <span className="muted small">{inside?.q === typed ? `(${inside.total.toLocaleString(lang)})` : "…"}</span>
          </h2>
          {inside?.q === typed && !inside.hits.length && <p className="muted">{H.nothing}</p>}
          {/* (what was found before stays while the next is looked for) */}
          {inside && (
            <div className="song-hits">
              {inside.hits.map((h) => {
                const i = byId.get(h.docId);
                return (
                  i && (
                    <button key={h.sectionId} onClick={() => open(i, h.ordinal, inside.terms)}>
                      <b>
                        {h.heading ? articleName(h.heading) || named(i) : named(i)}
                        <small>
                          {" "}
                          · {i.part === "old" ? "" : `${H.parts[i.part]} · `}
                          {named(i)}
                        </small>
                      </b>
                      <span className="snippet" dangerouslySetInnerHTML={{ __html: h.snippet }} />
                    </button>
                  )
                );
              })}
            </div>
          )}
          {inside?.q === typed && inside.total > inside.hits.length && <p className="muted small">{H.more(inside.hits.length)}</p>}
        </section>
      )}
    </>
  );

  return (
    <div className="verses-page harmonist-page" ref={box} onScroll={(e) => headings && (was.top = e.currentTarget.scrollTop)}>
      <PageHead t={t} icon={Newspaper} title={H.title} sub={all.length ? H.sub(all.length, total.toLocaleString(lang)) : ""} help={H.help} />
      <div className="vs-find">
        <div className="gal-tools">
          <div className="person-filter">
            <Search size={14} />
            <input ref={input} value={at.typed} placeholder={H.find} spellCheck={false} onChange={(e) => change({ typed: e.target.value })} onKeyDown={(e) => e.key === "Escape" && at.typed && change({ typed: "" })} />
            {at.typed && (
              <button className="icon-btn" title={t.clearSearch} onClick={() => change({ typed: "" })}>
                <X size={13} />
              </button>
            )}
          </div>
          <div className="seg small">
            {(["all", ...PARTS] as const).map((p) => {
              const n = p === "all" ? all.length : all.filter((i) => i.part === p).length;
              return n ? (
                <button key={p} className={at.part === p ? "on" : ""} title={H.partHint[p]} onClick={() => change({ part: p, year: 0 })}>
                  {H.parts[p]} <span className="n">{n}</span>
                </button>
              ) : null;
            })}
          </div>
          <div className="seg small">
            {VIEWS.map((v) => (
              <button key={v} className={at.view === v && !typed ? "on" : ""} onClick={() => change({ view: v, typed: "" })}>
                {H.views[v]}
              </button>
            ))}
          </div>
        </div>
        {years.length > 1 && (
          <div className="har-years">
            <button className={year ? "" : "on"} onClick={() => change({ year: 0 })}>
              {H.allYears}
            </button>
            {years.map((y, i) => (
              <button key={y.year} className={`${y.year === year ? "on" : ""}${i && y.year - years[i - 1].year > 5 ? " gap" : ""}`} title={H.count(y.n)} onClick={() => change({ year: y.year === year ? 0 : y.year })}>
                {y.year}
              </button>
            ))}
          </div>
        )}
        {!typed && at.view === "az" && letters.length > 1 && (
          <div className="rec-letters">
            {letters.map((l) => (
              <button key={l} onClick={() => box.current?.querySelector(`[data-letter="${l}"]`)?.scrollIntoView({ block: "start" })}>
                {l}
              </button>
            ))}
          </div>
        )}
      </div>
      {!all.length ? (
        <p className="muted">{H.none}</p>
      ) : typed ? (
        found
      ) : at.view === "az" ? (
        letters.map((l) => (
          <section key={l} className="har-letter" data-letter={l}>
            <h2 className="lib-dir">{l}</h2>
            <div className="har-az">{articles.filter((a) => a.letter === l).map(articleRow)}</div>
          </section>
        ))
      ) : (
        groups.map((g) => (
          <section key={g.key} className="lib-group">
            <h2 className="lib-dir">
              {groupName(g)} <span className="muted small">{groupWhen(g)}</span>
            </h2>
            {at.view === "covers"
              ? covers(g.list)
              : g.list.map((i) => (
                  <div key={i.id} className="har-issue">
                    {card(i)}
                    <ol>
                      {(contents.get(i.id) ?? []).map((a) => (
                        <li key={a.ordinal}>
                          <button onClick={() => open(i, a.ordinal)}>{a.name}</button>
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
          </section>
        ))
      )}
    </div>
  );
}

function Cover({ t, issue, when, number, last, says, onOpen }: { t: T; issue: Issue; when: string; number: string; /** the last one opened */ last: boolean; /** its articles */ says: string[]; onOpen: () => void }) {
  const [plain, setPlain] = useState(false);
  const title = says.length ? `${when}\n\n${says.slice(0, 24).join("\n")}${says.length > 24 ? "\n…" : ""}` : issue.title;
  return (
    <button className={`lib-book har-book${last ? " last" : ""}`} data-ctx="doc" data-id={issue.id} onClick={onOpen} title={title}>
      <span className="lib-book-cover">
        {plain ? (
          <span className="lib-cover-ph" aria-hidden>
            <BookOpen size={34} strokeWidth={1.4} />
            <span>{issue.title}</span>
          </span>
        ) : (
          <img src={fileUrl("cover", issue.id)} alt="" loading="lazy" onError={() => setPlain(true)} />
        )}
        <EpubButton t={t} id={issue.id} className="on-cover" />
      </span>
      <b>{when}</b>
      {number && <span className="muted small">{number}</span>}
      {issue.about && <span className="lib-book-title">{issue.about}</span>}
    </button>
  );
}
