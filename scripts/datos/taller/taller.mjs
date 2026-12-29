// The workshop: reads by itself, book by book, the ones that are photos of their pages, and leaves for each one its text (for the app)
// and its EPUB. It never touches the PDFs, nor writes in the library of the app.   node taller.mjs [--arranque] [--solo=id,id]
//   · it starts with the computer (arranca.vbs, in the Startup folder), in the lowest priority: two pages at a time. When nobody has
//     touched the keyboard or the mouse for five minutes, three, and a little more priority;
//   · it waits while what is in front is in full screen (a game, a film), and with the file «PARAR» it stops;
//   · every page read is kept: switched off at any moment, it goes on from there.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { HOME } from "./cambia.mjs";
import { corrector } from "./letras.mjs";
import { shape } from "./forma.mjs";
import { books as shelves, save } from "./libro.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), H = (f) => path.join(HOME, f);
const AT_ONCE = 3, // the third one only works when nobody is at the computer («.solo»)
  FIRST = [6499, 6947, 6998, 6999, 6071, 6874, 6447, 6477]; // the works that Whisper waits for in Verses
const only = process.argv.find((a) => a.startsWith("--solo="))?.slice(7).split(",").map(Number);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(H(f), "utf8")); } catch { return d; } };
const write = (f, v) => { fs.writeFileSync(H(f) + ".x", typeof v === "string" ? v : JSON.stringify(v, null, 1)); fs.renameSync(H(f) + ".x", H(f)); };
const log = (s) => { const l = `${new Date().toLocaleString("es-ES")}  ${s}`; console.log(l); fs.appendFileSync(H("registro.log"), l + "\n"); };

fs.mkdirSync(H("paginas"), { recursive: true });
fs.mkdirSync(H("textos"), { recursive: true });
// only one at a time
try {
  const pid = +fs.readFileSync(H(".vivo"), "utf8");
  process.kill(pid, 0);
  if (Date.now() - fs.statSync(H(".vivo")).mtimeMs < 180000) { console.log("ya está trabajando"); process.exit(0); }
} catch { /* nobody */ }
fs.writeFileSync(H(".vivo"), String(process.pid));
setInterval(() => fs.utimesSync(H(".vivo"), new Date(), new Date()), 30000).unref();
// the pace for the next time that the computer is switched on, and only once (Whisper, 28-12-2026: «esta tarde, cuando lo encienda, en baja»)
if (process.argv.includes("--arranque")) try { fs.renameSync(H("RITMO al encender"), H("RITMO")); } catch { /* nothing asked for */ }
// Whisper, 25-12-2026: «prioridad media», and «voy a usar el pc, ponlo en baja»: the lowest one while somebody is at the computer
const { PRIORITY_LOW: LOW, PRIORITY_BELOW_NORMAL: MEDIUM, PRIORITY_HIGH: HIGH } = os.constants.priority;
// and the file RITMO (27-12-2026: «ponlo en alta, que salgo», «en baja, que voy a jugar»): «alta», the highest one with nobody there; «baja»,
// always the lowest, and two readers: the pad of a game does not count for Windows as somebody at the computer; «media», always the middle one
// (the third reader, only with nobody there). Without it, by itself
const pace = (still) => {
  let r = ""; try { r = fs.readFileSync(H("RITMO"), "utf8").trim().toLowerCase(); } catch { /* by itself */ }
  return r === "baja" ? LOW : r === "media" ? MEDIUM : r === "alta" ? (still > 120 ? HIGH : LOW) : still > 300 ? MEDIUM : LOW;
};
let level = LOW, readers = [];
const gear = (p) => { level = p; for (const pid of [process.pid, ...readers]) try { os.setPriority(pid, p); } catch { /* it has just ended */ } }; // (those that they start have it too)
gear(LOW);
for (const f of [".pausa", ".solo"]) fs.rmSync(H(f), { force: true });
const stopped = () => fs.existsSync(H("PARAR"));
if (process.argv.includes("--arranque")) for (let i = 0; i < 18; i++) await sleep(10000); // let the computer start in peace

