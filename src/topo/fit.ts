// The names of the map that fit (31-12-2026): those of the library go first; then the villages, the kuṇḍas, the temples…, each where it
// covers no other. One that the library already says there («Radha Kund» beside «Rādhā-kuṇḍa») is not said twice.
import { foldName } from "../fold";
import type { MapName } from "./names";

type Rect = readonly number[];
const SIZE: Record<MapName["kind"], number> = { town: 14, village: 11.5, water: 10.5, temple: 10, hill: 10.5, wood: 10.5 };
const MOST = 70;

/** the bones of a name: «Rādhā-kuṇḍa» and «Radha Kund» have the same, and «Varṣāṇā» and «Barsana» */
export const bones = (s: string) =>
  foldName(s)
    .replace(/\b(sri|shri|shree|sree|the|mandir|temple)\b/g, "")
    .replace(/sh/g, "s")
    .replace(/[vw]/g, "b")
    .replace(/[^a-z]|[aeiouyh]/g, "")
    .replace(/(.)\1+/g, "$1")
    .slice(0, 5);

export function mapNamesThatFit(names: MapName[], at: (n: MapName) => [number, number], [wide, high]: [number, number], taken: Rect[], said: { text: string; x: number; y: number }[]) {
  const boxes = [...taken], out: { text: string; kind: MapName["kind"]; x: number; y: number; size: number }[] = [];
  const known = said.map((s) => ({ ...s, key: bones(s.text) }));
  for (const n of names) {
    if (out.length >= MOST) break;
    const [x, y] = at(n), size = SIZE[n.kind], half = (n.text.length * size * 0.54) / 2 + 3;
    if (x < half || x > wide - half || y < size || y > high - 4) continue;
    const key = bones(n.text);
    if (known.some((k) => k.key === key && Math.hypot(k.x - x, k.y - y) < 110)) continue;
    const box = [x - half, y - size * 0.6, x + half, y + size * 0.6];
    if (boxes.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) continue;
    boxes.push(box);
    known.push({ text: n.text, x, y, key });
    out.push({ text: n.text, kind: n.kind, x, y: y + size * 0.32, size });
  }
  return out;
}
