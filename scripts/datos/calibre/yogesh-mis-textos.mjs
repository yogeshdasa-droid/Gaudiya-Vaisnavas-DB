// node yogesh-mis-textos.mjs [puerto] [--hacer]
// Whisper (20-12-2026): the «Yogesh Dāsa» record of the Calibre import is himself — his favourite books
// and books still to read. They go to «Mis textos › Mantras» and «Mis textos › Pendientes de leer»
// and the record is removed (it has no texts of its own).
// There is no «move to folder» command: update_doc with collection "Mis textos/X" puts dir = that, and
// rename_folder of that dir to "X" then sets collection back to "Mis textos" (first part of the dir).
const args = process.argv.slice(2);
const doIt = args.includes("--hacer");
const [port = "9336"] = args.filter((a) => !a.startsWith("--"));
const plan = {
  person: 2424, name: "Yogesh Dāsa", from: "Libros/Yogesh Dāsa",
  folders: {
    "Mantras": [6240, 6344, 6345, 6346, 6347, 6385, 6427, 6428, 6815],
    "Pendientes de leer": [6375, 6382, 6383, 6386, 6429, 6432, 6453, 6454, 6758],
  },
};
const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const page = list.find((p) => p.url.includes("localhost:1421") || p.url.includes("tauri.localhost"));
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
const run = (expr) =>
  new Promise((res) => {
    ws.onmessage = (m) => res(JSON.parse(m.data).result?.result?.value);
    ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression: expr, awaitPromise: true, returnByValue: true } }));
  });
const out = await run(`(async () => {
  try {
    const inv = window.__TAURI_INTERNALS__.invoke, plan = ${JSON.stringify(plan)}, doIt = ${doIt};
    const log = [];
    for (const [folder, ids] of Object.entries(plan.folders)) {
      const dir = "Mis textos/" + folder;
      for (const id of ids) {
        const d = (await inv("get_doc", { id })).doc;
        if (d.dir === dir) { log.push(id + " already in " + dir); continue; }
        if (d.dir !== plan.from) return { error: id + " is in " + d.dir };
        if (doIt) await inv("update_doc", { docId: id, meta: { title: d.title, date: d.date || "", collection: dir, personId: d.personId } });
        log.push(id + " «" + d.title + "» → " + dir);
      }
      if (doIt) await inv("rename_folder", { dir, name: folder });
    }
    const p = await inv("get_person", { id: plan.person }).catch(() => null);
    if (p) {
      if (p.name !== plan.name) return { error: "record " + plan.person + " is " + p.name, log };
      if ((p.docs || []).length) return { error: "record still has texts", log };
      if (doIt) await inv("delete_person", { id: plan.person });
      log.push("record " + plan.person + " " + plan.name + " removed");
    } else log.push("record already removed");
    return { doIt, log };
  } catch (e) { return { error: String(e) }; }
})()`);
console.log(JSON.stringify(out, null, 1));
ws.close();
