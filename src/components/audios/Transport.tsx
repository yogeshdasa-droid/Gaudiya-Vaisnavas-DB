// The controls of what is playing: on its page, over a video that fills the screen, and in the bar at the bottom.
import { useEffect, useRef, useState } from "react";
import { Film, Headphones, Maximize2, MapPinned, Moon, Music, Pause, Play, SkipBack, SkipForward, Volume1, Volume2, VolumeX, X } from "lucide-react";
import { T } from "../../i18n";
import { clock, controlsSeen, hasTrack, player, showInDock, Sleep, Track, usePlayer } from "../../audioPlayer";
import { audioKey, updateAudio } from "../../audioData";

/** a small menu of a button, closed by a click anywhere else */
export function useMenu() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  return { open, setOpen, box };
}

function Volume({ t }: { t: T }) {
  const s = usePlayer();
  const now = s.muted ? 0 : s.volume;
  const Icon = !now ? VolumeX : now < 0.5 ? Volume1 : Volume2;
  return (
    <span className="au-volume">
      <button className="icon-btn" onClick={() => player.mute()} title={now ? t.au.mute : t.au.unmute}>
        <Icon size={16} />
      </button>
      <input type="range" min={0} max={1} step={0.05} value={now} onChange={(e) => player.volume(+e.target.value)} title={`${t.au.volume}: ${Math.round(now * 100)} %`} />
    </span>
  );
}

const SLEEPS = [15, 30, 45, 60];
/** it turns itself off after a while, or at the end of this recording */
function SleepButton({ t }: { t: T }) {
  const A = t.au;
  const s = usePlayer();
  const { open, setOpen, box } = useMenu();
  const choose = (v: Sleep) => {
    player.sleep(v);
    setOpen(false);
  };
  const left = typeof s.sleep === "number" ? Math.ceil(s.sleep / 60) : 0;
  return (
    <span className="au-sleep" ref={box}>
      <button className={`icon-btn${s.sleep !== null ? " on" : ""}`} onClick={() => setOpen(!open)} title={s.sleep === null ? A.sleep : s.sleep === "end" ? A.sleepEnd : A.sleepIn(left)}>
        <Moon size={15} />
        {left > 0 && <span className="au-sleep-left">{left}′</span>}
      </button>
      {open && (
        <div className="au-list-menu au-sleep-menu">
          <div className="au-list-menu-head">{A.sleep}</div>
          {SLEEPS.map((m) => (
            <button key={m} onClick={() => choose(m * 60)}>
              {A.sleepMin(m)}
            </button>
          ))}
          <button className={s.sleep === "end" ? "on" : ""} onClick={() => choose("end")}>
            {A.sleepEnd}
          </button>
          {s.sleep !== null && (
            <button className="off" onClick={() => choose(null)}>
              {A.sleepOff}
            </button>
          )}
        </div>
      )}
    </span>
  );
}

/** play / pause, 15 s back and forward, the bar to move along, the time, the speed, the volume and turning itself off */
export function Transport({ t, big, onFull }: { t: T; big?: boolean; onFull?: () => void }) {
  const A = t.au;
  const s = usePlayer();
  const [drag, setDrag] = useState<number | null>(null);
  const time = drag ?? s.time;
  const song = !!s.track?.song;
  /** its list is the same song by others */
  const others = song && s.track!.song!.by === undefined;
  // while the ones of the page are in sight, the bar at the bottom would only repeat them
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!big || !box.current) return;
    const io = new IntersectionObserver((es) => controlsSeen(es[es.length - 1].isIntersecting), { threshold: 0.6 });
    io.observe(box.current);
    return () => {
      io.disconnect();
      controlsSeen(false);
    };
  }, [big]);
  return (
    <div className={`au-transport${big ? " big" : ""}`} ref={box}>
      <button className="icon-btn" onClick={() => player.prev()} title={others ? A.prevSinger : A.prev} disabled={s.index === 0 && s.time < 5}>
        <SkipBack size={big ? 17 : 15} />
      </button>
      <button className="icon-btn au-15" onClick={() => player.skip(-15)} title={`${A.back15} (←)`}>
        −15
      </button>
      <button className="au-pp" onClick={() => player.toggle()} title={`${s.playing ? A.pause : A.listen} (${A.space})`}>
        {s.playing ? <Pause size={big ? 20 : 16} /> : <Play size={big ? 20 : 16} />}
      </button>
      <button className="icon-btn au-15" onClick={() => player.skip(15)} title={`${A.fwd15} (→)`}>
        +15
      </button>
      <button className="icon-btn" onClick={() => player.next()} title={others ? A.nextSinger : A.next} disabled={s.index + 1 >= s.list.length}>
        <SkipForward size={big ? 17 : 15} />
      </button>
      <span className="au-time">{clock(time)}</span>
      <input
        className="au-seek"
        type="range"
        min={0}
        max={s.duration || 0}
        step={1}
        value={Math.min(time, s.duration || 0)}
        onChange={(e) => setDrag(+e.target.value)}
        onPointerUp={() => drag !== null && (player.seek(drag), setDrag(null))}
        onKeyUp={() => drag !== null && (player.seek(drag), setDrag(null))}
      />
      <span className="au-time">{clock(s.duration)}</span>
      {!song && (
        <select className="au-rate" value={s.rate} onChange={(e) => player.rate(+e.target.value)} title={A.speed}>
          {[0.75, 1, 1.1, 1.25, 1.5, 1.75, 2].map((r) => (
            <option key={r} value={r}>
              {r}×
            </option>
          ))}
        </select>
      )}
      <Volume t={t} />
      <SleepButton t={t} />
      {onFull && (
        <button className="icon-btn" onClick={onFull} title={`${A.full} (F)`}>
          <Maximize2 size={15} />
        </button>
      )}
    </div>
  );
}

