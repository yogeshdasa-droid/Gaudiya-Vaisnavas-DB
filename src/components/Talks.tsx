// Śrīla Gurudeva's talks that name a person: for the section «Audios» of a record (PersonAudios.tsx) and for «Hoy» on Home.
import { BookOpen, Headphones, Pause, Play } from "lucide-react";
import { api, AUDIOS_LIB, DocListItem, libUrl } from "../api";
import { Lang, T } from "../i18n";
import { LECTURES } from "../lectures";
import { foldName } from "../fold";
import { ANTHOLOGY, formatLecDate } from "./Anthology";
import { langShown, Rec, scanAudios, Written, writtenByDate } from "./Audios";
import { titleOfRec } from "./recordings";
import { player, Track, usePlayer } from "../audioPlayer";
import { audioKey, useAudioData } from "../audioData";

/** the words in front of a name that the lectures and titles often leave out */
const HONOURS = new Set(["sri", "srila", "srimati", "sriman", "lord", "bhakta", "om", "visnupada", "paramahamsa", "jagad-guru", "jagadguru"].map(foldName));

/** the ways a record is named: its name and other names, without «Śrīla…» in front nor «(…)» after */
export function namesOf(name: string, aka: string): string[] {
  const out: string[] = [];
  for (const n of [name, ...aka.split(/[,;\n]/)]) {
    const words = n.replace(/\(.*?\)/g, " ").replace(/["«»]/g, " ").trim().split(/\s+/).filter(Boolean);
    while (words.length > 1 && HONOURS.has(foldName(words[0]))) words.shift();
    const v = words.join(" ");
    if (foldName(v).replace(/\s/g, "").length >= 4 && !out.some((x) => foldName(x) === foldName(v))) out.push(v);
  }
  return out.slice(0, 5);
}
/** loose spelling for titles: «Rupa Goswami» = «Rūpa Gosvāmī», «Thakur» = «Ṭhākura» */
const loose = (s: string) => ` ${foldName(s).replace(/w/g, "v").replace(/([a-z]{3,})a\b/g, "$1")} `;

/** before a name, they make it another one's: «Gaur Govinda Maharaja» is not Govinda Mahārāja, nor «Pramoda Puri» a Purī (looked
 *  for in all the titles, 25-12-2026: there are no more) */
const ANOTHER = ["Gaur", "Gour", "Gaura", "Pramod", "Pramoda", "Satsvarupa"].map((w) => loose(w).trimEnd());
const names = (title: string, needle: string) => {
  const i = title.indexOf(needle);
  return i >= 0 && !ANOTHER.some((w) => title.slice(0, i).endsWith(w));
};

export interface Talk {
  r: Rec;
  /** named in the written lecture of its day: how many times, and which lecture */
  times?: number;
  lec?: Written;
}
export interface Talks {
  /** the recordings whose title names it, by their date */
  title: Talk[];
  /** those whose written lecture names it, where it is named most first */
  speech: Talk[];
  /** the written lectures themselves, with or without a recording */
  written: { lec: Written; times: number }[];
}
export const NO_TALKS: Talks = { title: [], speech: [], written: [] };

/** `limit`: how many written lectures are looked at for each name */
export async function talksAbout(called: string[], docs: DocListItem[], links: ReturnType<typeof useAudioData>, limit = 500): Promise<Talks> {
  const [{ recs }, w] = await Promise.all([scanAudios(), writtenByDate(docs)]);
  const shown = recs.filter((r) => langShown(r.lang));
  // 1. the title names it
  const needles = called.map(loose).filter((n) => n.trim().length >= 4);
  const title = shown.filter((r) => needles.some((n) => names(loose(`${r.title} ${r.name.replace(/[_.]/g, " ")}`), n)));
  const inTitle = new Set(title.map((r) => r.rel));
  // 2. the written lectures that name it, and how many times
  const times = new Map<string, number>();
  // (a name of one word — «Rūpa», «Gadādhara» — only if there is no longer one: «rūpa» is also «form»)
  const long = called.filter((n) => n.trim().split(/\s+/).length > 1);
  for (const n of long.length ? long : called) {
    const r = await api.search({ query: `"${n.replace(/"/g, "")}"`, titlesOnly: false, prefix: false, sort: "relevance", collections: [LECTURES, ANTHOLOGY], dir: null, docId: null, personId: null, offset: 0, limit });
    for (const h of r.hits) {
      const k = h.collection === ANTHOLOGY ? `${h.docId}:${h.ordinal}` : `${h.docId}`;
      times.set(k, Math.max(times.get(k) ?? 0, h.hits || 1));
    }
  }
  const lecOf = new Map(w.all.map((x) => [x.ord === undefined ? `${x.doc}` : `${x.doc}:${x.ord}`, x]));
  const byDate = new Map<string, Rec[]>();
  for (const r of shown) if (r.date.length === 10) byDate.set(r.date, [...(byDate.get(r.date) ?? []), r]);
  const speech: Talk[] = [];
  const written: Talks["written"] = [];
  const seen = new Set<string>();
  const add = (r: Rec, n: number, lec: Written) => {
    if (inTitle.has(r.rel) || seen.has(r.rel)) return;
    // a lecture taken out of this recording by hand does not count
    const hide = links[audioKey(r.name)]?.hide ?? [];
    if (hide.includes(`${lec.doc}`) || hide.includes(`${lec.doc}:${lec.ord}`)) return;
    seen.add(r.rel);
    speech.push({ r, times: n, lec });
  };
  for (const [k, n] of [...times].sort((a, b) => b[1] - a[1])) {
    const lec = lecOf.get(k);
    if (!lec) continue;
    written.push({ lec, times: n });
    for (const r of byDate.get(lec.date) ?? []) add(r, n, lec);
    // and the recordings this lecture was linked to by hand
    for (const r of shown) {
      const l = links[audioKey(r.name)];
      if (l?.doc === lec.doc && (lec.ord === undefined || l.ord === lec.ord)) add(r, n, lec);
    }
  }
  title.sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999") || a.name.localeCompare(b.name));
  return { title: title.map((r) => ({ r })), speech, written };
}

const dayOf = (r: Rec, lang: Lang) => (r.date ? formatLecDate(r.date.length === 7 ? r.date.slice(0, 4) : r.date, lang) : "");

/** the talks one under the other: to hear them (one after another), to open their page or their written lecture */
export function TalkRows({ t, lang, list, shown, onAudio, onOpenDoc }: { t: T; lang: Lang; list: Talk[]; /** only the first ones */ shown?: number; onAudio: (rel: string) => void; onOpenDoc: (docId: number, ordinal?: number) => void }) {
  const P = t.personAudios;
  const links = useAudioData();
  const ps = usePlayer();
  const titleOf = (r: Rec) => titleOfRec(r, links, t, lang);
  const tracks = (): Track[] =>
    list.filter((f) => f.r.playable).map(({ r }) => ({ rel: r.rel, url: libUrl(AUDIOS_LIB, r.rel), title: titleOf(r), sub: [dayOf(r, lang), r.place].filter(Boolean).join(" · ") }));
  const cur = ps.list[ps.index]?.rel;
  return (
    <>
      {list.slice(0, shown).map(({ r, lec, times }) => {
        const on = cur === r.rel;
        const title = titleOf(r);
        return (
          <div key={r.rel} className={`pa-row${on ? " on" : ""}`}>
            {r.playable ? (
              <button
                className="ty-play"
                title={P.play}
                onClick={() => {
                  const ts = tracks();
                  player.play(ts, Math.max(0, ts.findIndex((x) => x.rel === r.rel)));
                }}
              >
                {on && ps.playing ? <Pause size={13} /> : <Play size={13} />}
              </button>
            ) : (
              <span className="ty-play off">
                <Headphones size={13} />
              </span>
            )}
            <button className="pa-main" onClick={() => onAudio(r.rel)} title={P.openAudio + "\n" + r.name}>
              <span className="pa-title">{title}</span>
              {/* (without what the title already says: «Leicester, 28 de mayo de 1996») */}
              <span className="muted small">{[dayOf(r, lang), r.part, r.place].filter((x) => x && !title.includes(x)).join(" · ")}</span>
            </button>
            {lec && (
              <button className="pa-lec" onClick={() => onOpenDoc(lec.doc, lec.ord)} title={`${P.openText}\n${lec.title}`}>
                <BookOpen size={12} /> {P.times(times ?? 1)}
              </button>
            )}
          </div>
        );
      })}
    </>
  );
}
