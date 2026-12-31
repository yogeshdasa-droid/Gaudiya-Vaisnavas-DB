// How a map is seen: the topographic one, the satellite or (on the big map) a plain drawing. In all the maps the same (tiles.ts).
import type { T } from "../i18n";
import type { MapLook } from "../tiles";

export function LookButtons({ t, look, onLook, drawing = false }: { t: T; look: MapLook; onLook: (v: MapLook) => void; drawing?: boolean }) {
  const all: [MapLook, string, string?][] = [["topo", t.mapTopo, t.mapTopoHint], ["sat", t.mapSatellite, t.mapSatelliteHint]];
  if (drawing) all.push(["draw", t.mapDrawing]);
  return (
    <div className="seg small" data-n={all.length} data-on={Math.max(0, all.findIndex(([k]) => k === look))}>
      {all.map(([k, label, hint]) => (
        <button key={k} className={look === k ? "on" : ""} onClick={() => onLook(k)} title={hint}>
          {label}
        </button>
      ))}
    </div>
  );
}
