// A video of «Vídeos» inside the window (24-12-2026): its picture with the controls under it, or the whole screen. The
// <video> itself belongs to the player (audioPlayer.ts), which puts it here while the page is shown.
import { ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { ExternalLink, Play } from "lucide-react";
import { T } from "../../i18n";
import { clock, player, showOnPage, usePlayer } from "../../audioPlayer";
import { VideoThumb } from "../VideoThumb";
import { Transport } from "./Transport";

interface Props {
  t: T;
  /** this one is the one in the player */
  live: boolean;
  url: string;
  /** the name its picture is kept under */
  thumbKey: string;
  /** where it was left (seconds) */
  from: number;
  onPlay: () => void;
  onOutside: () => void;
  /** «f» was pressed (a number that grows) */
  full: number;
  children?: ReactNode;
}

export function VideoScreen({ t, live, url, thumbKey, from, onPlay, onOutside, full, children }: Props) {
  const A = t.au;
  const s = usePlayer();
  const box = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const [idle, setIdle] = useState(false);
  const [wide, setWide] = useState(false);
  useLayoutEffect(() => {
    if (!live) return;
    showOnPage(slot.current);
    // (before the page goes from the document: the video passes to the small window without stopping)
    return () => showOnPage(null);
  }, [live]);

  const flip = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void box.current?.requestFullscreen().catch(() => {});
  }, []);
  useEffect(() => {
    if (full && live) flip();
  }, [full]); // eslint-disable-line react-hooks/exhaustive-deps
  // the page takes the whole window, and the window the whole screen
  useEffect(() => {
    let mine = false;
    const f = () => {
      const on = !!box.current && document.fullscreenElement === box.current;
      if (on === mine) return;
      mine = on;
      setWide(on);
      getCurrentWindow().setFullscreen(on).catch(() => {});
    };
    document.addEventListener("fullscreenchange", f);
    return () => {
      document.removeEventListener("fullscreenchange", f);
      if (mine) getCurrentWindow().setFullscreen(false).catch(() => {});
    };
  }, []);
  // in the whole screen, the controls go when the mouse is still
  useEffect(() => {
    if (!wide) return setIdle(false);
    let h = 0;
    const move = () => {
      setIdle(false);
      window.clearTimeout(h);
      h = window.setTimeout(() => setIdle(true), 2500);
    };
    move();
    window.addEventListener("mousemove", move);
    window.addEventListener("keydown", move);
    return () => {
      window.clearTimeout(h);
      window.removeEventListener("mousemove", move);
      window.removeEventListener("keydown", move);
    };
  }, [wide]);

  if (!live)
    return (
      <div className="au-screen">
        <button className="au-poster" onClick={onPlay} title={from ? A.resume(clock(from)) : A.listen}>
          <VideoThumb url={url} cacheKey={thumbKey} />
          <span className="au-poster-play">
            <Play size={30} />
          </span>
          {from > 0 && <span className="au-poster-from">{A.resume(clock(from))}</span>}
        </button>
        {children}
      </div>
    );
  return (
    <div className={`au-screen live${wide ? " wide" : ""}${idle && s.playing ? " idle" : ""}`} ref={box}>
      <div ref={slot} className={`au-picture${s.picture ? "" : " none"}`} onClick={() => player.toggle()} onDoubleClick={flip} />
      {!s.picture && !s.error && <p className="muted au-only-sound">{A.onlySound}</p>}
      {s.error && (
        <p className="au-error">
          {A.playError}{" "}
          <button className="link-btn" onClick={onOutside}>
            <ExternalLink size={13} /> {A.openPc}
          </button>
        </p>
      )}
      <div className="au-screen-bar">
        <Transport t={t} big onFull={s.picture ? flip : undefined} />
      </div>
      {!wide && children}
    </div>
  );
}
