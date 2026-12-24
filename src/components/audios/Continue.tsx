// «Seguir escuchando» / «Seguir viendo» (24-12-2026): over the list, what was left half way, the last one first.
import { X } from "lucide-react";
import { T } from "../../i18n";
import { clock } from "../../audioPlayer";
import { forgetLeft, Lefts } from "../../positions";
import { audioKey } from "../../audioData";
import { PlayButton } from "./PlayButton";
import type { Rec } from "./names";

const SHOWN = 4;

/** the recordings left half way, the last one listened to first */
export function halfWay(recs: Rec[], lefts: Lefts): Rec[] {
  const at = (r: Rec) => lefts[audioKey(r.name)];
  return recs.filter((r) => at(r)).sort((a, b) => at(b).t - at(a).t);
}

/** how much of it was heard, 0–1 (0: how long it lasts is not known) */
export const partDone = (s: number, d: number) => (d > 0 ? Math.min(1, s / d) : 0);

/** the thin line of how far it goes */
export function Progress({ part }: { part: number }) {
  if (!(part > 0)) return null;
  return (
    <span className="au-progress">
      <i style={{ width: `${Math.max(2, part * 100)}%` }} />
    </span>
  );
}

interface Props {
  t: T;
  recs: Rec[];
  lefts: Lefts;
  durs: Record<string, number> | null;
  /** «date · place» under the title */
  about: (r: Rec) => string;
  /** the address of a video, for its picture (none: they are not videos) */
  urlOf?: (r: Rec) => string;
  onPlay: (r: Rec) => void;
  onOpen: (r: Rec) => void;
  onAll: () => void;
}

export function Continue({ t, recs, lefts, durs, about, urlOf, onPlay, onOpen, onAll }: Props) {
  const A = t.au;
  if (!recs.length) return null;
  return (
    <section className="au-continue">
      <h3>
        {A.goOn}
        {recs.length > SHOWN && (
          <button className="link-btn small" onClick={onAll}>
            {A.goOnAll(recs.length)}
          </button>
        )}
      </h3>
      <div className="au-continue-row">
        {recs.slice(0, SHOWN).map((r) => {
          const l = lefts[audioKey(r.name)];
          const d = l.d || durs?.[r.rel] || 0;
          return (
            <div key={r.rel} className="au-go">
              <PlayButton rec={r} url={urlOf?.(r)} playing={false} onClick={() => (r.playable ? onPlay(r) : onOpen(r))} title={A.resume(clock(l.s))} />
              <button className="au-go-main" onClick={() => onOpen(r)}>
                <span className="au-go-title">{r.title}</span>
                <span className="au-row-meta">{about(r)}</span>
                <span className="au-row-meta">{d > l.s ? A.left(clock(d - l.s)) : A.resume(clock(l.s))}</span>
              </button>
              <button className="icon-btn au-go-x" onClick={() => forgetLeft([audioKey(r.name)])} title={A.goOnDrop}>
                <X size={13} />
              </button>
              <Progress part={partDone(l.s, d)} />
            </div>
          );
        })}
      </div>
    </section>
  );
}
