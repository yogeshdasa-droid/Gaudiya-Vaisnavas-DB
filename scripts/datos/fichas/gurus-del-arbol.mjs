// The records with no «Guru» whose guru is in the tree (dīkṣā or disciple): written in the record, and the disciple in the record of his guru
// (Whisper, 27-12-2026: «rellena los gurus»). Not with the button of the app («Pasar la Guru Paramparā a las fichas»), which also writes the
// branches that are nobody («Other Vaiṣṇava lines») and adds to what is already written, which says more than the tree.
// Left out: those of a branch that is nobody, and those whose note says that their guru is not known. Run twice, the second time does nothing.
//   node gurus-del-arbol.mjs <port of the app> [--escribir]
const [port, write] = [process.argv[2], process.argv.includes("--escribir")];
const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((p) => p.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); let n = 0;
const send = (method, params) => new Promise((r) => { const id = ++n; const f = (m) => { const d = JSON.parse(m.data); if (d.id === id) (ws.removeEventListener("message", f), r(d.result)); }; ws.addEventListener("message", f); ws.send(JSON.stringify({ id, method, params })); });
const inv = async (cmd, args = {}) => { const r = await send("Runtime.evaluate", { expression: `window.__TAURI_INTERNALS__.invoke(${JSON.stringify(cmd)}, ${JSON.stringify(args)}).then((r) => JSON.stringify(r ?? null))`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(`${cmd}: ${JSON.stringify(r.exceptionDetails.exception ?? r.exceptionDetails).slice(0, 300)}`); return JSON.parse(r.result.value); };
const NOBODY = /^Other (?:Vaiṣṇava lines|sampradāyas)/, UNKNOWN = /own guru is not known/;
const list = await inv("list_persons"), by = new Map(list.map((p) => [p.id, p])), left = { rama: [], nota: [] }; let done = 0;
for (const p of list) {
  const t = p.tree; if (!t?.parent || !["diksa", "disciple"].includes(t.kind)) continue;
  const me = await inv("get_person", { id: p.id }), f = me.person ?? me; if ((f.guru ?? "").trim()) continue;
  const guru = by.get(t.parent);
  if (NOBODY.test(guru.name)) { left.rama.push(p.id); continue; }
  if (UNKNOWN.test(t.note ?? "")) { left.nota.push(p.id); continue; }
  if (write) await inv("relate", { disciple: p.id, guru: guru.id, kind: t.kind, oldGuru: null });
  done++;
}
console.log(`${write ? "escritos" : "se escribirían"}: ${done} · en una rama que no es nadie: ${left.rama.join(", ")} · su guru no se conoce: ${left.nota.join(", ")}`);
ws.close();
