// node fichas17.mjs fichas17.json [puerto] [--hacer]
// Fills the records created when the Calibre library was imported (20-12-2026, approved by Whisper):
//  1. merges: the Calibre record goes into the record that already existed (fields of «into» kept),
//     and its book folder «Libros/<old name>» is renamed to the name of «into» (or «folderTo»);
//  2. attach: orphan texts (no record) given to a record;
//  3. persons: fields (tags emptied, so «Calibre, por completar» go away) and a «Texto principal».
//     A new name also renames the book folder, so the record's Library still finds its books.
// Without --hacer it only checks the names and says what it would do. Running it twice changes nothing.
import fs from "node:fs";
const args = process.argv.slice(2);
const doIt = args.includes("--hacer");
const [file, port = "9336"] = args.filter((a) => !a.startsWith("--"));
const plan = JSON.parse(fs.readFileSync(file, "utf8"));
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
    const inv = window.__TAURI_INTERNALS__.invoke;
    const plan = ${JSON.stringify(plan)}, doIt = ${doIt};
    const keys = ["name", "aka", "appearance", "disappearance", "place", "guru", "disciples", "works", "notes", "tags"];
    const get = (id) => inv("get_person", { id }).catch(() => null);
    const log = [], wrong = [];
    for (const g of plan.merges) {
      const p = await get(g.into), q = await get(g.from);
      if (!p || p.name !== g.name) wrong.push(g.into + " " + g.name + " ≠ " + (p && p.name));
      if (q && q.name !== g.fromName) wrong.push(g.from + " " + g.fromName + " ≠ " + q.name);
    }
    for (const g of plan.persons) {
      const p = await get(g.id);
      if (!p || (p.name !== g.name && p.name !== g.fields.name)) wrong.push(g.id + " " + g.name + " ≠ " + (p && p.name));
    }
    if (wrong.length) return { error: "names do not match", wrong };

    for (const g of plan.merges) {
      const p = await get(g.into);
      const before = Object.fromEntries(keys.map((k) => [k, p[k] ?? ""]));
      const q = await get(g.from);
      let what = "";
      if (q) { if (doIt) await inv("merge_persons", { into: g.into, from: [g.from] }); what += "merge " + g.from; }
      else what += "already merged";
      const to = g.folderTo || g.name;
      if (doIt) {
        await inv("rename_folder", { dir: g.folder, name: to });
        const now = await get(g.into);
        const changed = keys.filter((k) => (now[k] ?? "") !== (before[k] ?? ""));
        if (changed.length) await inv("update_person", { id: g.into, fields: before });
      }
      log.push(g.into + " " + g.name + ": " + what + "; folder " + g.folder + " → Libros/" + to);
    }
    for (const a of plan.attach) {
      const d = (await inv("get_doc", { id: a.doc }).catch(() => null))?.doc;
      if (!d) { log.push("doc " + a.doc + " not found"); continue; }
      if (d.personId === a.person) { log.push("doc " + a.doc + " already in " + a.person); continue; }
      if (doIt) await inv("update_doc", { docId: a.doc, meta: { title: d.title, date: d.date || "", collection: d.collection, personId: a.person } });
      log.push("doc " + a.doc + " «" + d.title + "» → record " + a.person);
    }
    for (const g of plan.persons) {
      const p = await get(g.id);
      const want = { ...Object.fromEntries(keys.map((k) => [k, p[k] ?? ""])), ...g.fields };
      const changed = keys.filter((k) => (p[k] ?? "") !== (want[k] ?? ""));
      let what = changed.length ? "fields " + changed.join(", ") : "fields same";
      if (doIt && changed.length) await inv("update_person", { id: g.id, fields: want });
      if (want.name !== p.name) {
        if (doIt) await inv("rename_folder", { dir: "Libros/" + p.name, name: want.name });
        what += "; folder Libros/" + p.name + " → Libros/" + want.name;
      }
      if (g.text) {
        const has = (p.docs || []).some((d) => d.collection === "Texto principal");
        if (has) what += "; already has a Texto principal";
        else {
          if (doIt) {
            const id = await inv("create_doc", { personId: g.id, title: want.name, collection: "Texto principal" });
            await inv("save_section", { docId: id, ordinal: 0, text: g.text });
            what += "; Texto principal #" + id;
          } else what += "; new Texto principal (" + g.text.length + " chars)";
        }
      }
      log.push(g.id + " " + want.name + ": " + what);
    }
    return { doIt, log };
  } catch (e) { return { error: String(e) }; }
})()`);
console.log(JSON.stringify(out, null, 1));
ws.close();