// is there something in full screen (Windows says it: a game, a film, a presentation), and in front? MediaHub, left behind another window, does
// not count (Whisper, 25-12-2026: it did not read all the evening), nor what nobody has touched for two hours
const eye = spawn("powershell.exe", ["-NoProfile", "-WindowStyle", "Hidden", "-Command", `Add-Type -Namespace W -Name S -MemberDefinition '[DllImport("shell32.dll")] public static extern int SHQueryUserNotificationState(out int s); [StructLayout(LayoutKind.Sequential)] public struct L { public uint n; public uint t; } [DllImport("user32.dll")] public static extern bool GetLastInputInfo(ref L l); [StructLayout(LayoutKind.Sequential)] public struct R { public int l, t, r, b; } [StructLayout(LayoutKind.Sequential)] public struct M { public int n; public R m; public R w; public int f; } [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow(); [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out R r); [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr h, int f); [DllImport("user32.dll")] static extern bool GetMonitorInfo(IntPtr h, ref M m); [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, System.Text.StringBuilder s, int n); public static int Front() { IntPtr h = GetForegroundWindow(); if (h == IntPtr.Zero) return 0; var c = new System.Text.StringBuilder(99); GetClassName(h, c, 99); if (c.ToString() == "Progman" || c.ToString() == "WorkerW") return 0; R r; GetWindowRect(h, out r); var m = new M(); m.n = Marshal.SizeOf(m); GetMonitorInfo(MonitorFromWindow(h, 2), ref m); return r.l <= m.m.l && r.t <= m.m.t && r.r >= m.m.r && r.b >= m.m.b ? 1 : 0; }'; $l = New-Object W.S+L; $l.n = 8; while ($true) { $s = 0; [void][W.S]::SHQueryUserNotificationState([ref]$s); [void][W.S]::GetLastInputInfo([ref]$l); [Console]::Out.WriteLine("$s/" + [int](([uint32][Environment]::TickCount - $l.t) / 1000) + "/" + [W.S]::Front()); [Console]::Out.Flush(); Start-Sleep 15 }`], { windowsHide: true, stdio: ["ignore", "pipe", "ignore"] });
let playing = false;
eye.stdout.on("data", (b) => {
  const [s, still, front] = String(b).trim().split(/\s+/).at(-1).split("/").map(Number), want = pace(still);
  const now = (s === 3 || ((s === 2 || s === 4) && front === 1)) && (still < 7200 || want === LOW); // (in «baja», a long game with the pad)
  if (level !== want) gear(want);
  if (want === HIGH || (want === MEDIUM && still > 300)) fs.writeFileSync(H(".solo"), ""); else fs.rmSync(H(".solo"), { force: true });
  if (now !== playing) { playing = now; if (now) fs.writeFileSync(H(".pausa"), ""); else fs.rmSync(H(".pausa"), { force: true }); log(now ? "en pausa: hay algo a pantalla completa" : "sigo"); }
});
const end = (code = 0) => { eye.kill(); for (const f of [".pausa", ".solo"]) fs.rmSync(H(f), { force: true }); fs.rmSync(H(".vivo"), { force: true }); process.exit(code); };
process.on("SIGINT", () => end()); process.on("SIGTERM", () => end());

const info = shelves();
const state = read("estado.json", {}), list = read("lista.json", {});
const books = [];
for (const [id, kind] of Object.entries(list)) {
  const b = info.get(+id);
  if (b?.pdf && (only ? only.includes(+id) : kind === "foto")) books.push({ ...b, mb: fs.statSync(b.pdf).size / 1e6 });
}
const rank = (b) => { const i = FIRST.indexOf(b.id); return i < 0 ? 100 + b.mb : i; };
books.sort((a, b) => rank(a) - rank(b));

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
let speed = []; // [time, pages] of the last ones
function report(now) {
  const rows = books.map((b) => ({ ...b, ...(state[b.id] ?? {}) })), done = rows.filter((r) => r.done), pages = rows.reduce((s, r) => s + (r.pages ?? 0), 0), readP = rows.reduce((s, r) => s + (r.read ?? (r.done ? r.pages : 0) ?? 0), 0);
  const [a, z] = [speed[0], speed.at(-1)], hour = a && z && z[0] - a[0] > 120000 ? Math.round((z[1] - a[1]) / ((z[0] - a[0]) / 3600000)) : 0;
  const cell = (r) => (r.done ? (r.error ? `<td class="m">no se pudo</td><td>${esc(r.error)}</td>` : `<td class="${r.quality >= 0.9 ? "b" : r.quality >= 0.8 ? "" : "m"}">${Math.round(r.quality * 100)} %</td><td>${r.verses} versos${r.quality < 0.8 ? " · dudoso: mejor su PDF" : ""}</td>`) : r.read ? `<td>leyendo</td><td>${r.read} de ${r.pages}</td>` : "<td>—</td><td></td>");
  write("Informe.html", `<!doctype html><html lang="es"><meta charset="utf-8"><meta http-equiv="refresh" content="60"><title>Taller de libros</title><style>body{font:15px/1.5 Consolas,monospace;max-width:1000px;margin:30px auto;padding:0 16px;background:#f7f1e3;color:#2b2420}h1{font-size:22px}table{border-collapse:collapse;width:100%}td,th{text-align:left;padding:5px 8px;border-bottom:1px solid #0002}.b{color:#1a7a3c}.m{color:#b03a2e}progress{width:100%;height:18px}</style><h1>Taller de libros</h1><p><b>${done.length} de ${books.length}</b> libros · ${readP} páginas leídas${hour ? ` · unas ${hour} por hora` : ""}<br>${esc(now)} · ${new Date().toLocaleString("es-ES")}</p><progress max="${books.length}" value="${done.length}"></progress><p>El porcentaje dice cuántas palabras se reconocen: verde, muy bien leído. Para pararlo: «Parar el taller»; para seguir: «Seguir el taller».</p><table><tr><th>N.º</th><th>Libro</th><th>Páginas</th><th>Lectura</th><th></th></tr>${rows.sort((x, y) => (y.at ?? 0) - (x.at ?? 0)).map((r) => `<tr><td>#${r.id}</td><td>${r.epub ? `<a href="file:///${esc(encodeURI(r.epub.replace(/\\/g, "/")))}">${esc(r.title)}</a>` : esc(r.title)}</td><td>${r.pages ?? ""}</td>${cell(r)}</tr>`).join("")}</table></html>`);
}
const count = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^\d+\.json$/.test(f)).length : 0);

