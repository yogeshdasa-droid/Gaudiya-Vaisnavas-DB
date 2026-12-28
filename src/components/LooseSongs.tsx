// «Sin canción», in «Canciones»: the recordings that are of no song of the books, to listen to them and put each one somewhere
// (Whisper, 26-12-2026). By groups: those that are nowhere yet, the first, each one with the songs that sound like it (a click
// puts it there) and «Poner en…», for any other song or a group. What has been put stays in its row, to be undone, until another
// group is looked at.
import { useCallback, useMemo, useRef, useState } from "react";
import { Check, FolderInput, Pause, Pencil, Play, Search, Undo2 } from "lucide-react";
import { libUrl, SONGS_LIB } from "../api";
import { clock, player, useNow } from "../audioPlayer";
import { foldName } from "../fold";
import type { T } from "../i18n";
import { fileName, findSung, SongChoices, Sung } from "../songAudio";
import { GROUPS, heardAs, isOurs, nearGroups, nearSongs, ownGroups, placed, putBack, putInGroup, putInSong, renameGroup } from "../looseSongs";
import { findSongs, Song } from "../verseSets";
import { singer, SongAudio } from "./SongAudio";
import { NamePencil } from "./SongName";
import { Modal } from "./ui";

type OneSong = Song & { key: string; who: string };
interface Done {
  /** where it was put, as it is said */
  where: string;
  /** the group it was in: its row stays there */
  from: string;
  rels: string[];
  was: SongChoices;
}
const NOTHING: Map<string, Done> = new Map();
const MOST = 60;

export const groupName = (t: T, group: string) => (isOurs(group) ? t.song.groups[group] : group || t.song.toPut);

/** To put the recordings that are of no song somewhere: what has been put, to be undone, and the dialog. */
export function usePlacer(t: T, audio: SongAudio | null, songs: OneSong[], loose: Sung[]) {
  const [done, setDone] = useState(NOTHING);
  const [of, setOf] = useState<Sung | null>(null);
  const names = audio?.names;
  const put = (rels: string[], to: { song: string } | { group: string }) => {
    if (!audio) return;
    const was = audio.choices, next = "song" in to ? putInSong(was, audio.auto, rels[0], to.song) : putInGroup(was, audio.auto, rels, to.group);
    const one: Done = { where: "song" in to ? (names!.get(to.song) ?? to.song) : groupName(t, placed(next, rels[0])), from: placed(was, rels[0]), rels, was };
    audio.setChoices(next);
    setDone(new Map([...done, ...rels.map((r) => [r, one] as const)]));
  };
  const undo = (one: Done) => {
    if (!audio) return;
    audio.setChoices(putBack(audio.choices, one.was, one.rels));
    setDone(new Map([...done].filter(([rel]) => !one.rels.includes(rel))));
  };
  const forget = useCallback(() => setDone(NOTHING), []);
  const dialog = of && audio && <PlaceDialog t={t} audio={audio} r={of} songs={songs} loose={loose} onPut={(rels, to) => (put(rels, to), setOf(null))} onClose={() => setOf(null)} />;
  return { done, put, undo, forget, open: setOf, dialog };
}
export type Placer = ReturnType<typeof usePlacer>;

