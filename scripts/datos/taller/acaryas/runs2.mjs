// the garbled stretches of a book: neighbours joined, with what they say once read back 29 places
import { DatabaseSync } from "node:sqlite";
export const back = (w) => [...w].map((c) => { const k = c.charCodeAt(0); return k === 32 ? " " : k >= 0x03 && k <= 0x5d ? String.fromCharCode(k + 29) : "·"; }).join("");
const bad = (w) => !/[a-z]{4}/.test(w) && /[A-Z$%&'()*+,\-./0-9:;<=>?@"#]/.test(w) && w.length > 3 && /[$%&'()*+"#<>=@\\]|[0-9][A-Z]|[A-Z][0-9]|[A-Z]{3}[^A-Z\s]?[A-Z]/.test(w)
  && !/^[([“"'‘*_#]*[A-ZĀĪŪṚṢŚṄÑṆḌṬḤṀ’'-]+[*_.,:;!?)\]”"'’]*$/.test(w) && !/^[([]?[\d.,–:;-]+[)\].,;*]*$/.test(w) && !/^\W*$/.test(w) && back(w).replace(/[^A-Za-z]/g, "").length > w.length * 0.4;
const weak = (w) => !/[a-zāīūṛṣśṇṭḍ]{2}/.test(w) && w !== "##" && w !== "###";
export function stretches(line) {
  const out = [], ws = [...line.matchAll(/\S+/g)];
  for (let i = 0; i < ws.length; i++) {
    if (!bad(ws[i][0])) continue;
    let a = i, b = i;
    while (a > 0 && weak(ws[a - 1][0])) a--;
    while (b + 1 < ws.length && (bad(ws[b + 1][0]) || weak(ws[b + 1][0]))) b++;
    out.push(line.slice(ws[a].index, ws[b].index + ws[b][0].length)); i = b;
  }
  return out;
}
if (process.argv[1].endsWith("runs2.mjs")) {
  const db = new DatabaseSync(process.argv[2], { readOnly: true });
  for (const id of process.argv.slice(3).map(Number)) for (const s of db.prepare("select ordinal,heading,text from sections where doc_id=? order by ordinal").all(id)) {
    if (stretches(s.heading ?? "").length) console.log(id, s.ordinal, "HEAD", JSON.stringify(s.heading));
    s.text.split("\n").forEach((l, i) => { for (const x of stretches(l)) console.log(`${id} ${s.ordinal}:${i}`, JSON.stringify(x).slice(0, 420), "\n      →", back(x).slice(0, 260)); });
  }
}
