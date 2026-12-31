// The pencil of a recording (Whisper, 28-12-2026: «Ovinda es George Harrison ~ Govindam Adi Purusam, ¿de qué manera puedo cambiar el
// título?»): how it is called and who sings it, when its file or its folder say it wrong. The file stays as it is; what is typed
// is kept with the library (songAudio.ts: `called`).
import { useCallback, useMemo, useState } from "react";
import { Pencil, RotateCcw } from "lucide-react";
import { player } from "../audioPlayer";
import { foldName } from "../fold";
import type { T } from "../i18n";
import { heardAs, nearSongs } from "../looseSongs";
import { asItIs, callIt, ofSongs, plainTitle, singerOf, titleAfter, whoIn } from "../songAudio";
import { singer, SongAudio } from "./SongAudio";
import { SongFinder } from "./SongFinder";
import { Modal } from "./ui";

/** The dialog, for a page with recordings: `open` is given the one to change. */
export function useNamer(t: T, audio: SongAudio | null) {
  const [of, setOf] = useState<string | null>(null);
  const close = useCallback(() => setOf(null), []);
  return { open: setOf, dialog: of !== null && audio && <NameDialog key={of} t={t} audio={audio} rel={of} onClose={close} /> };
}

export const NamePencil = ({ t, onClick }: { t: T; onClick: () => void }) => (
  <button className="icon-btn" title={t.song.name} aria-label={t.song.name} onClick={onClick}>
    <Pencil size={14} />
  </button>
);

function NameDialog({ t, audio, rel, onClose }: { t: T; audio: SongAudio; rel: string; onClose: () => void }) {
  const { auto, choices, names } = audio;
  const own = choices.called?.[rel];
  const had = choices.of?.[rel] ?? auto.get(rel) ?? [];
  const [keys, setKeys] = useState(had);
  const plain = plainTitle(rel, keys, names);
  const near = useMemo(() => nearSongs(heardAs(choices, rel), audio.all.known), [choices, rel, audio.all.known]);
  const was = whoIn(rel, choices);
  const [title, setTitle] = useState(own?.title ?? plain);
  const [who, setWho] = useState(was);
  const singers = useMemo(() => [...new Set([...auto.keys()].map((r) => whoIn(r, choices)))].filter(Boolean).sort((a, b) => foldName(a).localeCompare(foldName(b))), [auto, choices]);
  const keep = (next: typeof choices) => {
    audio.setChoices(next);
    // (if it is playing, the bar at the bottom says it too)
    const now = whoIn(rel, next), old = singer(t, { singer: was });
    player.rename(rel, (tr) => ({
      ...tr,
      title: next.called?.[rel]?.title ?? plain,
      sub: tr.sub.startsWith(old) ? singer(t, { singer: now }) + tr.sub.slice(old.length) : tr.sub,
      song: tr.song && (tr.song.by === undefined ? tr.song : { ...tr.song, by: now }),
    }));
    onClose();
  };
  return (
    <Modal title={t.song.name} icon={<Pencil size={18} />} className="song-name" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          keep(callIt(ofSongs(choices, auto, rel, keys), rel, plain, title, who, singers));
        }}
        // (only this one is closed, not the dialog there may be behind it)
        onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), onClose())}
      >
        <div className="song-name-of">
          <span>{t.song.nameSong}</span>
          <SongFinder
            t={t}
            songs={audio.all.songs}
            keys={keys}
            near={near}
            onKeys={(next) => {
              setTitle(titleAfter(title, rel, keys, next, names));
              setKeys(next);
            }}
          />
        </div>
        <label>
          <span>{t.song.nameTitle}</span>
          <input value={title} placeholder={plain} spellCheck={false} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label>
          <span>{t.song.nameSinger}</span>
          <input value={who} placeholder={t.song.nameNobody} list="song-name-singers" spellCheck={false} onChange={(e) => setWho(e.target.value)} />
          <datalist id="song-name-singers">
            {singers.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </label>
        <p className="muted small">{t.song.nameFile(rel)}</p>
        <div className="song-name-foot">
          {own && (
            <button type="button" className="btn ghost" title={[plain, singer(t, { singer: singerOf(rel, choices.singers) })].join(" · ")} onClick={() => keep(asItIs(choices, rel))}>
              <RotateCcw size={14} /> {t.song.nameBack}
            </button>
          )}
          <span className="grow" />
          <button type="button" className="btn ghost" onClick={onClose}>
            {t.cancel}
          </button>
          <button className="btn">{t.save}</button>
        </div>
      </form>
    </Modal>
  );
}