export function LooseSongs({ t, audio, all, songs, placer, group, onGroup, typed, onPlay, onName }: { t: T; audio: SongAudio; /** all the recordings */ all: Sung[]; songs: OneSong[]; placer: Placer; group: string; onGroup: (g: string) => void; typed: string; onPlay: (list: Sung[], i: number) => void; /** its title and who sings it, to be changed */ onName: (rel: string) => void }) {
  const now = useNow();
  const { choices, auto } = audio;
  const { done } = placer;
  const [renaming, setRenaming] = useState<string | null>(null);
  const loose = useMemo(() => all.filter((r) => !r.keys.length), [all]);
  const own = ownGroups(choices);
  const count = new Map<string, number>();
  for (const r of loose) count.set(placed(choices, r.rel), (count.get(placed(choices, r.rel)) ?? 0) + 1);
  // (one that has just been left with none is still there, to undo it)
  const left = [...done.values()].some((d) => d.from === group);
  const groups = ["", ...GROUPS, ...own, ...(left && !isOurs(group) && !own.includes(group) ? [group] : [])].filter((g, i, l) => l.indexOf(g) === i && (!g || count.get(g) || (left && g === group)));
  const at = groups.includes(group) ? group : "";
  // (looking for one, in all of them)
  const some = typed ? findSung(all.filter((r) => !r.keys.length || done.has(r.rel)), typed) : all.filter((r) => (done.has(r.rel) ? done.get(r.rel)!.from === at : !r.keys.length && placed(choices, r.rel) === at));
  const first = useMemo(() => new Map(songs.map((s) => [s.key, s])), [songs]);
  // the songs that sound like each one, looked for once
  const found = useRef<{ of: SongAudio["auto"]; near: Map<string, string[]> }>({ of: auto, near: new Map() });
  if (found.current.of !== auto) found.current = { of: auto, near: new Map() };
  const near = (rel: string) => {
    const as = heardAs(choices, rel), l = found.current.near.get(as) ?? nearSongs(as, audio.all.known, 3, choices.of?.[rel] ? auto.get(rel) : []);
    found.current.near.set(as, l);
    return l;
  };
  // (of those to be placed, the ones that sound like a song before: a click and that is it)
  const rows = typed || at ? some : [...some.filter((r) => near(r.rel).length), ...some.filter((r) => !near(r.rel).length)];
  const go = (g: string) => {
    setRenaming(null);
    placer.forget();
    onGroup(g);
  };
  const rename = () => {
    if (renaming?.trim() && renaming.trim() !== at) {
      audio.setChoices(renameGroup(choices, at, renaming));
      onGroup(renaming.trim());
    }
    setRenaming(null);
  };
  return (
    <>
      <div className="songs-which">
        {groups.map((g) => (
          <button key={g} className={!typed && g === at ? "on" : ""} onClick={() => go(g)}>
            {groupName(t, g)} ({count.get(g) ?? 0})
          </button>
        ))}
      </div>
      <div className="loose-head">
        <p className="muted small">{typed ? t.song.recordings(rows.length) : at ? t.song.groupHint : count.get("") ? t.song.looseHint : t.song.allPut}</p>
        {!typed && at && !isOurs(at) && (renaming === null ? (
          <button className="btn ghost small" onClick={() => setRenaming(at)}>
            <Pencil size={13} /> {t.song.rename}
          </button>
        ) : (
          <input autoFocus className="loose-name" value={renaming} spellCheck={false} onChange={(e) => setRenaming(e.target.value)} onBlur={rename} onKeyDown={(e) => (e.key === "Enter" ? rename() : e.key === "Escape" && setRenaming(null))} />
        ))}
        {rows.length > 1 && (
          <button className="btn ghost small" onClick={() => onPlay(rows, 0)}>
            <Play size={14} /> {t.au.playAll}
          </button>
        )}
      </div>
      <div className="loose">
        {rows.map((r, i) => {
          const on = r.rel === now.rel, put = done.get(r.rel), where = placed(choices, r.rel);
          return (
            <div key={r.rel} className={`vs-song sung${on ? " on" : ""}${put ? " put" : ""}`}>
              <button title={r.rel} onClick={() => onPlay(rows, i)}>
                {on && now.playing ? <Pause size={15} /> : <Play size={15} />}
                <span>
                  {put ? (choices.called?.[r.rel]?.title ?? fileName(r.rel)) : r.title}
                  <small>{[singer(t, r), r.note, audio.lengths[r.rel] > 0 && clock(audio.lengths[r.rel]), typed && !put && where && groupName(t, where)].filter(Boolean).join(" · ")}</small>
                </span>
              </button>
              <NamePencil t={t} onClick={() => onName(r.rel)} />
              <span className="loose-put">
                {put ? (
                  <>
                    <span className="loose-done">
                      <Check size={14} /> {t.song.putIn(put.where)}
                    </span>
                    <button className="pick" onClick={() => placer.undo(put)}>
                      <Undo2 size={13} /> {t.undo}
                    </button>
                  </>
                ) : (
                  <>
                    {!where &&
                      nearGroups(heardAs(choices, r.rel), own).map((g) => (
                        <button key={g} className="pick near" title={t.song.putHere(g)} onClick={() => placer.put([r.rel], { group: g })}>
                          <span>{t.song.isIt(g)}</span>
                        </button>
                      ))}
                    {!where &&
                      near(r.rel).map((k) => (
                        <button key={k} className="pick near" title={[t.song.putHere(audio.names.get(k) ?? k), first.get(k)?.first, first.get(k)?.author].filter(Boolean).join("\n")} onClick={() => placer.put([r.rel], { song: k })}>
                          <span>{t.song.isIt(audio.names.get(k) ?? k)}</span>
                        </button>
                      ))}
                    <button className="pick" title={t.song.putHint} onClick={() => placer.open(r)}>
                      <FolderInput size={14} /> {t.song.put}
                    </button>
                  </>
                )}
              </span>
            </div>
          );
        })}
        {!rows.length && typed && <p className="muted">{t.song.nothing}</p>}
      </div>
    </>
  );
}

