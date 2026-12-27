// node fotos-lugares-deidades.mjs <plan.json> [puerto]   (25-12-2026)
// Plan: { places: [{ id, name, photo, images: [{ path, cap }], credit }], persons: [{ id, name, photo, images: [{ path, cap }] }], captions: [{ place, id, from, to }] }
// A place or a record that already has a main picture keeps it; a picture whose caption is already in the gallery is not put twice;
// the credit of a picture of a record goes in its caption, and that
// of a place at the end of the place's «source» once. `captions` puts right a caption only if it still says «from». Twice = nothing.
import fs from "node:fs";
const [, , file, port = "9333"] = process.argv;
const plan = JSON.parse(fs.readFileSync(file, "utf8"));
const gone = [...plan.places.flatMap((p) => [p.photo, ...p.images.map((i) => i.path)]), ...plan.persons.flatMap((p) => [p.photo, ...(p.images ?? []).map((i) => i.path)])].filter((p) => p && !fs.existsSync(p));
if (gone.length) throw new Error("no file: " + gone.join(", "));
const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const ws = new WebSocket(list.find((p) => p.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
const expr = `(async () => { try {
  const inv = window.__TAURI_INTERNALS__.invoke;
  const plan = ${JSON.stringify(plan)};
  const n = { placePhotos: 0, gallery: 0, credits: 0, personPhotos: 0, personGallery: 0, captions: 0 }, other = [];
  const get = async (id) => (await inv("list_places")).find((p) => p.id === id);
  for (const g of plan.places) {
    let p = await get(g.id);
    if (!p || p.name !== g.name) { other.push(g.id + ": not «" + g.name + "»"); continue; }
    if (g.photo && !p.hasPhoto) { await inv("set_place_photo", { id: g.id, path: g.photo }); n.placePhotos++; }
    for (const im of g.images) {
      if (p.images.some((x) => x.name === im.cap)) continue;
      const had = new Set(p.images.map((x) => x.id));
      await inv("add_place_images", { id: g.id, paths: [im.path] });
      p = await get(g.id);
      const it = p.images.find((x) => !had.has(x.id));
      if (!it) { other.push(g.id + ": " + im.cap + " was not put in"); continue; }
      await inv("rename_place_image", { imageId: it.id, name: im.cap });
      it.name = im.cap; n.gallery++;
    }
    if (g.credit && !(p.source ?? "").includes(g.credit.replace(/^Photos: /, ""))) {
      const s = (p.source ?? "").replace(/[.\\s]*$/, "");
      const source = !s ? g.credit : /Photos: /.test(s) ? s + "; " + g.credit.replace(/^Photos: /, "") : s + ". " + g.credit;
      await inv("save_place", { id: g.id, fields: { name: p.name, aka: p.aka, region: p.region, location: p.location, about: p.about, source, lat: p.lat, lon: p.lon, people: p.people } });
      n.credits++;
    }
  }
  const persons = new Map((await inv("list_persons")).map((p) => [p.id, p]));
  for (const g of plan.persons) {
    const p = persons.get(g.id);
    if (!p || p.name !== g.name) { other.push("#" + g.id + ": not «" + g.name + "»"); continue; }
    if (g.photo && !p.hasPhoto) { await inv("set_person_photo", { id: g.id, path: g.photo }); n.personPhotos++; }
    for (const im of g.images ?? []) {
      const had = await inv("get_person", { id: g.id });
      if (had.imageNames.includes(im.cap)) continue;
      await inv("add_person_images", { id: g.id, paths: [im.path] });
      const it = (await inv("get_person", { id: g.id })).images.find((x) => !had.images.includes(x));
      if (!it) { other.push("#" + g.id + ": " + im.cap + " was not put in"); continue; }
      await inv("rename_person_image", { imageId: it, name: im.cap }); n.personGallery++;
    }
  }
  for (const c of plan.captions ?? []) {
    const im = (await get(c.place))?.images.find((x) => x.id === c.id);
    if (im?.name === c.from) { await inv("rename_place_image", { imageId: c.id, name: c.to }); n.captions++; }
    else if (im?.name !== c.to) other.push("caption " + c.id + ": " + im?.name);
  }
  return { ...n, other };
} catch (e) { return { error: String(e) }; } })()`;
ws.onmessage = (m) => { const d = JSON.parse(m.data); console.log(JSON.stringify(d.result?.result?.value ?? d.result?.exceptionDetails ?? d, null, 1)); ws.close(); process.exit(0); };
ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression: expr, awaitPromise: true, returnByValue: true } }));
