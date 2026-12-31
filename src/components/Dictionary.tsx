// «Diccionario» (Whisper, 28-12-2026): a word, what it means, which book says so and in which verses it is. What the glossaries of the
// books say, the word itself in the verses with each of its meanings, and its forms and the words made with it (dictionary.rs).
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { BookA, BookOpen, Search, X } from "lucide-react";
import { api, WordAnswer, WordEntry, WordPlace } from "../api";
import type { Term } from "../fold";
import type { T } from "../i18n";
import { firstSenses, isForm, termOf } from "../dictionary";
import type { VerseKey } from "../verseRefs";
import { PageHead } from "./PageHead";

/** to begin with, words that every book uses */
const SOME = ["sambandha", "abhidheya", "prayojana", "śraddhā", "rati", "bhāva", "prema", "mañjarī", "līlā", "dhāma", "tattva", "ācārya"];
/** of the glossaries, those seen before «more» */
const GLOSSES = 8;

// back from a verse, the page is as it was
let was: { typed: string; found: { q: string; a: WordAnswer } | null; top: number } = { typed: "", found: null, top: 0 };

export function Dictionary({ t, lang, onVerse, onOpenDoc }: { t: T; lang: string; onVerse: (v: VerseKey, word: string) => void; onOpenDoc: (docId: number, ordinal?: number, terms?: Term[]) => void }) {
  const [typed, setTyped] = useState(was.typed);
  const [found, setFound] = useState(was.found);
  const [failed, setFailed] = useState(false);
  const [allGlosses, setAllGlosses] = useState(false);
  const box = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null);
  const q = typed.trim();
  const look = (word: string) => {
    was.top = 0;
    setTyped((was.typed = word));
    box.current?.scrollTo({ top: 0 });
  };
  useLayoutEffect(() => {
    box.current?.scrollTo({ top: was.top });
    input.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (!q) return setFound((was.found = null));
    if (was.found?.q === q) return;
    let alive = true;
    const wait = window.setTimeout(() => {
      api.lookUpWord(q).then(
        (a) => {
          if (!alive) return;
          setFailed(false);
          setAllGlosses(false);
          setFound((was.found = { q, a }));
        },
        () => alive && setFailed(true),
      );
    }, 180);
    return () => {
      alive = false;
      window.clearTimeout(wait);
    };
  }, [q]);

  const a = found?.a;
  const n = (x: number) => x.toLocaleString(lang);
  const same = a?.words.filter((w) => w.rank === 0) ?? [], forms = a?.words.filter(isForm) ?? [], made = a?.words.filter((w) => w.rank === 2) ?? [];
  const glosses = a ? (allGlosses ? a.glossary : a.glossary.slice(0, GLOSSES)) : [];
  const nothing = !!a && !a.glossary.length && !a.words.length;
  const go = (p: WordPlace, word: string) => onVerse(p.verse_id ? { id: p.verse_id } : { docId: p.doc_id, ordinal: p.ordinal }, word);
  const rows = (title: string, list: WordEntry[], more = 0) =>
    list.length > 0 && (
      <section>
        <h2>{title}</h2>
        <div className="dict-rows">
          {list.map((w) => (
            <button key={w.word} onClick={() => look(w.word)}>
              <b>{w.word}</b>
              <span>{firstSenses(w)}</span>
              <em>{n(w.uses)}</em>
            </button>
          ))}
        </div>
        {more > 0 && <p className="muted small">{t.dict.more(n(more))}</p>}
      </section>
    );

  return (
    <div className="verses-page dict-page" ref={box} onScroll={(e) => (was.top = e.currentTarget.scrollTop)}>
      <PageHead t={t} icon={BookA} title={t.dict.title} sub={same[0] && q ? t.dict.inVerses(same[0].uses, n(same[0].uses)) : t.dict.sub} help={t.dict.help} />
      <div className="vs-find">
        <div className="person-filter">
          <Search size={14} />
          <input ref={input} value={typed} placeholder={t.dict.find} spellCheck={false} onChange={(e) => look(e.target.value)} onKeyDown={(e) => e.key === "Escape" && typed && look("")} />
          {typed && (
            <button className="icon-btn" title={t.clearSearch} onClick={() => look("")}>
              <X size={13} />
            </button>
          )}
        </div>
      </div>
      {!q ? (
        <div className="dict-some">
          <p className="muted">{t.dict.begin}</p>
          <div className="dict-chips">
            {SOME.map((w) => (
              <button key={w} className="pick" onClick={() => look(w)}>
                {w}
              </button>
            ))}
          </div>
        </div>
      ) : failed ? (
        <p className="muted">{t.dict.failed}</p>
      ) : !a ? (
        <p className="muted">{t.dict.looking}</p>
      ) : nothing ? (
        <p className="muted">{t.dict.none(found.q)}</p>
      ) : (
        <>
          {glosses.length > 0 && (
            <section>
              <h2>{t.dict.glossaries}</h2>
              <dl className="dict-glosses">
                {glosses.map((g, i) => (
                  <div key={i}>
                    <dt>{g.word}</dt>
                    <dd>
                      {g.text}
                      <button className="dict-book" onClick={() => onOpenDoc(g.doc_id, g.ordinal, termOf(g.word))}>
                        <BookOpen size={13} /> {g.book}
                      </button>
                    </dd>
                  </div>
                ))}
              </dl>
              {a.glossary.length > glosses.length && (
                <button className="link-btn small" onClick={() => setAllGlosses(true)}>
                  {t.dict.moreGlosses(a.glossary.length - glosses.length)}
                </button>
              )}
            </section>
          )}
          {same.map((w) => (
            <section key={w.word}>
              <h2>{t.dict.verses(w.word)}</h2>
              <ol className="dict-senses">
                {w.senses.map((s) => (
                  <li key={s.meaning}>
                    <p>
                      {s.meaning} {s.uses > 1 && <em title={t.dict.inVerses(s.uses, n(s.uses))}>×{n(s.uses)}</em>}
                    </p>
                    <div className="dict-places">
                      {s.places.map((p) => (
                        <button key={`${p.verse_id}/${p.doc_id}/${p.ordinal}`} title={p.book} onClick={() => go(p, w.word)}>
                          {p.label}
                        </button>
                      ))}
                      {s.uses > s.places.length && <span className="muted small">{t.dict.andMore(n(s.uses - s.places.length))}</span>}
                    </div>
                  </li>
                ))}
              </ol>
              {w.more > 0 && <p className="muted small">{t.dict.moreSenses(n(w.more))}</p>}
            </section>
          ))}
          {rows(t.dict.forms, forms, made.length ? 0 : a.more)}
          {rows(t.dict.made, made, a.more)}
        </>
      )}
    </div>
  );
}