/** The bar at the bottom of the window while a recording plays (it goes on while moving around the app); a video goes on
 *  in a small window over it. */
export function AudiosBar({ t, onOpen }: { t: T; onOpen: (track: Track) => void }) {
  const s = usePlayer();
  const [flash, setFlash] = useState<string | null>(null);
  const dock = useRef<HTMLButtonElement>(null);
  const video = !!s.track?.video;
  useEffect(() => {
    if (!video) return;
    showInDock(dock.current);
    return () => showInDock(null);
  }, [video]);
  if (!s.track) return null;
  const open = () => onOpen(s.track!);
  const song = !!s.track.song;
  return (
    <>
      {video && <button ref={dock} className={`au-dock${s.inPage || !s.picture ? " empty" : ""}`} onClick={open} title={t.au.toPage} />}
      <div className={`audio-bar au-bar${s.seen ? " unneeded" : ""}`}>
        {video ? <Film size={16} /> : song ? <Music size={16} /> : <Headphones size={16} />}
        <button className="link-btn audio-title" onClick={open} title={s.track.song?.at ? t.au.toWords : t.au.toPage}>
          {s.track.title}
          {s.track.sub && <span className="muted small"> · {s.track.sub}</span>}
          {s.list.length > 1 && (
            <span className="muted small">
              {" "}
              ({s.index + 1}/{s.list.length})
            </span>
          )}
        </button>
        <Transport t={t} />
        {!song && (
          <button
            className="icon-btn au-bar-mark"
            title={flash ?? t.au.markHere}
            onClick={() => {
              const sec = Math.round(s.time);
              let failed = false;
              void updateAudio(audioKey(s.track!.rel), (e) => ({ ...e, marks: [...(e.marks ?? []), { t: sec }] }), (e) => {
                failed = true;
                setFlash(String(e));
              });
              if (!failed) setFlash(t.au.marked(clock(sec)));
              window.setTimeout(() => setFlash(null), 2500);
            }}
          >
            <MapPinned size={16} />
            {flash && <span className="au-flash">{flash}</span>}
          </button>
        )}
        <button className="icon-btn" onClick={() => player.close()} title={t.au.close}>
          <X size={15} />
        </button>
      </div>
    </>
  );
}

const TEXT_INPUT = "input:not([type=range]):not([type=checkbox]), textarea, select, [contenteditable=true]";
/** In «Audios» and «Vídeos»: space = play / pause, ← → = 15 s, F = the whole screen. Not while writing, nor on a button
 *  reached with Tab (the space presses it). `onSpace`: when nothing is playing. */
export function useMediaKeys(onSpace: () => void, onFull: () => void) {
  const now = useRef({ onSpace, onFull });
  now.current = { onSpace, onFull };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey || e.defaultPrevented) return;
      const at = document.activeElement as HTMLElement | null;
      if (at?.closest(TEXT_INPUT) || document.querySelector(".modal-backdrop, .ctx-menu")) return;
      if (e.key === " ") {
        if (at?.matches("button:focus-visible, a:focus-visible, [type=checkbox]")) return;
        if (hasTrack()) player.toggle();
        else now.current.onSpace();
      } else if (e.key === "ArrowLeft" && hasTrack()) player.skip(-15);
      else if (e.key === "ArrowRight" && hasTrack()) player.skip(15);
      else if (e.key.toLowerCase() === "f" && !e.shiftKey) now.current.onFull();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
