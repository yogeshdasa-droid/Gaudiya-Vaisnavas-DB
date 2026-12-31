// To say which song a recording is (31-12-2026): what is typed is looked for in the names, the first lines and the authors, and one
// is chosen with a click (or Enter, the first); before typing, the ones its name sounds like. The one chosen, with a cross to take it out.
import { useMemo, useState } from "react";
import { X } from "lucide-react";
import type { T } from "../i18n";
import type { AllSongs } from "../songs";
import { findSongs, Song } from "../verseSets";

const MOST = 8;

export function SongFinder({ t, songs, keys, near, onKeys, autoFocus }: { t: T; songs: AllSongs["songs"]; /** its songs (a medley has several) */ keys: string[]; near: string[]; onKeys: (keys: string[]) => void; autoFocus?: boolean }) {
  const [typed, setTyped] = useState("");
  const by = useMemo(() => new Map(songs.map((s) => [s.key, s])), [songs]);
  const list = (typed.trim() ? (findSongs(songs as Song[], typed) as AllSongs["songs"]) : keys.length ? [] : near.map((k) => by.get(k)).filter((s) => !!s)).slice(0, MOST);
  const pick = (key: string) => {
    onKeys([key]);
    setTyped("");
  };
  return (
    <div className="song-finder">
      {keys.map((k) => (
        <span key={k} className="song-chip">
          {by.get(k)?.name ?? k}
          <button type="button" title={t.song.takeOff} aria-label={t.song.takeOff} onClick={() => onKeys(keys.filter((x) => x !== k))}>
            <X size={13} />
          </button>
        </span>
      ))}
      <input
        autoFocus={autoFocus}
        value={typed}
        placeholder={keys.length ? t.song.otherSong : t.song.findSong}
        spellCheck={false}
        onChange={(e) => setTyped(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && typed.trim()) {
            e.preventDefault(); // (it chooses the song, and does not send the form)
            if (list[0]) pick(list[0].key);
          }
          if (e.key === "Escape" && typed) (e.stopPropagation(), e.nativeEvent.stopImmediatePropagation(), setTyped(""));
        }}
      />
      {list.length > 0 && (
        <div className="song-found">
          {!typed.trim() && <small>{t.song.near}</small>}
          {list.map((s) => (
            <button type="button" key={s.key} onClick={() => pick(s.key)}>
              {s.name}
              {(s.first || s.author) && <small>{s.first || s.author.replace(/ *\n/g, " · ")}</small>}
            </button>
          ))}
        </div>
      )}
      {typed.trim() && !list.length && <small className="muted">{t.song.noneSo}</small>}
    </div>
  );
}
