// Pone título a los .mp4 que hizo convertir-rm.mjs: «ac 16_P03.mp4» → «ac 16_P03 · Srimad-Bhagavatam 1.8.25, Los Angeles 1973.mp4».
// El título es el que enseña el propio vídeo al empezar (mirados uno a uno el 26-12-2026); el que no enseña ninguno se queda como
// está. Se puede lanzar las veces que haga falta. No toca los .rm ni los .mp4 que ya eran de Whisper (ac 12_P03).
// Uso: node titulos-prabhupada.mjs "<carpeta>" [ver]     («ver»: solo dice lo que haría)
import { readdirSync, existsSync, renameSync, copyFileSync } from "node:fs";
import { join } from "node:path";

const [, , RAIZ, MODO] = process.argv;
if (!RAIZ) throw new Error('Uso: node titulos-prabhupada.mjs "<carpeta>" [ver]');

const SB = (v, donde) => `Srimad-Bhagavatam ${v}, ${donde}`;
const LA = "Los Angeles 1973", NY = "New York 1973", NV74 = "New Vrindavana 1974";
const ROTULO = " (solo el rótulo)";
const T = {
  "01_P03": "The Acharya, part 1", "01_P04": "The Acharya, part 2", "01_P05": "Your Ever Well-Wisher",
  "02_P02": "The Acharya, part 4", "02_P03": "The Acharya, part 5", "02_P04": "The Acharya, part 3",
  "03_P03": "Hare Krishna, San Francisco, April 1967", "03_P05": "Happiness on 2nd Avenue", "03_P09": "The Full Nectarine", "03_P10": "Vaishnavas",
  "04_P06": "Inside Hare Krishna",
  "05_P03": "His final pastimes, Vrindavana, October–November 1977", "05_P04": "Srila Prabhupada in Bombay, 1970–1977",
  "05_P06": "Bali Mardan's Wedding, Los Angeles 1973", "05_P07": "Car Ride After Morning Walk, Denver, June 1975",
  "05_P08": "Prabhupada Speaks With Vaikunthanath's Parents, New Vrindavana, June 1976",
  "06_P03": "Morning Meditations, Chanting Japa with Srila Prabhupada", "06_P04": "Srila Prabhupada in New Dwarka, 1971–1976",
  "07_P03": "Ratha-Yatra (cont.), Prabhupada's Lecture & Television News, Philadelphia 1975", "07_P04": "Ratha-Yatra, Morning Class, Philadelphia 1975",
  "07_P05": "Ratha-Yatra, Festival Procession, Philadelphia 1975", "07_P06": "Ratha-Yatra, San Francisco, 1974 or 1975",
  "08_P03": "Initiations, Melbourne 1974", "08_P04": "Prabhupada Speaks at Latrobe University, Melbourne", "08_P05": "Ratha-Yatra Festival, Sydney, June 1974",
  "08_P06": "TV Coverage of Prabhupada's First Visit to Australia, 1971", "08_P07": "Town Hall Program & Start of Ratha-Yatra Festival, Melbourne 1974",
  "08_P09": "Morning Walks & Preaching Programs, Melbourne 1974",
  "10_P04": "Arrival Lecture, Pittsburgh 1972", "10_P05": "Airport Conversation, New York 1974", "10_P06": "Illicit Sex and Social Service, Melbourne, May 1975",
  "11_P03": "Vyasa Puja, Prabhupada's Birthday Celebration, New Vrindavana 1973", "11_P03_02": "Vyasa Puja (cont.), New Vrindavana 1973", "11_P04": "Brilliant as the Sun",
  "12_P02": `Bhagavad-gita 2.13, ${NY}`,
  "13_P01": SB("1.2.6", "New Vrindavana 1972"), "13_P02": SB("1.2.7", "New Vrindavana 1972"),
  "13_P03": "Room Conversation, Krishna Consciousness Outside the Temple, New York 1972", "13_P04": "Bhagavad-gita, The Yoga System, May 27, 1972",
  "13_P05": "Who is Krishna, Boston 1971", "13_P06": "Out-Takes from Matchless Gifts, New York 1966", "13_P09": "Video Quality" + ROTULO,
  // (en los discos 14, 15 y 19 los rótulos van en vídeos aparte y no se ve cuál es de cuál: se dice entre cuáles está)
  "14_P03": SB("1.2.17–20", NV74), "14_P04": SB("1.2.17–20", NV74), "14_P05": SB("1.2.17–20", NV74), "14_P06": SB("1.2.17–20", NV74),
  "14_P07": SB("1.2.17", NV74) + ROTULO, "14_P08": SB("1.2.19", NV74) + ROTULO, "14_P09": SB("1.2.20", NV74) + ROTULO, "14_P10": SB("1.2.18", NV74) + ROTULO,
  "15_P03": SB("1.8.20–21", NY), "15_P06": SB("1.8.20–21", NY), "15_P07": SB("1.8.23", "Los Angeles, April 15, 1973"),
  "15_P04": SB("1.8.20", NY) + ROTULO, "15_P05": SB("1.8.21", NY) + ROTULO, "15_P08": SB("1.8.23", LA) + ROTULO,
  "16_P03": SB("1.8.25", LA), "16_P04": SB("1.8.26", "Los Angeles, April 18, 1973"), "16_P05": SB("1.8.27", LA), "16_P06": SB("1.8.28", LA),
  "17_P03": SB("1.8.29", LA), "17_P04": SB("1.8.31", LA), "17_P05": SB("1.8.32", "Los Angeles, April 26, 1973"), "17_P06": SB("1.8.30", "Los Angeles, April 22, 1973"),
  "18_P03": SB("1.8.33", LA),
  "19_P03": SB("1.14.43–1.15.1", NY), "19_P04": SB("1.14.43–1.15.1", NY), "19_P05": SB("1.14.43–1.15.1", NY),
  "19_P06": SB("1.14.43", NY) + ROTULO, "19_P07": SB("1.14.44", NY) + ROTULO, "19_P08": SB("1.15.1", NY) + ROTULO,
  "20_P03": "Images of Srila Prabhupada, part 1, 1967–1971", "20_P04": "Images of Srila Prabhupada, part 2, 1971–1973",
  "21_P03": "Images of Srila Prabhupada, part 3, 1973", "21_P04": "Images of Srila Prabhupada, part 4, 1973–1974",
  "22_P03": "Images of Srila Prabhupada, part 5, 1974–1975", "22_P04": "Images of Srila Prabhupada, part 6, 1975",
  "23_P03": "Images of Srila Prabhupada, part 7, 1967–1976", "23_P04": "Images of Srila Prabhupada, part 8, 1976–1977", "23_P05": "Lecture, Melbourne 1975",
};
// (el disco 9 es la misma película que el 7: la imagen es idéntica)
for (const p of ["P03", "P04", "P05", "P06"]) T["09_" + p] = T["07_" + p];
T["09_P00"] = "ITV Productions" + ROTULO;
const malo = Object.values(T).find((t) => /[\\/:*?"<>|]/.test(t));
if (malo) throw new Error(`Windows no admite ese nombre: ${malo}`);

let hechos = 0;
for (const d of readdirSync(RAIZ, { withFileTypes: true }).filter((e) => e.isDirectory() && /^AC \d+$/i.test(e.name))) {
  const dir = join(RAIZ, d.name), hay = readdirSync(dir), sin = [];
  for (const f of hay.filter((n) => /^ac \d+_P.*\.mp4$/i.test(n) && !/\.tmp\.mp4$/i.test(n) && !n.includes(" · "))) {
    const base = f.slice(0, -4), num = base.replace(/^ac /i, "").toUpperCase(), titulo = T[num];
    // (solo los que salieron de un .rm; el ac 12_P03.mp4 ya estaba)
    if (!hay.some((n) => n.toLowerCase() === base.toLowerCase() + ".rm") || num === "12_P03") continue;
    if (!titulo) { sin.push(base); continue; }
    const a = `${base} · ${titulo}`;
    if (existsSync(join(dir, a + ".mp4"))) { console.log(`YA HAY ${a}`); continue; }
    if (MODO !== "ver") renameSync(join(dir, f), join(dir, a + ".mp4"));
    // los subtítulos, con el mismo nombre que su vídeo para que la app los encuentre (el original se queda)
    const srt = hay.find((n) => n.toLowerCase().startsWith(base.toLowerCase()) && /\.srt$/i.test(n));
    if (srt && MODO !== "ver" && !existsSync(join(dir, a + ".srt"))) copyFileSync(join(dir, srt), join(dir, a + ".srt"));
    hechos++;
    console.log(`${a}${srt ? "  (+ subtítulos)" : ""}`);
  }
  if (sin.length) console.log(`   sin título: ${sin.join(", ")}`);
}
console.log(`${hechos} con título${MODO === "ver" ? " (solo ver)" : ""}`);
