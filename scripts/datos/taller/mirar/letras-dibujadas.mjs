// The letters that a PDF has drawn as curves (Word does it with the texts that have a shadow), gathered by their shape: each one has the number
// of its shape, in the order in which they come up.   (2-1-2027)
//   node letras-dibujadas.mjs <pdf> <from> <to> <out.json>      → { shapes: [{ id, n, where }], lines: [{ p, y0, y1, glyphs: [[shape, x0, x1, y0, y1]] }] }
import fs from "node:fs";
import * as mupdf from "mupdf";

/** the contours of a path, as they are on the page: their commands, their points and their box */
function contours(path, m) {
  const all = [], pt = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  let c = null;
  const add = (k, ...p) => { c.k += k; for (let i = 0; i < p.length; i += 2) c.p.push(pt(p[i], p[i + 1])); };
  path.walk({ moveTo: (x, y) => { c = { k: "M", p: [pt(x, y)] }; all.push(c); }, lineTo: (x, y) => add("L", x, y), curveTo: (...a) => add("C", ...a), closePath: () => {} });
  return all.filter((c) => c.p.length > 2).map((c) => ({ ...c, x0: Math.min(...c.p.map((p) => p[0])), x1: Math.max(...c.p.map((p) => p[0])), y0: Math.min(...c.p.map((p) => p[1])), y1: Math.max(...c.p.map((p) => p[1])) }));
}

export function drawn(doc, from, to) {
  const shapes = [], lines = [], by = new Map();
  // the number of the shape of a letter: the one that has its curves, point by point
  const shape = (cs, p) => {
    const x = Math.min(...cs.map((c) => c.x0)), y = Math.min(...cs.map((c) => c.y0)), parts = [...cs].sort((a, b) => b.p.length - a.p.length || a.y0 - b.y0), k = parts.map((c) => c.k).join("|"), pts = parts.flatMap((c) => c.p.map(([a, b]) => [a - x, b - y])), same = by.get(k) ?? [];
    let best = same.find((s) => s.pts.every((q, i) => Math.abs(q[0] - pts[i][0]) < 0.35 && Math.abs(q[1] - pts[i][1]) < 0.35));
    if (!best) { best = { id: shapes.length, pts, n: 0, where: [] }; shapes.push(best); same.push(best); by.set(k, same); }
    best.n++;
    if (best.where.length < 4) best.where.push([p, x, y, Math.max(...cs.map((c) => c.x1)) - x, Math.max(...cs.map((c) => c.y1)) - y]);
    return best.id;
  };
  for (let p = from; p <= to; p++) {
    const dev = new mupdf.Device({ fillPath: (path, _eo, m) => {
      const cs = contours(path, m).sort((a, b) => a.x0 - b.x0), y0 = Math.min(...cs.map((c) => c.y0)), y1 = Math.max(...cs.map((c) => c.y1));
      if (cs.length && y0 >= 60 && y1 <= 785) lines.push({ p, y0, y1, cs });
    } });
    doc.loadPage(p - 1).run(dev, mupdf.Matrix.identity);
    dev.close();
  }
  // the contours that are one letter: the hole of the «o», the dot of the «i», the line of the «ā»
  return { lines: lines.map((l) => {
    const G = [];
    for (const c of l.cs) {
      const g = G.findLast((g) => Math.min(g.x1, c.x1) - Math.max(g.x0, c.x0) > 0.55 * Math.min(g.x1 - g.x0, c.x1 - c.x0));
      if (g) { g.cs.push(c); g.x0 = Math.min(g.x0, c.x0); g.x1 = Math.max(g.x1, c.x1); } else G.push({ x0: c.x0, x1: c.x1, cs: [c] });
    }
    return { p: l.p, y0: l.y0, y1: l.y1, glyphs: G.map((g) => [shape(g.cs, l.p), g.x0, g.x1, Math.min(...g.cs.map((c) => c.y0)), Math.max(...g.cs.map((c) => c.y1))]) };
  }), shapes: shapes.map(({ id, n, where }) => ({ id, n, where })) };
}

if (process.argv[1]?.endsWith("letras-dibujadas.mjs")) {
  const [pdf, from, to, out] = process.argv.slice(2), r = drawn(mupdf.Document.openDocument(fs.readFileSync(pdf), "application/pdf"), +from, +to);
  fs.writeFileSync(out, JSON.stringify(r));
  console.log(r.lines.length, "líneas;", r.lines.reduce((n, l) => n + l.glyphs.length, 0), "letras;", r.shapes.length, "formas");
}
