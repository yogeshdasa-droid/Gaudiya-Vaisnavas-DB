// A file of the library of a record, as it is seen inside the window: a book, a written lecture, a video or a picture. It is the
// viewer of that library (PersonLibrary.tsx), and what «Temas» shows beside its lists (ItemPane.tsx).
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { api, LibEntry, libUrl } from "../api";
import { player } from "../audioPlayer";
import type { Term } from "../fold";
import type { T } from "../i18n";
import { letterSize } from "../reading";
import type { ReaderStyle } from "./Reader";
import { SectionView } from "./reader/SectionView";

const PdfView = lazy(() => import("./reader/PdfView").then((m) => ({ default: m.PdfView })));

/** what the window can show of a library (an EPUB, a Word: with its program) */
export const isShown = (e: LibEntry) => e.kind !== "audio" && e.kind !== "other" && (e.kind !== "book" || /\.(pdf|txt|md)$/i.test(e.name));

/** `at`: the page, or the second of the video; `play`: a video begins by itself */
export function LibViewer({ t, id, e, title, at, terms, readerStyle, fontSize, play, onToast }: { t: T; id: number; e: LibEntry; title: string; at?: number; terms?: Term[]; readerStyle: ReaderStyle; fontSize: number; play?: boolean; onToast: (m: string) => void }) {
  const url = libUrl(id, e.rel);
  if (e.kind === "video")
    return (
      <div className="lib-video">
        <video key={e.rel} src={url + (at ? `#t=${at}` : "")} controls autoPlay={play} onPlay={() => player.pause()} preload="metadata" crossOrigin="anonymous">
          {e.subs && <track kind="subtitles" src={libUrl(id, e.subs)} srcLang="en" label="English" default />}
        </video>
      </div>
    );
  if (e.kind === "image")
    return (
      <div className="lib-image">
        <img src={url} alt={title} />
      </div>
    );
  // a written lecture in Markdown (Obsidian): read like the app's texts, in the reading style chosen
  if (/\.(md|txt)$/i.test(e.name)) return <TextFile key={e.rel} id={id} rel={e.rel} url={url} readerStyle={readerStyle} fontSize={fontSize} terms={terms} />;
  if (/\.pdf$/i.test(e.name))
    return (
      <div className="lib-frame">
        <Suspense fallback={null}>
          <PdfView key={e.rel} t={t} url={url} page={at || 1} onError={(x) => onToast(String(x))} />
        </Suspense>
      </div>
    );
  // (a page saved from the internet: only read, its programs do not run)
  return <iframe key={e.rel + (at ?? "")} className="lib-frame" src={e.kind === "book" && at ? `${url}#page=${at}` : url} title={title} {...(e.kind === "page" ? { sandbox: "allow-popups" } : {})} />;
}

const NO_TERMS: never[] = [];

/** A Markdown or text file of the library (written lectures, 13-11-2026: «los .md salen en blanco» in a frame), read
 *  in the app's own reader look. */
