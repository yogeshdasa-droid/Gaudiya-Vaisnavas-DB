// The shapes of a piece of the map (31-12-2026): «Mapbox Vector Tile», the format in which the free map of OpenStreetMap comes. Only
// what the map needs of it: the layers, the features with their properties, and their lines to be drawn.

/** 1 a point, 2 a line, 3 an area */
export interface Shape {
  type: number;
  props: Record<string, string | number | boolean>;
  geometry: number[];
}
export interface Layer {
  extent: number;
  shapes: Shape[];
}

const text = new TextDecoder();

/** the fields of a message: [number, value], a number or a piece of the bytes */
function* fields(b: Uint8Array): Generator<[number, number, Uint8Array]> {
  const none = new Uint8Array();
  let i = 0;
  const varint = () => {
    let v = 0, k = 1, c;
    do {
      c = b[i++];
      v += (c & 127) * k;
      k *= 128;
    } while (c & 128);
    return v;
  };
  while (i < b.length) {
    const key = varint(), n = Math.floor(key / 8);
    switch (key & 7) {
      case 0:
        yield [n, varint(), none];
        break;
      case 1:
        yield [n, 0, b.subarray(i, (i += 8))];
        break;
      case 2: {
        const l = varint();
        yield [n, 0, b.subarray(i, (i += l))];
        break;
      }
      case 5:
        yield [n, 0, b.subarray(i, (i += 4))];
        break;
      default:
        return;
    }
  }
}
function numbers(b: Uint8Array): number[] {
  const out: number[] = [];
  for (let i = 0; i < b.length; ) {
    let v = 0, k = 1, c;
    do {
      c = b[i++];
      v += (c & 127) * k;
      k *= 128;
    } while (c & 128);
    out.push(v);
  }
  return out;
}
const signed = (v: number) => (v % 2 ? -(v + 1) / 2 : v / 2);

function valueOf(b: Uint8Array): string | number | boolean {
  for (const [n, v, piece] of fields(b)) {
    const view = () => new DataView(piece.buffer, piece.byteOffset, piece.byteLength);
    if (n === 1) return text.decode(piece);
    if (n === 2) return view().getFloat32(0, true);
    if (n === 3) return view().getFloat64(0, true);
    if (n === 6) return signed(v);
    if (n === 7) return !!v;
    return v;
  }
  return "";
}

export function readTile(bytes: Uint8Array): Record<string, Layer> {
  const out: Record<string, Layer> = {};
  for (const [n, , layer] of fields(bytes)) {
    if (n !== 3) continue;
    let name = "", extent = 4096;
    const keys: string[] = [], values: (string | number | boolean)[] = [], raw: Uint8Array[] = [];
    for (const [k, v, piece] of fields(layer)) {
      if (k === 1) name = text.decode(piece);
      else if (k === 2) raw.push(piece);
      else if (k === 3) keys.push(text.decode(piece));
      else if (k === 4) values.push(valueOf(piece));
      else if (k === 5) extent = v;
    }
    const shapes = raw.map((f) => {
      const shape: Shape = { type: 0, props: {}, geometry: [] };
      for (const [k, v, piece] of fields(f)) {
        if (k === 2) {
          const tags = numbers(piece);
          for (let i = 0; i + 1 < tags.length; i += 2) shape.props[keys[tags[i]]] = values[tags[i + 1]];
        } else if (k === 3) shape.type = v;
        else if (k === 4) shape.geometry = numbers(piece);
      }
      return shape;
    });
    out[name] = { extent, shapes };
  }
  return out;
}

/** The lines of a shape, one after another, to whoever draws them. */
export function trace(geometry: number[], to: { moveTo(x: number, y: number): void; lineTo(x: number, y: number): void; closePath(): void }) {
  let x = 0, y = 0;
  for (let i = 0; i < geometry.length; ) {
    const order = geometry[i] & 7, times = geometry[i++] >> 3;
    if (order === 7) {
      to.closePath();
      continue;
    }
    for (let k = 0; k < times; k++) {
      x += signed(geometry[i++]);
      y += signed(geometry[i++]);
      if (order === 1) to.moveTo(x, y);
      else to.lineTo(x, y);
    }
  }
}
