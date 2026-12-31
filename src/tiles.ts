// The pictures of the maps (the satellite of Esri and the topographic map): squares numbered from the top left corner of the
// world, twice as many on each side at every zoom. They come through the app (tiles.rs): kept on the disk once seen, from the
// internet only the first time. (The topographic map is on the PC and drawn there: src/topo.)
import { useState } from "react";

/** how the maps are seen: the topographic map, the satellite or a plain drawing. The same in all of them, and remembered. */
export type MapLook = "topo" | "sat" | "draw";
const LOOK = "bio.mapLook";
export function useMapLook(): [MapLook, (v: MapLook) => void] {
  const [look, set] = useState<MapLook>(() => {
    try {
      const v = localStorage.getItem(LOOK);
      return v === "sat" || v === "draw" ? v : "topo";
    } catch {
      return "topo";
    }
  });
  return [
    look,
    (v) => {
      set(v);
      try {
        localStorage.setItem(LOOK, v);
      } catch {
        /* storage unavailable */
      }
    },
  ];
}

/** where one of them is asked for */
export const tileUrl = (z: number, x: number, y: number, map: "sat" | "topo" = "sat") =>
  `${navigator.userAgent.includes("Windows") ? "http://bio.localhost" : "bio://localhost"}/tile/${map === "topo" ? "topo/" : ""}${z}/${x}/${y}`;

/** a longitude and a latitude as a part of the world drawn as one square (0 to 1; Web Mercator) */
export const worldX = (lon: number) => (lon + 180) / 360;
export const worldY = (lat: number) => {
  const r = (lat * Math.PI) / 180;
  return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2;
};
export const lonAt = (x: number) => x * 360 - 180;
export const latAt = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;
