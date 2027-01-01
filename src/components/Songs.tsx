// «Canciones», with its own button in the bar since 29-12-2026 (it was a tab of «Audios y Vídeos»):
// what can be listened to, by the songs of the books (who sings each one, and a click to its words in «Versos») or by who sings
// (all the recordings, one after another); those of no song of the books, to put them somewhere (LooseSongs.tsx); and all the song
// books of the library. The words of a song are seen beside the list, without leaving it (Whisper, 31-12-2026: «cuando selecciono una
// canción con letra parece que se va a Versos»); new recordings, several at once, with «Añadir» or dropped here (AddSongs.tsx).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, BookOpen, FolderInput, FolderOpen, Music, Pause, Play, Plus, Quote, RotateCw, Search, X } from "lucide-react";
import { DocListItem, libUrl, SONGS_LIB, VerseSet } from "../api";
import { clock, player, useNow } from "../audioPlayer";
import type { Term } from "../fold";
import type { T } from "../i18n";
import { bySinger, fileName, findSung, hasWhole, Sung } from "../songAudio";
import { songBooks, wordsOf } from "../songBooks";
import type { VersesAt } from "../verseRefs";
import { findSongs, numbered, placeOf, SetAt, written } from "../verseSets";
import { AddSongs } from "./AddSongs";
import { useMediaKeys } from "./audios/Transport";
import { ROOM, useSplit } from "./Beside";
import { SongPane } from "./ItemPane";
import { LooseSongs, usePlacer } from "./LooseSongs";
import { PageHead } from "./PageHead";
import { changeFolder, singer, SongAudio, useSongAudio, useSongPicker } from "./SongAudio";
import { BookActs, SongBookCovers, SongBookHits, SungAt } from "./SongBooks";
import { NamePencil, useNamer } from "./SongName";
import { Row, useVerseSets } from "./VerseSets";

/** the books that are song by song (none: only by who sings) and the recordings of their songs (null: being read) */
export function useSongs(again?: unknown): { sets: VerseSet[]; /** those that are no song books too */ all: VerseSet[]; audio: SongAudio } | null {
  const sets = useVerseSets(again);
  const audio = useSongAudio(sets ?? undefined);
  const songs = useMemo(() => sets?.filter((s) => s.songs), [sets]);
  return useMemo(() => (sets && songs && audio ? { sets: songs, all: sets, audio } : null), [sets, songs, audio]);
}

interface Was {
  by: "song" | "singer" | "loose" | "book";
  /** of the songs, those that can be listened to, those that cannot, or all */
  which: "with" | "without" | "all";
  /** whose recordings (null: the list of who sings) */
  singer: string | null;
  /** of those of no song, which group («»: those that are nowhere yet) */
  group: string;
  typed: string;
  top: number;
  /** the song whose words are beside the list */
  song: SetAt | null;
}
// back from the words of a song, the page is as it was
let was: Was = { by: "song", which: "with", singer: null, group: "", typed: "", top: 0, song: null };
const MOST = 200;
const NONE: never[] = [];

const sameSong = (a: SetAt | null, b: SetAt) => a?.set === b.set && a.section === b.section && a.part === b.part;
/** what is to be shown on coming in: a singer or a song (from the bar at the bottom), or the files dropped on the page */
export interface SongsAsk {
  singer?: string;
  at?: SetAt;
  files?: string[];
  n: number;
}

