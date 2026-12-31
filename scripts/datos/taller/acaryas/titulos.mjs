// what each garbled title of the four books says: read back 29 places, and looked for in the deciphered text (its table of contents first)
import fs from "node:fs"; import { DatabaseSync } from "node:sqlite";
import { back, stretches } from "./runs2.mjs";
const S = process.cwd() + "/";
export const caps = (id, t) => id === 6672 ? t.replace(/[\p{Lu}01]*\p{Lu}[\p{Lu}01’-]*/gu, (w) => /[01]/.test(w) && !/^\d+$/.test(w) ? w.replace(/1/g, "N").replace(/0/g, "M") : w) : id === 6671 ? t.replace(/[\p{Lu}5]*\p{Lu}[\p{Lu}5’-]*/gu, (w) => w.replace(/5/g, "R")) : t;
export const plain = (id) => caps(id, JSON.parse(fs.readFileSync(`${S}acaryas/${id}.json`, "utf8")).sections.map((s) => s.text).join("\n\n"));
/** letters only, in capitals, what has a mark as «·»; and where each one was */
function squeeze(t) { let k = ""; const at = []; for (let i = 0; i < t.length; i++) { const c = t[i]; if (/[\s#*\-‐‑­]/.test(c)) continue; k += c.charCodeAt(0) < 128 ? c.toUpperCase() : "·"; at.push(i); } return { k, at }; }
const esc = (c) => c.replace(/[.*+?^${}()|[\]\\\-]/g, "\\$&");
export function finder(id) {
  const t = plain(id), { k, at } = squeeze(t);
  return (word) => { // one garbled word (its title twice, or once)
    let d = back(word).replace(/[ -]/g, "").replace(/\^/g, "·"), h = d.length / 2;
    if (Number.isInteger(h) && d.slice(0, h) === d.slice(h)) d = d.slice(0, h);
    const re = new RegExp([...d].map((c) => c === "·" ? ".{0,2}?" : c.charCodeAt(0) < 128 ? esc(c.toUpperCase()) : ".").join(""), "g");
    const all = [...k.matchAll(re)].map((m) => t.slice(at[m.index], at[m.index + m[0].length - 1] + 1).replace(/[#*]/g, "").replace(/\s+/g, " "));
    return { d, all };
  };
}
if (process.argv[1].endsWith("titulos.mjs")) {
  const db = new DatabaseSync(S + "copia/biodata.db", { readOnly: true });
  for (const id of process.argv.slice(2).map(Number)) {
    const find = finder(id); let n = 0, toc = 0, none = 0;
    for (const s of db.prepare("select ordinal,heading,text from sections where doc_id=? order by ordinal").all(id)) for (const [i, l] of s.text.split("\n").entries()) for (const x of stretches(l)) {
      if (/^[\W_]*(?:[A-Z][a-z]|\p{L}{1,3}[*.,;:”’)]*$)/u.test(x) && x.length < 12) continue;
      const words = x.split(" ").filter((w) => w.length > 3);
      const r = words.map((w) => { const f = find(w); return f.all.find((a) => /\p{Ll}{2}/u.test(a)) ?? f.all[0] ?? "¿" + f.d + "?"; }).join(" | ");
      n++; if (/¿/.test(r)) none++; if (/\p{Ll}{2}/u.test(r)) toc++;
      console.log(`${id} ${s.ordinal}:${i} ${r}`);
    }
    console.log("====", id, n, "titles,", toc, "as in its contents,", none, "not found");
  }
}
