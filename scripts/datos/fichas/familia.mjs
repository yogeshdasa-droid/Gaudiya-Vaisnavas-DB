// The family in «Linaje», put in the open app: node familia.mjs <port> [list.txt] [--ver]
// The list has a line for each one: «child>father word» puts it (or changes its word); «-child>father» takes it away. What there already is and the
// list does not name is kept. set_family writes the whole family of a record at once, so each record is sent one time. --ver: only says it.
import fs from "node:fs";
const args = process.argv.slice(2), look = args.includes("--ver");
const [port, file = new URL("./familia.txt", import.meta.url)] = args.filter((a) => a !== "--ver");
const want = new Map(); // id → [[relative, word or null]…]
for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
  if (!line.trim() || line[0] === "#") continue;
  const m = /^(-?)(\d+)>(\d+)(?: (.+))?$/.exec(line.trim());
  if (!m || (!m[1] && !m[4])) throw new Error("no se entiende: " + line);
  want.set(+m[2], [...(want.get(+m[2]) ?? []), [+m[3], m[1] ? null : m[4].trim()]]);
}
const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((p) => p.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let n = 0; const asked = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); asked.get(d.id)?.(d.result); asked.delete(d.id); };
const js = async (expression) => {
  const r = await new Promise((ok) => { asked.set(++n, ok); ws.send(JSON.stringify({ id: n, method: "Runtime.evaluate", params: { expression, awaitPromise: true, returnByValue: true } })); });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.exception?.value ?? r.exceptionDetails.text);
  return r.result.value;
};
const call = (cmd, a = {}) => js(`window.__TAURI_INTERNALS__.invoke(${JSON.stringify(cmd)}, ${JSON.stringify(a)})`);
const all = async () => new Map((await call("list_persons")).map((p) => [p.id, { name: p.name, gurus: new Set(p.links.filter((l) => l.kind !== "family").map((l) => l.guru)), family: p.links.filter((l) => l.kind === "family").map((l) => [l.guru, l.note]) }]));
const now = await all();
let put = 0, changed = 0, taken = 0, records = 0;
for (const [id, list] of want) {
  const p = now.get(id); if (!p) throw new Error("no hay ficha #" + id);
  const rows = new Map(p.family);
  for (const [rel, word] of list) {
    if (!now.has(rel)) throw new Error("no hay ficha #" + rel);
    if (p.gurus.has(rel) && word) { console.log(`#${id} ${p.name}: #${rel} ya está entre sus otros gurus; no se pone`); continue; }
    if (word === null) { if (rows.delete(rel)) taken++; }
    else if (!rows.has(rel)) { rows.set(rel, word); put++; }
    else if (rows.get(rel) !== word) { rows.set(rel, word); changed++; }
  }
  if (JSON.stringify([...rows]) === JSON.stringify(p.family)) continue;
  records++;
  if (!look) await call("set_family", { id, relatives: [...rows] });
}
console.log(`${look ? "habría" : "hechas"}: ${put} líneas nuevas, ${changed} con otra palabra, ${taken} quitadas, en ${records} fichas`);
if (!look) { // is it all there?
  const after = await all(); let bad = 0;
  for (const [id, list] of want) for (const [rel, word] of list) {
    const has = new Map(after.get(id).family).get(rel);
    if (word === null ? has !== undefined : has !== word && !now.get(id).gurus.has(rel)) { bad++; console.log("no quedó", id, rel, word, has); }
  }
  console.log(bad ? bad + " sin poner" : "comprobado: están todas");
}
ws.close();
