// node transcribir.mjs   (18-11-2026, para Whisper — Gaudiya Vaisnavas DB, pendiente 8 de «Audios»)
//
// Transcribe, one after another, the English recordings of Śrīla Gurudeva that have no written lecture
// («lista.json», made from the app), with whisper.cpp on the graphics card (large-v3-turbo, English, voice detection
// so that kīrtanas, music and silences are skipped). Each one is saved as it is finished:
//   textos/<n>.json  — what whisper.cpp gives (segments with their times)
//   textos/<n>.md    — the text in paragraphs, each starting with its time «[14:10]» (the app makes those times
//                      buttons that play the recording there)
// Running it again goes on where it stopped (what is in «textos» is not done again). «estado.txt» says how far it
// is; «progreso.log» what happened with each file. Nothing in the audio folder or in the database is touched: the
// texts are loaded into the app later (collection «Transcripciones», linked to their recordings).
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1"));
const BASE = path.resolve(HERE, "..");
const FF = path.join(BASE, "ffmpeg/ffmpeg-n8.1-latest-win64-gpl-shared-8.1/bin/ffmpeg.exe");
const WH = path.join(BASE, "whisper/Release/whisper-cli.exe");
const MODEL = path.join(BASE, "modelos/ggml-large-v3-turbo-q5_0.bin");
const VAD = path.join(BASE, "modelos/ggml-silero-v5.1.2.bin");
const OUT = path.join(HERE, "textos");
const TMP = path.join(HERE, "tmp");
const LOG = path.join(HERE, "progreso.log");
const STATE = path.join(HERE, "estado.txt");
// words that help whisper write the names as they are said in the lectures
const PROMPT =
  "Srila Gurudeva lecture. Krsna, Radhika, Srimati Radharani, Caitanya Mahaprabhu, Nityananda, Srimad-Bhagavatam, Bhagavad-gita, Caitanya-caritamrta, Rupa Gosvami, Sanatana Gosvami, Jiva Gosvami, Vrndavana, Navadvipa, Govardhana, Srila Prabhupada, Bhaktivinoda Thakura, Bhaktisiddhanta Sarasvati, bhakti, prema, rasa, gopis, sadhana, harinama.";

// only one at a time: if another one is working, this one goes away
const LOCK = path.join(HERE, "en-marcha.lock");
try {
  const pid = +fs.readFileSync(LOCK, "utf8");
  if (pid && pid !== process.pid) {
    process.kill(pid, 0); // throws if it is not running
    console.log(`Ya está transcribiendo (proceso ${pid}).`);
    process.exit(0);
  }
} catch {
  /* no lock, or its process is gone */
}
fs.writeFileSync(LOCK, String(process.pid));
process.on("exit", () => {
  try {
    if (+fs.readFileSync(LOCK, "utf8") === process.pid) fs.unlinkSync(LOCK);
  } catch {}
});

fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(TMP, { recursive: true });
const list = JSON.parse(fs.readFileSync(path.join(HERE, "lista.json"), "utf8"));
const log = (s) => fs.appendFileSync(LOG, `${new Date().toLocaleString("es-ES")}  ${s}\n`);
const clock = (s) => {
  s = Math.floor(s);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}` : `${m}:${String(x).padStart(2, "0")}`;
};
const hours = (s) => `${(s / 3600).toFixed(1)} h`;

/** whisper.cpp's segments → paragraphs of about a minute, each with its time */
function toMarkdown(item, segs) {
  const paras = [];
  let cur = null;
  for (const s of segs) {
    const t = (s.offsets?.from ?? 0) / 1000;
    const text = (s.text || "").trim();
    if (!text) continue;
    if (!cur || t - cur.t >= 60 || cur.text.length > 700) {
      cur = { t, text };
      paras.push(cur);
    } else cur.text += " " + text;
  }
  // a line said again and again (whisper stuck on music) is left once
  const clean = paras.map((p) => ({ ...p, text: p.text.replace(/(\b[^.?!]{8,}[.?!]?)(\s+\1){2,}/g, "$1") }));
  const head = [
    `# ${item.title}`,
    "",
    `*Transcripción automática (whisper.cpp, large-v3-turbo), sin revisar.* ${[item.date, item.place].filter(Boolean).join(" · ")}`,
    "",
    `Grabación: \`${item.rel}\``,
    "",
  ];
  return head.join("\n") + "\n" + clean.map((p) => `[${clock(p.t)}] ${p.text}`).join("\n\n") + "\n";
}

