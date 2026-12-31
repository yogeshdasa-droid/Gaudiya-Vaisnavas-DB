// The topographic map (31-12-2026, Whisper: «me gusta más el MAP IGN, ¿y se pueden descargar para que al hacer zoom no pete?»): it is on the
// PC, and drawn there (paint.ts) in a worker. Here, what the maps ask it for: a picture of each piece and the names that are in sight.
import { useEffect, useState } from "react";
import { tileUrl } from "../tiles";
import type { MapName } from "./names";
import type { Piece } from "./paint";
import type { Answer, Ask } from "./worker";

/** how wide a piece is on the screen, and how many dots of the picture there are in each of the screen */
const SIDE = 256;
const SHARP = 2;
/** the pictures of the internet, where the map on the PC does not reach, go no closer */
const ONLINE = 17;

let worker: Worker | null = null;
let last = 0;
const waiting = new Map<number, (a: Answer) => void>();
function ask(what: Omit<Extract<Ask, { piece: Piece }>, "id"> | Omit<Extract<Ask, { names: Piece[] }>, "id">): Promise<Answer> {
  if (!worker) {
    worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    worker.postMessage({ base: tileUrl(0, 0, 0).replace(/0\/0\/0$/, "") });
    worker.onmessage = ({ data }: MessageEvent<Answer>) => {
      waiting.get(data.id)?.(data);
      waiting.delete(data.id);
    };
  }
  const id = ++last;
  return new Promise((done) => {
    waiting.set(id, done);
    worker!.postMessage({ id, ...what });
  });
}

const MOST = 400;
const pictures = new Map<string, Promise<string | null>>();
const ready = new Map<string, string | null>();
/** The picture of a piece: drawn here, that of the internet where the map on the PC does not reach, or none. */
function pictureOf(p: Piece): Promise<string | null> {
  const key = `${p.z}/${p.x}/${p.y}`;
  let v = pictures.get(key);
  if (v) pictures.delete(key);
  else
    v = ask({ piece: p, side: SIDE, sharp: SHARP }).then(({ picture }) => {
      const url = picture ? URL.createObjectURL(picture) : p.z <= ONLINE ? tileUrl(p.z, p.x, p.y, "topo") : null;
      ready.set(key, url);
      return url;
    });
  pictures.set(key, v);
  if (pictures.size > MOST) {
    const old = pictures.keys().next().value!, url = ready.get(old);
    pictures.delete(old);
    ready.delete(old);
    if (url?.startsWith("blob:")) URL.revokeObjectURL(url);
  }
  return v;
}

/** The address of the picture of a piece, once it is drawn. */
export function useTopoPicture(on: boolean, p: Piece): string | null {
  const key = `${p.z}/${p.x}/${p.y}`;
  const [url, setUrl] = useState<string | null>(on ? (ready.get(key) ?? null) : null);
  useEffect(() => {
    if (!on) return;
    let gone = false;
    void pictureOf(p).then((u) => !gone && setUrl(u));
    return () => void (gone = true);
  }, [on, key]); // eslint-disable-line react-hooks/exhaustive-deps
  return url;
}

/** The names of the map in these pieces. */
export function useMapNames(pieces: Piece[]): MapName[] {
  const [names, setNames] = useState<MapName[]>([]);
  const key = pieces.map((p) => `${p.z}/${p.x}/${p.y}`).join();
  useEffect(() => {
    if (!pieces.length) return void setNames([]);
    let gone = false;
    void ask({ names: pieces }).then((a) => !gone && setNames((a.names ?? []).sort((x, y) => x.rank - y.rank)));
    return () => void (gone = true);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return names;
}
export type { MapName, Piece };
