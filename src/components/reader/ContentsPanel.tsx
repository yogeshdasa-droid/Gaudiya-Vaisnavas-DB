// The column beside a book (30-12-2026, Whisper: «can we make it look as when I open them with the epub reader?»): its
// cover, its chapters with their pages, and what was marked in it. A click goes there.
import { memo, useEffect, useRef, useState } from "react";
import { Bookmark as BookmarkIcon, BookOpen, List, PanelLeftClose, Star } from "lucide-react";
import { type Bookmark, fileUrl } from "../../api";
import type { Chapter } from "../../chapters";
import type { T } from "../../i18n";

interface Props {
  t: T;
  doc: { id: number; title: string };
  author: string;
  chapters: Chapter[];
  /** the page of each one, as it is said at its side */
  pages: string[];
  /** they are being looked for */
  looking: boolean;
  /** the one being read */
  now: number;
  onGo: (i: number) => void;
  /** what was marked in this book */
  marks: Bookmark[];
  onMark: (b: Bookmark) => void;
  onClose: () => void;
}

/** (memo: there may be hundreds, and the page is turned often) */
const Rows = memo(function Rows({ chapters, pages, now, onGo }: Pick<Props, "chapters" | "pages" | "now" | "onGo">) {
  const list = useRef<HTMLUListElement>(null);
  // the chapter being read stays in sight, without moving anything else
  useEffect(() => {
    const el = list.current?.children[now] as HTMLElement | undefined;
    const box = list.current?.parentElement;
    if (!el || !box) return;
    const top = el.offsetTop - box.offsetTop;
    if (top < box.scrollTop + 40 || top + el.offsetHeight > box.scrollTop + box.clientHeight - 40) box.scrollTop = Math.max(0, top - box.clientHeight / 3);
  }, [now, chapters]);
  return (
    <ul className="bp-rows" ref={list}>
      {chapters.map((c, i) => (
        <li key={i}>
          <button className={`bp-row${i === now ? " on" : ""}`} aria-current={i === now || undefined} style={{ paddingLeft: 12 + c.level * 16 }} onClick={() => onGo(i)}>
            <span>{c.title}</span>
            {pages[i] && <small>{pages[i]}</small>}
          </button>
        </li>
      ))}
    </ul>
  );
});

export function ContentsPanel({ t, doc, author, chapters, pages, looking, now, onGo, marks, onMark, onClose }: Props) {
  const [tab, setTab] = useState<"chapters" | "marks">("chapters");
  const [plain, setPlain] = useState(false);
  const R = t.rd;
  // (a chapter that has been clicked does not keep the keys: they turn the page)
  return (
    <aside className="book-panel" aria-label={t.contents} onClick={(e) => e.detail > 0 && (document.activeElement as HTMLElement | null)?.blur()}>
      <header className="bp-head">
        {plain ? (
          <span className="bp-cover none" aria-hidden>
            <BookOpen size={20} strokeWidth={1.5} />
          </span>
        ) : (
          <img className="bp-cover" src={fileUrl("cover", doc.id)} alt="" onError={() => setPlain(true)} />
        )}
        <div className="bp-names">
          <b title={doc.title}>{doc.title}</b>
          {author && <span title={author}>{author}</span>}
        </div>
        <button className="icon-btn" title={R.panelHide} onClick={onClose}>
          <PanelLeftClose size={17} />
        </button>
      </header>
      <div className="bp-list">
        {tab === "marks" ? (
          marks.length ? (
            <ul className="bp-rows">
              {marks.map((b) => (
                <li key={b.id}>
                  <button className="bp-row mark" onClick={() => onMark(b)}>
                    {b.colour ? <i className={`bp-dot ${b.colour}`} /> : <Star size={13} />}
                    <span>
                      {b.quote || b.heading || doc.title}
                      {b.note && <em>{b.note}</em>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="bp-none">{R.noMarks}</p>
          )
        ) : looking ? (
          <p className="bp-none">{R.panelLooking}</p>
        ) : (
          <Rows chapters={chapters} pages={pages} now={now} onGo={onGo} />
        )}
      </div>
      <footer className="bp-tabs">
        <button className={tab === "chapters" ? "on" : ""} aria-pressed={tab === "chapters"} title={t.contents} onClick={() => setTab("chapters")}>
          <List size={17} />
        </button>
        <button className={tab === "marks" ? "on" : ""} aria-pressed={tab === "marks"} title={R.panelMarks} onClick={() => setTab("marks")}>
          <BookmarkIcon size={16} /> {marks.length > 0 && <small>{marks.length}</small>}
        </button>
      </footer>
    </aside>
  );
}