const total = list.length;
const totalSecs = list.reduce((n, x) => n + (x.dur || 0), 0);
let doneSecs = 0;
let runSecs = 0;
const t0 = Date.now();
// «set MAX=2» before running: only that many new ones (to try it)
const MAX = +(process.env.MAX || 0) || Infinity;
let fresh = 0;
log(`--- empieza: ${total} grabaciones, ${hours(totalSecs)} de audio`);
for (let i = 0; i < list.length; i++) {
  const item = list[i];
  const md = path.join(OUT, `${item.n}.md`);
  if (fs.existsSync(md)) {
    doneSecs += item.dur || 0;
    continue;
  }
  if (fresh++ >= MAX) break;
  const wav = path.join(TMP, "audio.wav");
  const started = Date.now();
  let ok = false;
  try {
    // 16 kHz mono, which is what whisper.cpp reads
    const ff = spawnSync(FF, ["-v", "error", "-y", "-i", item.path, "-ar", "16000", "-ac", "1", wav], { stdio: ["ignore", "ignore", "pipe"] });
    if (ff.status !== 0) throw new Error("ffmpeg: " + String(ff.stderr).slice(0, 300));
    const base = path.join(OUT, String(item.n));
    const wh = spawnSync(
      WH,
      ["-m", MODEL, "-l", "en", "-f", wav, "-oj", "-of", base, "-np", "-mc", "64", "--vad", "-vm", VAD, "-sns", "--prompt", PROMPT],
      { stdio: ["ignore", "ignore", "pipe"], maxBuffer: 1 << 26 },
    );
    if (wh.status !== 0 || !fs.existsSync(base + ".json")) throw new Error("whisper: " + String(wh.stderr).slice(-400));
    const j = JSON.parse(fs.readFileSync(base + ".json", "utf8"));
    fs.writeFileSync(md, toMarkdown(item, j.transcription || []));
    ok = true;
  } catch (e) {
    log(`ERROR ${item.n} ${item.rel}: ${e.message}`);
    // marked so that it is not tried again and again; delete the .md to try again
    fs.writeFileSync(md + ".error", String(e.message));
    fs.writeFileSync(md, "");
  } finally {
    try { fs.unlinkSync(wav); } catch {}
  }
  const took = (Date.now() - started) / 1000;
  doneSecs += item.dur || 0;
  runSecs += item.dur || 0;
  const speed = runSecs / Math.max(1, (Date.now() - t0) / 1000);
  const left = (totalSecs - doneSecs) / Math.max(0.1, speed);
  if (ok) log(`ok ${item.n}/${total} ${clock(item.dur || 0)} en ${clock(took)}  ${item.rel}`);
  fs.writeFileSync(
    STATE,
    [
      `Transcripciones: ${i + 1} de ${total}  (${Math.round((100 * doneSecs) / Math.max(1, totalSecs))} % del audio)`,
      `Audio hecho: ${hours(doneSecs)} de ${hours(totalSecs)}`,
      `Velocidad: ${speed.toFixed(1)} × tiempo real`,
      `Falta (aprox.): ${hours(left)} de trabajo`,
      `Último: ${item.rel}`,
      `Actualizado: ${new Date().toLocaleString("es-ES")}`,
      "",
    ].join("\r\n"),
  );
}
log("--- terminado");
fs.appendFileSync(STATE, "\r\nTERMINADO\r\n");
