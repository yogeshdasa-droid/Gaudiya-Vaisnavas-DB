import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDownAZ, BookOpen, ChevronLeft, ChevronRight, Music, Quote, Search, WholeWord, X } from "lucide-react";
import { api, SetItem, SetPart, SetSection, VerseSet } from "../api";
import { useNow } from "../audioPlayer";
import type { Term } from "../fold";
import type { T } from "../i18n";
import { renderMarkdown } from "../markdown";
import { usePersisted } from "../persisted";
import { letterSize } from "../reading";
import { pageRef, VerseKey, VersesAt } from "../verseRefs";
import { findSongs, firstLine, grouped, isStanza, numbered, placeOf, readSet, SetAt, setSteps, songsAZ } from "../verseSets";
import { PageHead } from "./PageHead";
import { SongAudio, SongPlay, SongSounds, useSongAudio, useSongPicker } from "./SongAudio";

type OnAt = (at?: VersesAt) => void;
type OpenDoc = (docId: number, ordinal?: number, terms?: Term[]) => void;

let known: VerseSet[] | null = null;
/** the books made of verses (another `again`, and they are read again) */
export function useVerseSets(again?: unknown): VerseSet[] | null {
  const [sets, setSets] = useState(known);
  useEffect(() => {
    let alive = true;
    api.verseSets().then(
      (s) => {
        // (the same as before: what is made with them is not made again)
        if (JSON.stringify(s) !== JSON.stringify(known)) known = s;
        if (alive) setSets(known);
      },
      () => alive && setSets((was) => was ?? []),
    );
    return () => void (alive = false);
  }, [again]);
  return sets;
}

const countOf = (t: T, set: VerseSet, n: number) => (set.songs ? t.versesStanzas(n) : t.versesN(n));

/** on the first page of «Versos»: the book, with its chapters */
export function SetRow({ t, set, onAt }: { t: T; set: VerseSet; onAt: (at: VersesAt) => void }) {
  return (
    <div className="verse-work">
      <strong>
        {set.title}
        <em>{countOf(t, set, set.verses)}</em>
      </strong>
      <span>
        {set.songs && (
          <button className="pick" title={t.versesAZHint} onClick={() => openAZ(set, onAt)}>
            <ArrowDownAZ size={15} /> {t.versesAZ}
          </button>
        )}
        {set.parts.map((p) => {
          const { n, name } = numbered(p.name);
          return (
            <button key={p.name} className="pick" title={[n && t.versesChapterN(n), set.songs ? t.versesSongs(p.sections.length) : "", countOf(t, set, p.verses)].filter(Boolean).join(" · ")} onClick={() => onAt({ set: set.doc, part: p.name })}>
              {n && <small className="vs-n">{n}</small>} {name}
            </button>
          );
        })}
      </span>
    </div>
  );
}

/** «Versos › Śrī Ślokāmṛtam › Guru-tattva»; and on a sheet, that has its name on top, only the numbers: «… › 1 › 3» */
function SetCrumbs({ t, set, part, section, onAt }: { t: T; set: VerseSet; part?: SetPart; section?: SetSection; onAt: OnAt }) {
  const whole = set.parts.length === 1; // (a book that is not divided)
  const chapter = numbered(part?.name ?? "");
  const topic = numbered(section?.name ?? "").n;
  return (
    <span className="verse-crumbs">
      <button onClick={() => onAt()}>{t.verses}</button>
      <ChevronRight size={15} />
      {(whole ? section?.name : part) ? <button onClick={() => onAt({ set: set.doc })}>{set.title}</button> : <span>{set.title}</span>}
      {part && !whole && (
        <>
          <ChevronRight size={15} />
          {section?.name ? (
            <button title={chapter.name} onClick={() => onAt({ set: set.doc, part: part.name })}>
              {chapter.n || chapter.name}
            </button>
          ) : (
            <span>{(section && chapter.n) || chapter.name}</span>
          )}
        </>
      )}
      {topic && (
        <>
          <ChevronRight size={15} />
          <span>{topic}</span>
        </>
      )}
    </span>
  );
}

// what was typed in the list by the alphabet and how far down it was: back from a song, it is as it was
let azWas = { typed: "", only: false, top: 0 };
const openAZ = (set: VerseSet, onAt: (at: VersesAt) => void) => {
  azWas = { typed: "", only: false, top: 0 };
  onAt({ set: set.doc, az: true });
};

