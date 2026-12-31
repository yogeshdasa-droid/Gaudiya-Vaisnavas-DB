// The names of the map itself (31-12-2026): villages, kuṇḍas, temples and hills, as OpenStreetMap has them. They are written over the map
// by the window, not in the pictures: so they are never cut in two, and they make room for the names of the library.
import { type Layer, trace } from "./mvt";

export interface MapName {
  text: string;
  lat: number;
  lon: number;
  kind: "town" | "village" | "water" | "temple" | "hill" | "wood";
  /** the first to be written is the smallest */
  rank: number;
}

const lonAt = (x: number) => x * 360 - 180;
const latAt = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;

const POI: Record<string, [MapName["kind"], number, number]> = {
  // kind → what it is, from what zoom, and how much it matters
  water: ["water", 14.5, 30], place_of_worship: ["temple", 15.5, 40], peak: ["hill", 13, 25], hill: ["hill", 13, 25], garden: ["wood", 15.5, 45], park: ["wood", 15.5, 45], wood: ["wood", 14.5, 45], forest: ["wood", 14, 45], attraction: ["temple", 16, 50], spring: ["water", 15, 35],
};
const PLACE: Record<string, [MapName["kind"], number, number]> = {
  city: ["town", 5, 0], town: ["town", 9, 5], village: ["village", 11.5, 10], suburb: ["village", 13, 14], hamlet: ["village", 13, 16], neighbourhood: ["village", 14.5, 18], quarter: ["village", 14, 17],
};
/** the name in our letters, if it has one */
const latin = (p: Record<string, unknown>) => {
  const all = [p["name:en"], p.name, p["name:hi-Latn"], p["name:fr"], p["name:de"]].filter((v): v is string => typeof v === "string" && !!v);
  return all.find((v) => /^[\p{Script=Latin}\d\s.,'’()&/-]+$/u.test(v)) ?? null;
};

export function namesOf(layers: Record<string, Layer> | null, key: string, zoom: number): MapName[] {
  if (!layers) return [];
  const [z, x, y] = key.split("/").map(Number), n = 2 ** z, out: MapName[] = [];
  const add = (layer: Layer, geometry: number[], text: string, kind: MapName["kind"], rank: number) =>
    trace(geometry.slice(0, 3), {
      moveTo: (px, py) => {
        // (those of the rim come with the next piece)
        if (px >= 0 && py >= 0 && px < layer.extent && py < layer.extent) out.push({ text, kind, rank, lon: lonAt((x + px / layer.extent) / n), lat: latAt((y + py / layer.extent) / n) });
      },
      lineTo: () => {},
      closePath: () => {},
    });
  for (const [name, table] of [["places", PLACE], ["pois", POI]] as const) {
    const layer = layers[name];
    for (const s of layer?.shapes ?? []) {
      const found = table[String(name === "places" ? s.props.kind_detail : s.props.kind)];
      const text = found && zoom >= found[1] ? latin(s.props) : null;
      if (text) add(layer, s.geometry, text, found[0], found[2] - Number(s.props.population_rank ?? 0) / 10);
    }
  }
  return out;
}