log(`empiezo: ${books.filter((b) => !state[b.id]?.done).length} libros por leer de ${books.length}`);
const c = corrector();
let before = 0;
for (const b of books) {
  if (state[b.id]?.done || stopped()) continue;
  const dir = H(`paginas/${b.id}`), st = (state[b.id] = { ...(state[b.id] ?? {}), at: Date.now() });
  try {
    fs.mkdirSync(dir, { recursive: true });
    for (const f of fs.readdirSync(dir)) if (/\.(?:toma|png|x)$/.test(f)) fs.unlinkSync(path.join(dir, f)); // what a power cut left half done
    const kids = Array.from({ length: AT_ONCE }, (_, i) => spawn(process.execPath, ["--max-old-space-size=3000", path.join(here, "lee.mjs"), b.pdf, dir, ...(i > 1 ? ["--solo"] : [])], { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] }));
    let err = "", alive = kids.length;
    readers = kids.map((k) => k.pid);
    gear(level);
    for (const k of kids) { k.stderr.on("data", (x) => (err += x)); k.on("exit", () => alive--); }
    for (let i = 0; alive; i++) {
      await sleep(2000);
      if (stopped()) { kids.forEach((k) => k.kill()); break; }
      if (i % 15 === 14) {
        const total = path.join(dir, "total.txt");
        st.read = count(dir); st.pages = fs.existsSync(total) ? +fs.readFileSync(total, "utf8") : st.pages;
        speed.push([Date.now(), before + st.read]); if (speed.length > 120) speed.shift();
        write("estado.json", state); report(playing ? "En pausa: hay algo a pantalla completa" : `Leyendo «${b.title}»`);
      }
    }
    if (stopped()) break;
    const total = +fs.readFileSync(path.join(dir, "total.txt"), "utf8"), files = fs.readdirSync(dir).filter((f) => /^\d+\.json$/.test(f)).sort();
    if (files.length < total) throw new Error(`faltan páginas: ${files.length} de ${total}. ${err.slice(-300)}`);
    const pages = files.map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"))), wrong = pages.filter((p) => p.error).length;
    const r = shape(pages.filter((p) => !p.error), c.has);
    if (wrong > total * 0.1 || !r.sections.length) throw new Error(wrong ? `${wrong} páginas no se pueden dibujar: ${pages.find((p) => p.error).error}` : "no hay texto en sus páginas");
    const { file, less, title } = save(info, b, { sections: r.sections, quality: r.quality, pages: total }, "leído de la foto de sus páginas: puede tener erratas");
    state[b.id] = { ...st, done: true, at: Date.now(), pages: total, read: total, quality: r.quality, verses: r.verses, words: r.words, wrong, less, epub: file };
    delete state[b.id].error;
    before += total;
    log(`#${b.id} «${title.slice(0, 60)}»: ${total} páginas, ${Math.round(r.quality * 100)} % de palabras reconocidas, ${r.verses} versos`);
  } catch (e) {
    st.error = String(e.message ?? e).slice(0, 300);
    st.fails = (st.fails ?? 0) + 1;
    st.done = st.fails >= 3; // it is tried again the next times that the workshop starts
    log(`#${b.id} «${b.title.slice(0, 60)}» NO: ${st.error}`);
  }
  write("estado.json", state); report("Trabajando");
}
write("estado.json", state);
report(stopped() ? "Parado por ti" : "Terminado");
log(stopped() ? "parado" : `terminado: ${books.filter((b) => state[b.id]?.done).length} de ${books.length}`);
end();
