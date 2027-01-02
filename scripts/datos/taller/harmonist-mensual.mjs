// «Harmonist Monthly», the articles of purebhakti.com/resources/harmonist-monthly: their list (by year and special issues) and their
// pages as they are, one every second and a half, in harmonist\mensual. It goes on where it was.   (1-1-2027)   node harmonist-mensual.mjs
import fs from "node:fs";
import path from "node:path";
import { HOME } from "./cambia.mjs";

const B = "https://www.purebhakti.com", ROOT = "/resources/harmonist-monthly", DIR = path.join(HOME, "harmonist", "mensual");
fs.mkdirSync(path.join(DIR, "html"), { recursive: true });
const rest = (ms) => new Promise((r) => setTimeout(r, ms));
const get = async (u) => {
  for (let k = 0; k < 3; k++) {
    await rest(1500 + k * 5000);
    const r = await fetch(B + u, { headers: { "user-agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(40000) }).catch(() => null);
    if (r?.ok) return r.text();
  }
  return null;
};
const links = (h) => [...h.matchAll(/<a[^>]+href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)]
  .map((m) => [m[1].replace(B, "").replace(/&amp;/g, "&"), m[2].replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim()]).filter(([u]) => u.startsWith(ROOT + "/"));
const LIST = path.join(DIR, "lista.json");
let list = fs.existsSync(LIST) ? JSON.parse(fs.readFileSync(LIST, "utf8")) : null;
if (!list) {
  // (the first page has them all: «…/100-year-11/1625-sri-caitanya-s-grace…»)
  const seen = new Map();
  for (const [u, t] of links((await get(ROOT)) ?? "")) { const [cat, art] = u.split("?")[0].slice(ROOT.length + 1).split("/"); if (art && /^\d+-/.test(art) && !(seen.get(art)?.title.length > t.length)) seen.set(art, { cat, url: `${ROOT}/${cat}/${art}`, title: t }); }
  list = [...seen.values()];
  const n = {};
  for (const x of list) n[x.cat] = (n[x.cat] ?? 0) + 1;
  console.log(n);
  fs.writeFileSync(LIST, JSON.stringify(list, null, 1));
}
let bad = 0, done = 0;
for (const a of list) {
  const f = path.join(DIR, "html", a.url.split("/").pop() + ".html");
  if (fs.existsSync(f)) continue;
  const h = await get(a.url);
  if (!h) { console.log("✗", a.url); bad++; continue; }
  fs.writeFileSync(f, h); done++;
}
console.log(`${list.length} artículos; ${done} bajados ahora, ${bad} mal`);