function TextFile({ id, rel, url, readerStyle, fontSize, terms = NO_TERMS }: { id: number; rel: string; url: string; readerStyle: ReaderStyle; fontSize: number; /** the words it was found by: marked, and the first of them in sight */ terms?: Term[] }) {
  const [text, setText] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const box = useRef<HTMLDivElement>(null);
  // (the same objects on every render: SectionView writes its text again when they change, and the pictures with it)
  const section = useMemo(() => (text === null ? null : { id: 0, ordinal: 0, heading: null, text }), [text]);
  // its pictures («![[photo.jpg]]», Obsidian) and its recordings («![[talk.mp3]]»: a player), found in the library
  // (next to it, in «_resources»…: library.rs). The text may be written again by SectionView after this: an observer
  // puts them back.
  useEffect(() => {
    const root = box.current;
    if (!root || text === null) return;
    let live = true;
    const IMG = /\.(?:png|jpe?g|gif|bmp|webp|avif)$/i;
    const AUDIO = /\.(?:mp3|m4a|ogg|opus|wav|flac|aac)$/i;
    const found = new Map<string, string | null>(); // name → path in the library (null: not there)
    const asking = new Set<string>();
    const show = (el: HTMLImageElement | HTMLAudioElement) => {
      const p = found.get(el.dataset.attach!);
      if (p === undefined) return;
      if (p) {
        if (el.getAttribute("src") !== libUrl(id, p)) el.src = libUrl(id, p);
        el.classList.remove("missing");
      } else el.classList.add("missing");
    };
    const make = (name: string, width?: string) => {
      if (AUDIO.test(name)) {
        const au = document.createElement("audio");
        au.controls = true;
        au.preload = "none";
        au.dataset.attach = name;
        au.className = "ln-audio";
        return au;
      }
      const img = document.createElement("img");
      img.dataset.attach = name;
      if (width) img.width = parseInt(width, 10);
      img.className = "ln-img";
      img.loading = "lazy";
      return img;
    };
    const apply = () => {
      // the editor look shows the line as written: the picture or the player goes under it
      root.querySelectorAll<HTMLElement>(".ln").forEach((ln) => {
        if (ln.querySelector("[data-attach]")) return;
        // («Audio Link: ![[talk.mp3]]»: also in the middle of a line)
        for (const m of (ln.textContent ?? "").matchAll(/!\[\[([^\]|#]+)(?:\|\s*(\d+))?[^\]]*\]\]/g)) {
          const n = m[1].trim();
          if (IMG.test(n) || AUDIO.test(n)) ln.appendChild(make(n, m[2]));
        }
      });
      // the book look: an embedded recording is a link «📎 talk.mp3» — the player after it
      root.querySelectorAll<HTMLElement>("a.embed[data-wikilink]").forEach((a) => {
        const n = a.dataset.wikilink!.trim();
        if (!AUDIO.test(n) || (a.nextElementSibling as HTMLElement | null)?.dataset?.attach) return;
        a.after(make(n));
      });
      const media = Array.from(root.querySelectorAll<HTMLImageElement | HTMLAudioElement>("img[data-attach], audio[data-attach]"));
      media.forEach(show);
      const want = [...new Set(media.map((i) => i.dataset.attach!))].filter((n) => !found.has(n) && !asking.has(n));
      if (!want.length) return;
      want.forEach((n) => asking.add(n));
      api.libraryAttachments(id, rel, want).then((paths) => {
        if (!live) return;
        want.forEach((n, i) => found.set(n, paths[i]));
        root.querySelectorAll<HTMLImageElement | HTMLAudioElement>("img[data-attach], audio[data-attach]").forEach(show);
      }, () => {});
    };
    apply();
    const watch = new MutationObserver(() => apply());
    watch.observe(root, { childList: true, subtree: true });
    return () => {
      live = false;
      watch.disconnect();
    };
  }, [text, readerStyle, id, rel]);
  useEffect(() => {
    let live = true;
    fetch(url)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`${r.status}`))))
      .then((x) => live && setText(x), (e) => live && setErr(String(e)));
    return () => {
      live = false;
    };
  }, [url]);
  useEffect(() => {
    if (text !== null && terms.length) box.current?.querySelector("mark.hl.start")?.scrollIntoView({ block: "center" });
  }, [text, terms]);
  if (err) return <p className="muted web-note">{err}</p>;
  if (text === null) return <p className="muted web-note">…</p>;
  return (
    <div className="reader-scroll lib-text">
      <div ref={box} className={`reader-body ${readerStyle === "editor" ? "src-view" : readerStyle}`} style={{ fontSize: letterSize(fontSize) }}>
        <SectionView s={section!} terms={terms} multi={false} source={readerStyle === "editor"} names={null} self={null} />
      </div>
    </div>
  );
}
