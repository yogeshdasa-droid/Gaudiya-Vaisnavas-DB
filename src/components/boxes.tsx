// The pieces of the boxes in the drawings of people (Linaje, Paramparā Tree, Vaṁśa): the round photo, the name in its
// lines and the small «+12» / «−» that opens or folds a person (24-12-2026).
import { fileUrl } from "../api";
import { measureWith } from "./boxText";

/** The letter of the names in the drawings, to know how much fits in a box. */
export const boxMeasure = measureWith('"Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif');

export function BoxPhoto({ id, x, y, size }: { id: number; x: number; y: number; size: number }) {
  return (
    <g className="box-photo" data-app="">
      <image href={fileUrl("photo", id)} x={x} y={y} width={size} height={size} preserveAspectRatio="xMidYMin slice" />
      <circle cx={x + size / 2} cy={y + size / 2} r={size / 2} />
    </g>
  );
}

export function BoxName({ text, x, y, step }: { text: string[]; x: number; y: number; step: number }) {
  return (
    <text x={x} y={y}>
      {text.map((l, i) => (
        <tspan key={i} x={x} dy={i ? step : 0}>
          {l}
        </tspan>
      ))}
    </text>
  );
}

/** «+12» (people not drawn: a click opens them) or «−» (folds them); `x`, `y`: its middle. */
export function BoxPlus({ n, open, x, y, title, onClick }: { n: number; open: boolean; x: number; y: number; title: string; onClick: () => void }) {
  const label = open ? "−" : `+${n}`;
  const w = Math.max(18, 9 + label.length * 6.6);
  return (
    <g
      data-app=""
      className={`box-plus${open ? " open" : ""}`}
      transform={`translate(${x},${y})`}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <title>{title}</title>
      <rect className="plus-box" x={-w / 2} y={-8} width={w} height={16} rx={8} />
      <text className="plus-n" y={4} textAnchor="middle">
        {label}
      </text>
    </g>
  );
}
