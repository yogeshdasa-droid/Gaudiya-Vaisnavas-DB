// The map is drawn apart from the window (31-12-2026), so that nothing waits for it: see paint.ts. The pieces come through the app
// (tiles.rs), from the map that is on the PC; where it does not reach, the answer is null and the map shows the picture of the internet.
import { readTile, type Layer } from "./mvt";
import { contourPaths, type Contours, drawing, type Drawing, paint, type Piece } from "./paint";
import { type MapName, namesOf } from "./names";

export type Ask = { id: number; piece: Piece; side: number; sharp: number } | { id: number; names: Piece[] };
export type Answer = { id: number; picture?: Blob | null; names?: MapName[] };

/** the shapes go no closer than this: beyond, the same ones, bigger */
const CLOSEST = 15;
/** the zoom of the heights of the land */
const LAND = 12;

let base = "";
const get = async (path: string): Promise<Response | null> => {
  const r = await fetch(base + path).catch(() => null);
  return r?.ok ? r : null;
};
const unpack = (r: Response) => new Response(r.body!.pipeThrough(new DecompressionStream("gzip")));

/** (what was read last is kept: the pieces that are side by side come from the same shapes) */
function kept<V>(most: number, make: (key: string) => Promise<V>) {
  const m = new Map<string, Promise<V>>();
  return (key: string) => {
    let v = m.get(key);
    if (v) m.delete(key);
    else v = make(key);
    m.set(key, v);
    if (m.size > most) m.delete(m.keys().next().value!);
    return v;
  };
}
const layers = kept<Record<string, Layer> | null>(90, async (key) => {
  const r = await get(`v/${key}`);
  return r && readTile(new Uint8Array(await unpack(r).arrayBuffer()));
});
const drawn = kept<Drawing | null>(90, async (key) => {
  const l = await layers(key);
  return l && drawing(l, Number(key.split("/")[0]));
});
const land = kept(30, async (key) => {
  const [h, c] = await Promise.all([get(`h/${key}`), get(`c/${key}`)]);
  return { z: LAND, shade: h && (await createImageBitmap(await h.blob())), contours: c && contourPaths((await unpack(c).json()) as Contours) };
});

const key = ({ z, x, y }: Piece, up = z) => `${up}/${Math.floor(x / 2 ** (z - up))}/${Math.floor(y / 2 ** (z - up))}`;

async function picture(piece: Piece, side: number, sharp: number): Promise<Blob | null> {
  let d = await drawn(key(piece, Math.min(piece.z, CLOSEST)));
  // (the world is there from afar, and India somewhat closer: a little nearer, those same shapes will do)
  for (let up = Math.min(8, piece.z - 1); !d && piece.z <= 11 && up >= 3; up--) d = await drawn(key(piece, up));
  if (!d) return null;
  const canvas = new OffscreenCanvas(side * sharp, side * sharp);
  paint(canvas.getContext("2d")!, side, sharp, piece, d, piece.z >= LAND - 1 ? await (piece.z >= LAND ? land(key(piece, LAND)) : null) : null);
  return canvas.convertToBlob({ type: "image/png" });
}

self.onmessage = async ({ data }: MessageEvent<Ask | { base: string }>) => {
  if ("base" in data) return void (base = data.base);
  const answer: Answer = { id: data.id };
  if ("piece" in data) answer.picture = await picture(data.piece, data.side, data.sharp).catch(() => null);
  else {
    const up = [...new Set(data.names.map((p) => key(p, Math.min(p.z, CLOSEST))))];
    answer.names = (await Promise.all(up.map(async (k) => namesOf(await layers(k).catch(() => null), k, data.names[0]?.z ?? 0)))).flat();
  }
  self.postMessage(answer);
};