export function Songs({ t, docs, by, room, fontSize, onVerses, onOpenDoc, bookActs }: { t: T; bookActs: BookActs; docs: DocListItem[]; by?: SongsAsk; /** the width there is */ room: number; fontSize: number; /** a place of «Versos» */ onVerses: (at?: VersesAt) => void; onOpenDoc: (docId: number, ordinal?: number, terms?: Term[]) => void }) {
  const read = useSongs(docs);
  const audio = read?.audio;
  const now = useNow();
  const asked = (): Partial<Was> => (by?.at ? { song: by.at, top: was.top } : by?.singer !== undefined ? { by: "singer", singer: by.singer, typed: "", top: 0, song: null } : {});
  const [at, setAt] = useState<Was>(() => ({ ...was, ...asked() }));
  const go = (next: Partial<Was>) => setAt((a) => (was = { ...a, top: 0, ...next }));
  /** the files to be added (null: nothing is being added) */
  const [adding, setAdding] = useState<string[] | null>(null);
  useEffect(() => {
    if (!by) return;
    if (by.files) setAdding(by.files);
    else go(asked());
  }, [by?.n]); // eslint-disable-line react-hooks/exhaustive-deps
  /** the words of a song (or a song book), beside; the list stays where it is */
  const onWords = (song: SetAt | null) => go({ song, top: was.top });
  const box = useRef<HTMLDivElement>(null), head = useRef<HTMLDivElement>(null);
  const ready = !!read;
  useLayoutEffect(() => {
    if (ready) box.current?.scrollTo({ top: was.top });
  }, [ready, at]);
  // (the list is narrower with the words beside it, and its songs lower: the one that is seen is not lost)
  const split = useSplit("songsW", room, room - Math.min(room * 0.52, 980));
  const beside = !!at.song && room >= ROOM, seen = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const el = box.current?.querySelector<HTMLElement>(".seen") ?? (seen.current?.isConnected ? seen.current : null);
    seen.current = el;
    el?.scrollIntoView({ block: "nearest" });
  }, [ready, at.song, beside]);
  useMediaKeys(() => {}, () => {});

  const every = audio?.all.songs ?? NONE;
  const places = useMemo(() => new Map(every.map((s) => [s.key, s.at])), [every]);
  const singers = useMemo(() => (audio ? bySinger(audio.auto, audio.choices, audio.names) : NONE), [audio]);
  /** the song that is in a page of a song book */
  const songAt = useMemo(() => {
    const by = new Map<string, SungAt>();
    for (const set of read?.sets ?? []) for (const part of set.parts) for (const s of part.sections) {
      const at = placeOf(set, part, s), key = audio?.all.keyAt(at);
      if (key) by.set(`${set.doc}|${s.ordinal}`, { key, at, name: audio?.names.get(key) ?? numbered(s.name).name });
    }
    return (docId: number, ordinal: number) => by.get(`${docId}|${ordinal}`) ?? null;
  }, [read?.sets, audio?.all]); // eslint-disable-line react-hooks/exhaustive-deps
  const picker = useSongPicker(t, audio ?? null);
  const namer = useNamer(t, audio ?? null);
  // the songs and who sings them, found by that too
  const songs = useMemo(
    () =>
      every.map((s) => {
        const who = [...new Set((audio?.of.get(s.key) ?? []).map((r) => singer(t, r)))];
        return { ...s, who: who.join(" · "), heard: who.length > 0, sungBy: ` ${s.words} ${written(who.join(" "))}` };
      }),
    [every, audio, t],
  );
  const heard = useMemo(() => songs.filter((s) => s.heard), [songs]);
  const typed = at.typed.trim();
  const shown = useMemo(() => {
    if (!typed) return at.which === "all" ? songs : songs.filter((s) => s.heard === (at.which === "with"));
    // (looking for one, those that nobody sings too, after: that is where a recording is missing)
    const among = at.which === "without" ? songs.filter((s) => !s.heard) : [...heard, ...songs.filter((s) => !s.heard)];
    const own = new Set(findSongs(among, typed) as typeof songs);
    const found = [...own, ...among.filter((s) => !own.has(s) && hasWhole(s.sungBy, typed))];
    return [...found.filter((s) => s.heard), ...found.filter((s) => !s.heard)];
  }, [songs, heard, typed, at.which]);
  const all = useMemo(() => singers.flatMap((s) => s.list), [singers]);
  const total = all.length;
  const noSong = useMemo(() => all.filter((r) => !r.keys.length), [all]);
  const placer = usePlacer(t, audio ?? null, songs, noSong);
  const sets = read?.sets;
  const books = useMemo(() => songBooks(docs, sets?.map((s) => s.doc)), [docs, sets]);
  const anyBook = books.folder.length + books.others.length > 0;
  const byBook = at.by === "book" && anyBook;
  const bySong = at.by === "song" && songs.length > 0;
  const isLoose = at.by === "loose";
  const his = singers.find((s) => s.singer === at.singer);
  // looking among the songs: the recordings that are of none of them, after
  const loose = bySong ? (typed ? findSung(noSong, typed) : NONE) : typed && !his ? findSung(all, typed) : findSung(his?.list ?? NONE, typed);

  const listed = useMemo(() => (bySong && typed ? new Set(shown.map((s) => s.key)) : undefined), [bySong, typed, shown]);
  const hits = (not?: Set<string>) => <SongBookHits t={t} books={books} typed={typed} onOpenDoc={onOpenDoc} songAt={songAt} onSong={onWords} not={not} />;
  /** the singers called so, before their recordings */
  const called = at.by === "singer" && typed && !his ? singers.filter((s) => hasWhole(` ${written(singer(t, s))}`, typed)) : at.by === "singer" && !his ? singers : NONE;
  const letters = bySong && !typed ? [...new Set(shown.map((s) => s.letter))] : [];
  const goLetter = (l: string) => {
    const el = box.current?.querySelector(`[data-letter="${CSS.escape(l)}"]`);
    if (el && head.current) box.current!.scrollBy({ top: el.getBoundingClientRect().top - head.current.getBoundingClientRect().bottom - 4 });
  };
  const play = (list: Sung[], i: number) =>
    player.play(
      list.map((r) => ({ rel: r.rel, url: libUrl(SONGS_LIB, r.rel), title: r.title, sub: [singer(t, r), r.note].filter(Boolean).join(" · "), song: { at: places.get(r.keys[0]), by: r.singer } })),
      i,
    );
  const recording = (r: Sung, i: number, list: Sung[]) => {
    const on = r.rel === now.rel;
    const words = places.get(r.keys[0]);
    return (
      <div key={r.rel} className={`vs-song sung${on ? " on" : ""}${words && at.song && sameSong(at.song, words) ? " seen" : ""}`}>
        <button title={fileName(r.rel)} onClick={() => play(list, i)}>
          {on && now.playing ? <Pause size={15} /> : <Play size={15} />}
          <span>
            {r.title}
            {(!his || r.note) && <small>{[his ? "" : singer(t, r), r.note].filter(Boolean).join(" · ")}</small>}
          </span>
          {audio!.lengths[r.rel] > 0 && <em>{clock(audio!.lengths[r.rel])}</em>}
        </button>
        <NamePencil t={t} onClick={() => namer.open(r.rel)} />
        {words ? (
          <button className="icon-btn" title={t.au.toWords} onClick={() => onWords(words)}>
            <Quote size={14} />
          </button>
        ) : (
          <>
            {!r.keys.length && (
              <button className="icon-btn" title={t.song.putHint} onClick={() => placer.open(r)}>
                <FolderInput size={14} />
              </button>
            )}
            {anyBook && (
              <button className="icon-btn" title={t.song.findWords} onClick={() => go({ by: "book", typed: wordsOf(r.title) })}>
                <BookOpen size={14} />
              </button>
            )}
          </>
        )}
      </div>
    );
  };
  const cards = (l: typeof singers) => (
    <div className="singers">
      {l.map((s) => (
        <button key={s.singer} className={s.list.some((r) => r.rel === now.rel) ? "on" : ""} onClick={() => go({ singer: s.singer, typed: "" })}>
          <b>{singer(t, s)}</b>
          <small>{t.song.recordings(s.list.length)}</small>
        </button>
      ))}
    </div>
  );
  const recordings = (list: Sung[]) => (
    <>
      <div className="verse-chapters songs">{list.slice(0, MOST).map((r, i) => recording(r, i, list))}</div>
      {list.length > MOST && <p className="muted">{t.song.more(list.length - MOST)}</p>}
    </>
  );

  return (
    <div className={`songs-split${at.song ? (beside ? " beside" : " over") : ""}`}>
    <div className="audios songs-page" ref={box} style={beside ? { flex: `0 0 ${split.width}px` } : undefined} onScroll={(e) => ready && (was.top = e.currentTarget.scrollTop)}>
      <PageHead
        t={t}
        icon={Music}
        title={t.songs}
        sub={read ? [heard.length > 0 && t.versesSongs(heard.length), t.song.recordings(total)].filter(Boolean).join(" · ") : t.au.loading}
        actions={
          audio && (
            <>
              {(songs.length > 0 || anyBook) && (
                <div className="seg small">
                  {songs.length > 0 && (
                    <button className={bySong ? "on" : ""} onClick={() => go({ by: "song" })}>
                      {t.song.bySong}
                    </button>
                  )}
                  <button className={bySong || byBook || isLoose ? "" : "on"} onClick={() => go({ by: "singer", singer: null })}>
                    {t.song.bySinger}
                  </button>
                  {(noSong.length > 0 || isLoose) && (
                    <button className={isLoose ? "on" : ""} title={t.song.noSongHint} onClick={() => (placer.forget(), go({ by: "loose" }))}>
                      {t.song.noSong(noSong.length)}
                    </button>
                  )}
                  {anyBook && (
                    <button className={byBook ? "on" : ""} title={t.song.booksHint} onClick={() => go({ by: "book" })}>
                      {t.song.books}
                    </button>
                  )}
                </div>
              )}
              {audio.folder && !audio.missing && (
                <button className="btn small" title={t.song.addNewHint} onClick={() => setAdding([])}>
                  <Plus size={15} /> {t.song.addShort}
                </button>
              )}
              <button className="icon-btn" onClick={audio.read} title={t.au.rescan}>
                <RotateCw size={16} />
              </button>
              <button className="icon-btn" onClick={() => void changeFolder(t, audio)} title={audio.folder ? `${t.song.folder} · ${audio.folder}` : t.song.folder}>
                <FolderOpen size={16} />
              </button>
            </>
          )
        }
      />
      {audio && (!audio.folder || audio.missing) ? (
        <div className="au-empty">
          <p>{audio.folder ? t.au.missing(audio.folder) : t.song.noFolder}</p>
          <button className="btn" onClick={() => void changeFolder(t, audio)}>
            <FolderOpen size={15} /> {t.au.chooseFolder}
          </button>
        </div>
      ) : (
        audio && (
          <>
            <div className="vs-find" ref={head}>
              <div className="person-filter">
                <Search size={14} />
                <input value={at.typed} placeholder={byBook ? t.song.findInBooks : bySong ? t.song.findAll : t.song.find} spellCheck={false} onChange={(e) => go({ typed: e.target.value })} onKeyDown={(e) => e.key === "Escape" && at.typed && go({ typed: "" })} />
                {at.typed && (
                  <button className="icon-btn" title={t.clearSearch} onClick={() => go({ typed: "" })}>
                    <X size={13} />
                  </button>
                )}
              </div>
              {bySong && (
                <div className="songs-which">
                  {([["with", t.song.only(heard.length)], ["without", t.song.without(songs.length - heard.length)], ["all", t.song.all(songs.length)]] as const).map(([which, name]) => (
                    <button key={which} className={at.which === which ? "on" : ""} onClick={() => go({ which })}>
                      {name}
                    </button>
                  ))}
                </div>
              )}
              {letters.length > 1 && (
                <div className="rec-letters">
                  {letters.map((l) => (
                    <button key={l} onClick={() => goLetter(l)}>
                      {l}
                    </button>
                  ))}
                </div>
              )}
              {at.by === "singer" && his && (
                <div className="songs-of">
                  <button className="btn ghost small" onClick={() => go({ singer: null, typed: "" })}>
                    <ArrowLeft size={14} /> {t.song.allSingers}
                  </button>
                  <h2>{singer(t, his)}</h2>
                  <span className="muted small">{t.song.recordings(his.list.length)}</span>
                  <button className="btn small" disabled={!loose.length} onClick={() => play(loose, 0)}>
                    <Play size={14} /> {t.au.playAll}
                  </button>
                </div>
              )}
            </div>
            {byBook ? (
              <>
                <SongBookCovers t={t} books={books} typed={typed} songs={new Map(read!.sets.map((s) => [s.doc, { sub: t.versesSongs(s.parts.reduce((n, p) => n + p.sections.length, 0)), open: () => onWords({ set: s.doc, az: true }) }]))} onOpenDoc={onOpenDoc} acts={bookActs} />
                {hits()}
              </>
            ) : isLoose ? (
              <LooseSongs t={t} audio={audio} all={all} songs={songs} placer={placer} group={at.group} onGroup={(group) => go({ group, typed: "" })} typed={typed} onPlay={play} onName={namer.open} />
            ) : bySong ? (
              <>
                <div className="verse-chapters songs">
                  {(letters.length ? letters : [""]).map((l) => (
                    <section key={l}>
                      {l && <h2 data-letter={l}>{l}</h2>}
                      {shown.filter((s) => !l || s.letter === l).map((s) => (
                        <Row t={t} key={`${s.at.set}|${s.at.part}|${s.at.section ?? ""}`} name={s.name} first={s.first} author={s.who} onClick={() => onWords(s.at)} audio={audio} at={s.at} onAdd={picker.open} seen={!!at.song && sameSong(at.song, s.at)} />
                      ))}
                    </section>
                  ))}
                </div>
                {loose.length > 0 && (
                  <>
                    <h2 className="songs-loose">
                      {t.song.loose} <span className="muted small">({loose.length})</span>
                    </h2>
                    {recordings(loose)}
                  </>
                )}
                {!shown.length && !loose.length && <p className="muted">{t.song.nothing}</p>}
                {anyBook && hits(listed)}
              </>
            ) : his || typed ? (
              <>
                {called.length > 0 && cards(called)}
                {recordings(loose)}
                {!loose.length && !called.length && <p className="muted">{t.song.nothing}</p>}
              </>
            ) : (
              cards(called)
            )}
          </>
        )
      )}
      {picker.dialog}
      {placer.dialog}
      {namer.dialog}
      {adding && audio && (
        <AddSongs
          key={adding.join("|")}
          t={t}
          audio={audio}
          files={adding}
          onClose={() => setAdding(null)}
          onDone={(key) => {
            setAdding(null);
            // the song they were put in, or where those of none are
            const song = every.find((s) => s.key === key);
            go(song ? { song: song.at } : { by: "loose", group: "", typed: "", song: null });
          }}
        />
      )}
    </div>
      {beside && read && split.line}
      {at.song && read && (
        <aside className="song-side">
          <button className="btn ghost song-side-x" title={t.song.closeWords} aria-label={t.song.closeWords} onClick={() => onWords(null)}>
            {beside ? <X size={15} /> : <><ArrowLeft size={15} /> {t.songs}</>}
          </button>
          <SongPane t={t} sets={read.all} at={at.song} fontSize={fontSize} onVerses={onVerses} onOpenDoc={onOpenDoc} onAt={onWords} />
        </aside>
      )}
    </div>
  );
}
