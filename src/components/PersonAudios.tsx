// «Audios» in a record (Whisper, 18-11-2026): Śrīla Gurudeva's recordings that name this person — in their title, or
// in the written lecture of their day («Lectures Gurudeva», the Anthology, or one linked by hand), the lectures that
// name it most first (Talks.tsx). Looked for only when the section is opened (the folder and the search take a moment).
import { useEffect, useMemo, useState } from "react";
import { Headphones } from "lucide-react";
import { DocListItem } from "../api";
import { Lang, T } from "../i18n";
import { useAudioData } from "../audioData";
import { namesOf, NO_TALKS, TalkRows, Talks, talksAbout } from "./Talks";

/** how many of the lectures that name it are shown at first */
const FIRST = 25;

interface Props {
  t: T;
  lang: Lang;
  name: string;
  aka: string;
  docs: DocListItem[];
  onAudio: (rel: string) => void;
  onOpenDoc: (docId: number, ordinal?: number) => void;
}

export function PersonAudios({ t, lang, name, aka, docs, onAudio, onOpenDoc }: Props) {
  const P = t.personAudios;
  const [open, setOpen] = useState(false);
  const [res, setRes] = useState<Talks | null>(null);
  const [more, setMore] = useState(false);
  const links = useAudioData();
  const names = useMemo(() => namesOf(name, aka), [name, aka]);

  useEffect(() => {
    setRes(null);
    setMore(false);
  }, [name, aka]);

  useEffect(() => {
    if (!open || res) return;
    let alive = true;
    talksAbout(names, docs, links).then((r) => alive && setRes(r), () => alive && setRes(NO_TALKS));
    return () => {
      alive = false;
    };
  }, [open, res, names, docs, links]);

  const total = res ? res.title.length + res.speech.length : null;
  const rows = { t, lang, onAudio, onOpenDoc };

  return (
    <details className="ency-sec contemporaries person-audios" open={open} onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary>
        <dt>
          <Headphones size={14} /> {P.title} {total !== null && <span className="count">{total}</span>}
        </dt>
      </summary>
      {!res ? (
        <p className="muted small">{P.looking}</p>
      ) : total === 0 ? (
        <p className="muted small">{P.none(names.join(" · "))}</p>
      ) : (
        <>
          <p className="muted small">{P.hint(names.join(" · "))}</p>
          {res.title.length > 0 && (
            <div className="pa-group">
              <h4>{P.inTitle(res.title.length)}</h4>
              <TalkRows {...rows} list={res.title} />
            </div>
          )}
          {res.speech.length > 0 && (
            <div className="pa-group">
              <h4>{P.inSpeech(res.speech.length)}</h4>
              {/* (all of them go on playing one after another, also those not in sight) */}
              <TalkRows {...rows} list={res.speech} shown={more ? undefined : FIRST} />
              {res.speech.length > FIRST && (
                <button className="link-btn small" onClick={() => setMore(!more)}>
                  {more ? P.fewer : P.more(res.speech.length - FIRST)}
                </button>
              )}
            </div>
          )}
        </>
      )}
    </details>
  );
}
