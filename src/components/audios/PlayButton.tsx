// The button that plays a recording of a list: round, or (a video) a small picture of it (24-12-2026).
import { Pause, Play } from "lucide-react";
import { VideoThumb } from "../VideoThumb";
import { Rec, thumbKey } from "./names";

interface Props {
  rec: Rec;
  /** its address, for the picture (none: an audio) */
  url?: string;
  /** it is the one being played */
  playing: boolean;
  disabled?: boolean;
  onClick: () => void;
  title?: string;
  size?: number;
}

export function PlayButton({ rec, url, playing, disabled, onClick, title, size = 15 }: Props) {
  const icon = playing ? <Pause size={size} /> : <Play size={size} />;
  if (!url)
    return (
      <button className="au-play" disabled={disabled} onClick={onClick} title={title}>
        {icon}
      </button>
    );
  return (
    <button className="au-pic" disabled={disabled} onClick={onClick} title={title}>
      <VideoThumb url={url} cacheKey={thumbKey(rec)} />
      <span className="au-play">{icon}</span>
    </button>
  );
}