/** «By topic | A–Z» */
const SetTabs = ({ t, set, az, onAt }: { t: T; set: VerseSet; az: boolean; onAt: OnAt }) => (
  <div className="seg small">
    <button className={az ? "" : "on"} onClick={() => onAt({ set: set.doc })}>
      {t.versesByTopic}
    </button>
    <button className={az ? "on" : ""} title={t.versesAZHint} onClick={() => openAZ(set, onAt)}>
      {t.versesAZ}
    </button>
  </div>
);

/** All the songs of a book by the alphabet, with a box to find one by its name, how it begins or its author. */
function SongsAZ({ t, set, audio, onAt }: { t: T; set: VerseSet; audio: SongAudio | null; onAt: OnAt }) {
  const every = useMemo(() => songsAZ(set), [set]);
  const [typed, setTyped] = useState(azWas.typed);
  /** only those that can be listened to */
  const [only, setOnly] = useState(azWas.only);
  const heard = useMemo(() => every.filter((s) => audio?.of.has(audio.all.keyAt(s.at))), [every, audio]);
  const songs = only && audio ? heard : every;
  const shown = useMemo(() => findSongs(songs, typed), [songs, typed]);
  const list = useRef<HTMLDivElement>(null);
  const find = useRef<HTMLInputElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const picker = useSongPicker(t, audio ?? null);
  const page = () => list.current?.closest(".verses-page");
  useEffect(() => {
    find.current?.focus({ preventScroll: true });
    const { top } = azWas;
    // (after the page has gone to its top, as it does with every one)
    const wait = requestAnimationFrame(() => page()?.scrollTo({ top }));
    return () => cancelAnimationFrame(wait);
  }, []);
  const open = (at: SetAt) => {
    azWas = { typed, only, top: page()?.scrollTop ?? 0 };
    onAt(at);
  };
  const letters = typed.trim() ? [] : [...new Set(songs.map((s) => s.letter))];
  const goLetter = (l: string) => {
    const box = page(), el = list.current?.querySelector(`[data-letter="${CSS.escape(l)}"]`);
    if (box && el && head.current) box.scrollTo({ top: box.scrollTop + el.getBoundingClientRect().top - head.current.getBoundingClientRect().bottom - 4 });
  };
  return (
    <>
      <PageHead t={t} icon={Quote} title={<SetCrumbs t={t} set={set} onAt={onAt} />} sub={typed.trim() ? t.versesSongsOf(shown.length, songs.length) : t.versesSongs(songs.length)} actions={
          <>
            {heard.length > 0 && (
              <label className="pick" title={t.song.onlyHint}>
                <input type="checkbox" checked={only} onChange={(e) => (setOnly(e.target.checked), page()?.scrollTo({ top: 0 }))} />
                <Music size={14} /> {t.song.only(heard.length)}
              </label>
            )}
            <SetTabs t={t} set={set} az onAt={onAt} />
          </>
        }
      />
      <div className="vs-find" ref={head}>
        <div className="person-filter">
          <Search size={14} />
          <input
            ref={find}
            value={typed}
            placeholder={t.versesFindSong}
            spellCheck={false}
            onChange={(e) => {
              setTyped(e.target.value);
              page()?.scrollTo({ top: 0 });
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && typed.trim() && shown[0]) open(shown[0].at);
              if (e.key === "Escape" && typed) setTyped("");
            }}
          />
          {typed && (
            <button className="icon-btn" title={t.clearSearch} onClick={() => setTyped("")}>
              <X size={13} />
            </button>
          )}
        </div>
        {letters.length > 1 && (
          <div className="rec-letters">
            {letters.map((l) => (
              <button key={l} onClick={() => goLetter(l)}>
                {l}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="verse-chapters songs" ref={list}>
        {(letters.length ? letters : [""]).map((l) => (
          <section key={l}>
            {l && <h2 data-letter={l}>{l}</h2>}
            {shown.filter((s) => !l || s.letter === l).map((s) => (
              <Row t={t} key={`${s.at.part}|${s.at.section ?? ""}`} name={s.name} first={s.first} author={s.author} count={countOf(t, set, s.verses)} onClick={() => open(s.at)} audio={audio} at={s.at} onAdd={picker.open} />
            ))}
          </section>
        ))}
      </div>
      {!shown.length && <p className="muted">{t.versesNoSong}</p>}
      {picker.dialog}
    </>
  );
}

/** One of these books: its chapters, the topics or the songs of one of them, and the verses, as the book has them. */
export function VerseSets({ t, sets, at, fontSize, onAt, onVerse, onOpenDoc }: { t: T; sets: VerseSet[]; at: SetAt; fontSize: number; onAt: OnAt; onVerse: (v: VerseKey) => void; onOpenDoc: OpenDoc }) {
  const { set, part, section } = readSet(sets, at);
  const audio = useSongAudio(set?.songs ? sets : undefined);
  const picker = useSongPicker(t, audio);
  if (!set) return <PageHead t={t} icon={Quote} title={t.verses} sub={t.versesNothing} />;
  if (part && section) return <Sheet key={section.ordinal} t={t} set={set} part={part} section={section} audio={audio} fontSize={fontSize} onAt={onAt} onVerse={onVerse} onOpenDoc={onOpenDoc} />;
  if (at.az && set.songs) return <SongsAZ t={t} set={set} audio={audio} onAt={onAt} />;
  const sub = part ? [set.songs ? t.versesSongs(part.sections.length) : t.versesTopics(part.sections.length), countOf(t, set, part.verses)] : [countOf(t, set, set.verses)];
  return (
    <>
      <PageHead t={t} icon={Quote} title={<SetCrumbs t={t} set={set} part={part} onAt={onAt} />} sub={sub.join(" · ")} actions={set.songs && (!part || set.parts.length === 1) && <SetTabs t={t} set={set} az={false} onAt={onAt} />} />
      <div className={`verse-chapters${set.songs ? " songs" : ""}`}>
        {part
          ? grouped(part.sections).map((g) => (
              <section key={g.sections[0].ordinal}>
                {g.group && <h2>{g.group}</h2>}
                {g.sections.map((s) => (
                  <Row t={t} key={s.ordinal} name={s.name} first={firstLine(s)} author={s.author} count={countOf(t, set, s.verses)} onClick={() => onAt(placeOf(set, part, s))} audio={audio} at={placeOf(set, part, s)} onAdd={picker.open} />
                ))}
              </section>
            ))
          : set.parts.map((p) => <Row t={t} key={p.name} name={p.name} count={countOf(t, set, p.verses)} onClick={() => onAt({ set: set.doc, part: p.name })} />)}
      </div>
      {picker.dialog}
    </>
  );
}

/** a chapter, a topic or a song; and who sings the song `at`, or (`onAdd`) a button to put a recording of it */
export function Row({ t, name, first, author, count, onClick, audio, at, onAdd, seen }: { t: T; name: string; /** how the song begins */ first?: string; author?: string; count?: string; onClick: () => void; audio?: SongAudio | null; at?: SetAt; onAdd?: (name: string, at: SetAt) => void; /** its words are beside the list */ seen?: boolean }) {
  const now = useNow();
  const { n, name: called } = numbered(name);
  const sung = at && audio ? (audio.of.get(audio.all.keyAt(at)) ?? []) : null;
  const row = (
    <button onClick={onClick}>
      <b>{n}</b>
      <span>
        {called}
        {first && <small className="vs-first">{first}</small>}
        {author && <small>{author.replace(/ +\n/g, "\n")}</small>}
      </span>
      <em>{count}</em>
    </button>
  );
  if (!sung) return row;
  return (
    <div className={`vs-song${seen ? " seen" : ""}`}>
      {row}
      <SongPlay t={t} audio={audio!} list={sung} name={called} at={at!} now={now} onAdd={onAdd && (() => onAdd(name, at!))} />
    </div>
  );
}

function Sheet({ t, set, part, section, audio, fontSize, onAt, onVerse, onOpenDoc }: { t: T; set: VerseSet; part: SetPart; section: SetSection; audio: SongAudio | null; fontSize: number; onAt: OnAt; onVerse: (v: VerseKey) => void; onOpenDoc: OpenDoc }) {
  const [items, setItems] = useState<SetItem[] | null>(null);
  const [words, setWords] = usePersisted("versesWords", false);
  useEffect(() => {
    let alive = true;
    api.verseSetSection(set.doc, section.ordinal).then((l) => alive && setItems(l), () => alive && setItems([]));
    return () => void (alive = false);
  }, [set.doc, section.ordinal]);
  const [before, after] = setSteps(set, section);
  const here = placeOf(set, part, section);
  /** the other books that have this song */
  const others = audio?.all.places.get(audio.all.keyAt(here))?.filter((p) => p.at.set !== set.doc) ?? [];
  const book = () => onOpenDoc(set.doc, section.ordinal);
  const at = numbered(section.name || part.name);
  const steps = (named: boolean) => (
    <>
      <button className="btn ghost" disabled={!before} onClick={() => before && onAt(before.at)} title={before?.name}>
        <ChevronLeft size={15} /> {named && <span>{before?.name}</span>}
      </button>
      <button className="btn ghost" disabled={!after} onClick={() => after && onAt(after.at)} title={after?.name}>
        {named && <span>{after?.name}</span>} <ChevronRight size={15} />
      </button>
    </>
  );
  return (
    <>
      <div className="verse-head">
        <PageHead
          t={t}
          icon={Quote}
          title={<SetCrumbs t={t} set={set} part={part} section={section} onAt={onAt} />}
          sub={countOf(t, set, section.verses)}
          actions={
            <>
              {items?.some((i) => i.kind === "verse" && i.synonyms) && (
                <button className={`btn ghost${words ? " active" : ""}`} aria-pressed={words} onClick={() => setWords(!words)} title={t.versesWords}>
                  <WholeWord size={16} />
                </button>
              )}
              <button className="btn ghost" onClick={book} title={t.versesOpen}>
                <BookOpen size={15} />
              </button>
              {steps(false)}
            </>
          }
        />
      </div>
      {!items && <p className="muted">…</p>}
      {items && (
        <article className="verse-sheet verse-list verse-set" style={{ fontSize: letterSize(fontSize) }}>
          <header>
            <p>{section.name && set.parts.length > 1 ? `${set.title} · ${numbered(part.name).name}` : set.title}</p>
            <h1>{at.name}</h1>
            {section.author && <p>{section.author.replace(/ +\n/g, "\n")}</p>}
          </header>
          {audio && <SongSounds t={t} audio={audio} name={section.name || part.name} at={here} />}
          {others.length > 0 && (
            <p className="vs-also">
              {t.song.alsoIn}
              {others.map((p) => (
                <button key={`${p.at.set}|${p.at.section ?? p.at.part}`} onClick={() => onAt(p.at)}>
                  {p.title}
                </button>
              ))}
            </p>
          )}
          {items.map((it, i) =>
            it.kind === "title" ? (
              <h2 key={i} dangerouslySetInnerHTML={{ __html: renderMarkdown(it.text) }} />
            ) : it.kind === "note" ? (
              <div key={i} className="vs-note" dangerouslySetInnerHTML={{ __html: renderMarkdown(it.text) }} />
            ) : (
              <SetVerse key={i} t={t} v={it} words={words} open={() => (it.id ? onVerse({ id: it.id }) : book())} />
            ),
          )}
        </article>
      )}
      {items && <div className="verse-steps named">{steps(true)}</div>}
    </>
  );
}

/** A verse as the book has it: its reference (or its number in the song), its lines, and what it means; a click, and its page. */
export function SetVerse({ t, v, words, open }: { t: T; v: Extract<SetItem, { kind: "verse" }>; words: boolean; open: () => void }) {
  const stanza = isStanza(v.label);
  const go = () => !window.getSelection()?.toString() && open(); // (words were being chosen, to copy them)
  return (
    <div className={`vl-verse${stanza ? "" : " whole"}`} role="button" tabIndex={0} title={v.id ? t.versesOpenHere : t.versesOpen} onClick={go} onKeyDown={(e) => e.key === "Enter" && open()}>
      {stanza && <b>{v.label}</b>}
      <div>
        {!stanza && v.label && <p className="vs-ref">{pageRef(v.label)}</p>}
        {/* (several stanzas with one translation: a blank line between them) */}
        {v.lines.split(/\n\s*\n/).map((s, k) => (
          <p key={k} className="vl-lines">
            {s.split("\n").map((l, j) => (
              <span key={j}>{l}</span>
            ))}
          </p>
        ))}
        {words && v.synonyms && <div className="vs-words" dangerouslySetInnerHTML={{ __html: renderMarkdown(v.synonyms) }} />}
        {v.translation && <div className="vl-tr" dangerouslySetInnerHTML={{ __html: renderMarkdown(v.translation) }} />}
        {v.refs && <p className="vl-more">{v.refs}</p>}
      </div>
    </div>
  );
}