/** Where a recording goes: a group (with the others of its folder, if they are all of the same), or a song that is looked for. */
function PlaceDialog({ t, audio, r, songs, loose, onPut, onClose }: { t: T; audio: SongAudio; r: Sung; songs: OneSong[]; loose: Sung[]; onPut: (rels: string[], to: { song: string } | { group: string }) => void; onClose: () => void }) {
  const now = useNow();
  const [typed, setTyped] = useState("");
  const [name, setName] = useState("");
  const [others, setOthers] = useState(false);
  const { choices, auto } = audio;
  const where = placed(choices, r.rel);
  const folder = r.rel.slice(0, Math.max(0, r.rel.lastIndexOf("/")));
  // (those of its folder that are where it is: thirteen parts of an opera are put at once)
  const same = loose.filter((x) => x.rel !== r.rel && folder && x.rel.startsWith(`${folder}/`) && !x.rel.slice(folder.length + 1).includes("/") && placed(choices, x.rel) === where);
  const rels = [r.rel, ...(others ? same.map((x) => x.rel) : [])];
  const near = useMemo(() => new Set(nearSongs(heardAs(choices, r.rel), audio.all.known, 8, choices.of?.[r.rel] ? auto.get(r.rel) : [])), [r.rel, audio.all.known]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = typed.trim() ? (findSongs(songs, typed) as OneSong[]) : [...near].map((k) => songs.find((s) => s.key === k)).filter((s) => !!s);
  const own = ownGroups(choices);
  const on = r.rel === now.rel;
  const listen = () => player.play([{ rel: r.rel, url: libUrl(SONGS_LIB, r.rel), title: r.title, sub: singer(t, r), song: { by: r.singer } }], 0);
  const toGroup = () => name.trim() && onPut(rels, { group: name });
  return (
    <Modal title={r.title} icon={<FolderInput size={18} />} wide className="song-picker place-song" onClose={onClose}>
      <div className="place-hear">
        <button className="btn ghost" onClick={listen}>
          {on && now.playing ? <Pause size={15} /> : <Play size={15} />} {t.song.listen}
        </button>
        <span className="muted small">{[singer(t, r), r.note, audio.lengths[r.rel] > 0 ? clock(audio.lengths[r.rel]) : ""].filter(Boolean).join(" · ")}</span>
      </div>
      <h3>{t.song.inSong}</h3>
      <div className="person-filter">
        <Search size={14} />
        <input autoFocus value={typed} placeholder={t.song.findSong} spellCheck={false} onChange={(e) => setTyped(e.target.value)} />
      </div>
      <div className="place-songs">
        {!typed.trim() && list.length > 0 && <p className="muted small">{t.song.near}</p>}
        {list.slice(0, MOST).map((s) => (
          <button key={s.key} onClick={() => onPut([r.rel], { song: s.key })}>
            {s.name}
            {s.first && <small className="vs-first">{s.first}</small>}
            {(s.author || s.who) && <small>{[s.author.replace(/ *\n/g, " · "), s.who && `♪ ${s.who}`].filter(Boolean).join(" · ")}</small>}
          </button>
        ))}
        {typed.trim() && !list.length && <p className="muted">{t.song.noSongSo}</p>}
        {list.length > MOST && <p className="muted">{t.song.more(list.length - MOST)}</p>}
      </div>
      <h3>{t.song.inGroup}</h3>
      {same.length > 0 && (
        <label className="pick place-same">
          <input type="checkbox" checked={others} onChange={(e) => setOthers(e.target.checked)} />
          {others && <Check size={14} />} {t.song.withFolder(same.length, folder.slice(folder.lastIndexOf("/") + 1))}
        </label>
      )}
      <div className="place-groups">
        {[...GROUPS, ...own].filter((g) => g !== where).map((g) => (
          <button key={g} className="pick" onClick={() => onPut(rels, { group: g })}>
            {groupName(t, g)}
          </button>
        ))}
        {where && (
          <button className="pick" onClick={() => onPut(rels, { group: "" })}>
            {t.song.takeOut(groupName(t, where))}
          </button>
        )}
      </div>
      <div className="song-new">
        <input value={name} placeholder={t.song.newGroup} spellCheck={false} list="song-groups" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && toGroup()} />
        <datalist id="song-groups">
          {own.map((g) => (
            <option key={g} value={g} />
          ))}
        </datalist>
        <button className="btn ghost" disabled={!foldName(name).trim()} onClick={toGroup}>
          <Check size={15} /> {t.song.putThere}
        </button>
      </div>
    </Modal>
  );
}
