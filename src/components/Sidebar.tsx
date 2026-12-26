import { memo, useEffect, useMemo, useRef, useState } from "react";
import { usePref } from "../prefs";
import { usePersisted } from "../persisted";
import { BookMarked, ChevronRight, ChevronsDownUp, ChevronsUpDown, Flower2, MapPin, Mic, Pin, PinOff, Plus, FileText, Folder, FolderOpen, History, Library as LibIcon, Search, Star, Trash2, Upload, UserPlus, Users, X } from "lucide-react";
import { GAUDA_AREAS, placeZone, VRAJA_AREAS, ZONES } from "../places";
import { api, Bookmark, DocListItem, fileUrl, hueOf, isBhagavatam, isDeity, isPoet, Marks, OverviewPerson, Person, PersonListItem, Place, sortDisciples, TreeKind, TreePlace } from "../api";
import { NoPhoto } from "./Logo";
import { splitNotes } from "../notesLinks";
import { foldName, foldWord } from "../fold";

export { foldName };
import { arrange, TreeLine } from "./treeBranches";
import { byLetter, centuriesOf, fewBeside, fewDetails, FolderKind, folderKey, folderOf, letterOf, namesakeKey, namesakeLabel, TreeRow, treeRows, wayDown, Years } from "./recordRows";
import { possibleRepeats } from "./Review";
import { Lang, T } from "../i18n";

export type SideTab = "persons" | "places" | "deities" | "library" | "bookmarks" | "history" | "books" | "lectures";

/** The two collections with a panel of their own, at the foot of the left bar (Whisper, 17-11-2026). */
// (the «Books» button went away on 17-11-2026: the books are shown in the Library)
const COLLECTION_OF: Partial<Record<SideTab, string>> = { lectures: "Lectures Gurudeva" };

/** A text or record to show in its tree (`n` tells two requests apart). */
export type Reveal = { kind: "doc" | "person"; id: number; n: number };
// the last request handled: the lists are mounted again on each tab change
let revealed = 0;
// "Other Vaiṣṇavas" starts folded each time the app opens: the Guru Paramparā is the focus
let otherFolded = false;
/** The filters of one click over the records. They stay when the list closes itself on opening a record (to go through
 *  those with no photo, one by one), and are gone when the app closes. */
interface Quick {
  noPhoto: boolean;
  few: boolean;
  /** the century; -1: those with no dates */
  century: number | null;
}
const NO_QUICK: Quick = { noPhoto: false, few: false, century: null };
let quickKept = NO_QUICK;

/** Scrolls the sidebar to a row and makes it blink, once it is drawn. */
function scrollToRow(selector: string) {
  window.setTimeout(() => {
    const row = document.querySelector<HTMLElement>(`.sidebar ${selector}`);
    if (!row) return;
    row.scrollIntoView({ block: "center" });
    row.classList.remove("flash");
    void row.offsetWidth;
    row.classList.add("flash");
  }, 60);
}

// ---------------------------------------------------------------- library tree

interface Node {
  key: string;
  name: string;
  dir: string;
  folders: Node[];
  docs: DocListItem[];
  count: number;
}

function buildTree(docs: DocListItem[]): Node[] {
  const root: Node = { key: "", name: "", dir: "", folders: [], docs: [], count: 0 };
  const index = new Map<string, Node>([["", root]]);
  const get = (dir: string): Node => {
    let n = index.get(dir);
    if (n) return n;
    const cut = dir.lastIndexOf("/");
    const parent = get(cut < 0 ? "" : dir.slice(0, cut));
    n = { key: dir, name: dir.slice(cut + 1), dir, folders: [], docs: [], count: 0 };
    parent.folders.push(n);
    index.set(dir, n);
    return n;
  };
  for (const d of docs) get(d.dir).docs.push(d);
  const finish = (n: Node): number => {
    n.folders.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" }));
    n.count = n.docs.length + n.folders.reduce((s, c) => s + finish(c), 0);
    return n.count;
  };
  finish(root);
  return root.folders;
}

interface TreeProps {
  nodes: Node[];
  docs?: DocListItem[];
  depth: number;
  open: Set<string>;
  toggle: (k: string) => void;
  activeDir: string | null;
  activeDocId: number | null;
  onFolder: (dir: string) => void;
  onDoc: (id: number) => void;
  lang: Lang;
}

const Tree = memo(function Tree(p: TreeProps) {
  const { nodes, docs, depth, open, toggle, activeDir, activeDocId, onFolder, onDoc, lang } = p;
  return (
    <>
      {nodes.map((n) => {
        const isOpen = open.has(n.key);
        const hue = depth === 0 ? hueOf(n.name) : null;
        return (
          <div key={n.key}>
            <div
              data-ctx="folder"
              data-dir={n.dir}
              className={`tree-row ${depth === 0 ? "lib" : "folder"} ${activeDir === n.dir ? "active" : ""}`}
              style={{ paddingLeft: 6 + depth * 14, ...(hue !== null ? ({ "--h": hue } as React.CSSProperties) : {}) }}
              onClick={() => {
                toggle(n.key);
                onFolder(n.dir);
              }}
            >
              <ChevronRight size={14} className={`caret ${isOpen ? "open" : ""}`} />
              {depth === 0 ? <LibIcon size={16} /> : isOpen ? <FolderOpen size={16} /> : <Folder size={16} />}
              <span className="name">{n.name}</span>
              <span className="count">{n.count.toLocaleString(lang)}</span>
            </div>
            <div className={`tree-children ${isOpen ? "open" : ""}`}>
              {isOpen && <Tree {...p} nodes={n.folders} docs={n.docs} depth={depth + 1} />}
            </div>
          </div>
        );
      })}
      {docs?.map((d) => (
        <div
          key={d.id}
          data-ctx="doc"
          data-id={d.id}
          className={`tree-row doc ${activeDocId === d.id ? "active" : ""}`}
          style={{ paddingLeft: 6 + depth * 14 + 14 }}
          onClick={() => onDoc(d.id)}
          title={d.title}
        >
          <FileText size={14} />
          <span className="name">{d.title}</span>
        </div>
      ))}
    </>
  );
});

// ---------------------------------------------------------------- persons

type Drop = { kind: "inside" | "before" | "after"; target: number } | { kind: "folder"; target: number; fk: FolderKind } | { kind: "root" } | { kind: "out" };

const LINES: TreeLine[] = ["all", "diksa", "siksa"];

interface Drag {
  id: number;
  name: string;
  x: number;
  y: number;
  drop: Drop | null;
}

function useStoredSet<K>(key: string) {
  const [s, setS] = useState<Set<K>>(() => {
    try {
      return new Set<K>(JSON.parse(localStorage.getItem("bio." + key) ?? "[]"));
    } catch {
      return new Set<K>();
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem("bio." + key, JSON.stringify([...s]));
    } catch {
      /* storage unavailable */
    }
  }, [key, s]);
  const toggle = (k: K, on?: boolean) =>
    setS((old) => {
      const n = new Set(old);
      if (on ?? !n.has(k)) n.add(k);
      else n.delete(k);
      return n;
    });
  return [s, toggle, setS] as const;
}

function PersonList({
  t,
  lang,
  persons,
  activeId,
  onPerson,
  onMove,
  tag,
  onTag,
  reveal,
  marks,
  onMark,
  pinned,
  onPin,
}: {
  t: T;
  lang: Lang;
  persons: PersonListItem[];
  pinned: boolean;
  onPin: () => void;
  marks: Marks;
  onMark: (id: number) => void;
  activeId: number | null;
  onPerson: (id: number) => void;
  onMove: (id: number, place: TreePlace, kind?: TreeKind) => void;
  tag: string | null;
  onTag: (tag: string | null) => void;
  reveal: Reveal | null;
}) {
  const [filter, setFilter] = useState("");
  const [quick, setQuickState] = useState(quickKept);
  const setQuick = (q: Quick) => setQuickState((quickKept = q));
  const [az, setAz] = usePersisted("sideAZ", false);
  const quickOn = quick.noPhoto || quick.few || quick.century !== null;
  // one list, without the tree: what a filter leaves
  const flat = !!filter || !!tag || quickOn;
  const [fieldHits, setFieldHits] = useState<number[]>([]);
  const [closedGroups, toggleGroup] = useStoredSet<string>("personGroups");
  const [closed, toggleNode, setClosed] = useStoredSet<number>("treeClosed");
  // the folders of pārṣadas / śikṣā that are open (they start closed)
  const [openFolders, toggleFolder, setOpenFolders] = useStoredSet<string>("treeFoldersOpen");
  // the whole tree, or only the dīkṣā or the śikṣā line (as in the drawn tree)
  const [line, setLineState] = useState<TreeLine>(() => {
    try {
      const v = localStorage.getItem("bio.sideTreeLine") as TreeLine | null;
      return v && LINES.includes(v) ? v : "all";
    } catch {
      return "all";
    }
  });
  const setLine = (l: TreeLine) => {
    setLineState(l);
    try {
      localStorage.setItem("bio.sideTreeLine", l);
    } catch {
      /* storage unavailable */
    }
  };
  // «collapse back» (Whisper, 06-11-2026): the gurus between the first of the
  // line and this one in one row, so that he and his disciples are seen at once
  const [back, setBackState] = useState<number | null>(() => {
    try {
      return Number(localStorage.getItem("bio.sideTreeBack")) || null;
    } catch {
      return null;
    }
  });
  const setBack = (id: number | null) => {
    setBackState(id);
    try {
      if (id) localStorage.setItem("bio.sideTreeBack", String(id));
      else localStorage.removeItem("bio.sideTreeBack");
    } catch {
      /* storage unavailable */
    }
  };
  useEffect(() => {
    if (otherFolded) return;
    otherFolded = true;
    toggleGroup("other", true);
    toggleGroup("poets", true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragged = useRef(false);
  // records that may be repeated: their names in red, to merge them
  const [distinct, setDistinct] = useState<[number, number][]>([]);
  useEffect(() => void api.listDistinct().then(setDistinct, () => {}), [persons]);
  const repeats = useMemo(() => possibleRepeats(persons, distinct), [persons, distinct]);

  // Names are filtered here; the records' other fields by the database.
  useEffect(() => {
    if (filter.trim().length < 3) return setFieldHits([]);
    const h = window.setTimeout(() => api.searchPersons(filter).then(setFieldHits).catch(() => setFieldHits([])), 200);
    return () => window.clearTimeout(h);
  }, [filter]);

  const tagsOf = (p: PersonListItem) => p.tags.split(",").map((x) => x.trim()).filter(Boolean);
  const allTags = useMemo(() => {
    const count = new Map<string, number>();
    for (const p of persons) for (const tg of tagsOf(p)) count.set(tg, (count.get(tg) ?? 0) + 1);
    return [...count].sort((a, b) => a[0].localeCompare(b[0], undefined, { sensitivity: "base" }));
  }, [persons]);

  // typing in the filter: the list from its top, where the names found are
  const listRoot = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let el = listRoot.current?.parentElement ?? null;
    while (el && !/(auto|scroll)/.test(getComputedStyle(el).overflowY)) el = el.parentElement;
    el?.scrollTo({ top: 0 });
  }, [filter, tag, quick]);

  // ---- 2: the years of each one (from the same reading as the timeline), and what each record has, only if it is asked for
  const [lifeOf, setLifeOf] = useState<Map<number, Years> | null>(null);
  useEffect(() => {
    let off = false;
    api.timeline().then((l) => !off && setLifeOf(new Map(l.map((s) => [s.id, s]))), () => {});
    return () => {
      off = true;
    };
  }, [persons]);
  const yearsOf = (id: number) => {
    const y = lifeOf?.get(id);
    return y && (y.born !== null || y.died !== null) ? `${y.born ?? "?"}–${y.died ?? "?"}` : "";
  };
  const [details, setDetails] = useState<Map<number, OverviewPerson> | null>(null);
  useEffect(() => {
    if (!quick.few) return;
    let off = false;
    api.overview().then((l) => !off && setDetails(new Map(l.map((o) => [o.id, o]))), () => {});
    return () => {
      off = true;
    };
  }, [quick.few, persons]);
  const centuries = useMemo(() => {
    const n = new Map<number, number>();
    for (const p of lifeOf ? persons : []) {
      const cs = centuriesOf(lifeOf!.get(p.id));
      for (const c of cs.length ? cs : [-1]) n.set(c, (n.get(c) ?? 0) + 1);
    }
    return [...n].sort((a, b) => (a[0] < 0 ? 1 : b[0] < 0 ? -1 : a[0] - b[0]));
  }, [persons, lifeOf]);
  // (what a filter needs has not been read yet)
  const waiting = (quick.few && !details) || (quick.century !== null && !lifeOf);

  // the records with that name first; below, those that only name it in their
  // fields or notes (else the one looked for is lost among them)
  const { shown, mentions } = useMemo(() => {
    // a record's number («1139» or «#1139»): that record, whatever its tags
    const num = /^\s*#?\s*(\d+)\s*$/.exec(filter);
    if (num) return { shown: persons.filter((p) => p.id === Number(num[1])), mentions: [] };
    const words = foldName(filter).split(" ").filter(Boolean);
    const inCentury = (id: number) => {
      const cs = centuriesOf(lifeOf?.get(id));
      return quick.century === -1 ? !cs.length : cs.includes(quick.century!);
    };
    const tagged = persons.filter(
      (p) =>
        (!tag || tagsOf(p).includes(tag)) &&
        (!quick.noPhoto || !p.hasPhoto) &&
        (!quick.few || (details?.has(p.id) && fewDetails(details.get(p.id)!, p))) &&
        (quick.century === null || inCentury(p.id)),
    );
    if (!words.length) return { shown: tag || quickOn ? byLetter(tagged) : tagged, mentions: [] };
    // and in each, those of the Guru Paramparā first
    const treeFirst = (ps: PersonListItem[]) => [...ps].sort((a, b) => Number(!a.tree) - Number(!b.tree));
    const named = tagged.filter((p) => words.every((w) => ` ${foldName(`${p.name} ${p.aka}`)}`.includes(` ${w}`)));
    const ids = new Set(named.map((p) => p.id));
    const extra = new Set(fieldHits);
    return { shown: treeFirst(named), mentions: treeFirst(tagged.filter((p) => extra.has(p.id) && !ids.has(p.id))) };
  }, [filter, tag, quick, quickOn, persons, fieldHits, lifeOf, details]);

  // the Guru Paramparā: the disciples of each record, in their order
  // (in a line view each one goes under its guru of that line, as in the drawn tree)
  const { kids, parentOf, kindOf, others, poets, sb } = useMemo(() => {
    const ids = new Set(persons.filter((p) => p.tree).map((p) => p.id));
    const kids = new Map<number | null, PersonListItem[]>();
    const parentOf = new Map<number, number | null>();
    const kindOf = new Map<number, TreeKind | null>();
    const under = line === "all" ? null : arrange(persons, line).under;
    for (const p of persons) {
      if (!p.tree) continue;
      let parent: number | null;
      if (under) {
        const u = under.get(p.id);
        if (!u) continue;
        parent = u.parent;
        kindOf.set(p.id, u.kind);
      } else {
        parent = p.tree.parent !== null && ids.has(p.tree.parent) ? p.tree.parent : null;
        kindOf.set(p.id, parent !== null ? p.tree.kind : null);
      }
      parentOf.set(p.id, parent);
      kids.set(parent, [...(kids.get(parent) ?? []), p]);
    }
    sortDisciples(kids);
    // the Deities have a panel of their own (DeityList), not the Vaiṣṇava-maṇḍala
    const out = persons.filter((p) => !p.tree && !isDeity(p));
    // the poets with no clear guru have a group of their own, out of the Vaiṣṇava-maṇḍala
    const poets = out.filter(isPoet).sort((a, b) => foldName(a.name).localeCompare(foldName(b.name)));
    // the people of the Śrīmad-Bhāgavatam, a group of their own too
    const sb = out.filter((p) => isBhagavatam(p) && !isPoet(p)).sort((a, b) => foldName(a.name).localeCompare(foldName(b.name)));
    return { kids, parentOf, kindOf, others: out.filter((p) => !isPoet(p) && !isBhagavatam(p)), poets, sb };
  }, [persons, line]);

  // ---- the card of a record when the mouse rests on its row (15-11-2026, Whisper: to go through many
  // records without opening each one)
  const [card, setCard] = useState<{ id: number; top: number; left: number } | null>(null);
  const [cardPerson, setCardPerson] = useState<Person | null>(null);
  const cardTimer = useRef(0);
  const cardCache = useRef(new Map<number, Person>());
  const hoverIn = (e: React.MouseEvent, p: PersonListItem) => {
    const row = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const side = ((e.currentTarget as HTMLElement).closest(".side-scroll") ?? (e.currentTarget as HTMLElement)).getBoundingClientRect();
    window.clearTimeout(cardTimer.current);
    cardTimer.current = window.setTimeout(async () => {
      if (document.body.classList.contains("dragging-person")) return;
      setCard({ id: p.id, top: row.top, left: side.right + 10 });
      const known = cardCache.current.get(p.id);
      if (known) return setCardPerson(known);
      try {
        const got = await api.getPerson(p.id);
        cardCache.current.set(p.id, got);
        setCardPerson(got);
      } catch {
        /* no card */
      }
    }, 450);
  };
  const hoverOut = () => {
    window.clearTimeout(cardTimer.current);
    setCard(null);
  };
  useEffect(() => () => window.clearTimeout(cardTimer.current), []);
  // ---- 3: how many are under a folded branch
  const under = useMemo(() => {
    const n = new Map<number, number>();
    const count = (id: number): number => {
      const known = n.get(id);
      if (known !== undefined) return known;
      let c = 0;
      for (const k of kids.get(id) ?? []) c += 1 + count(k.id);
      n.set(id, c);
      return c;
    };
    for (const id of parentOf.keys()) count(id);
    return n;
  }, [kids, parentOf]);
  // ---- 5: «my paramparā»: the line from the first guru down to the one chosen (right-click › «Mi paramparā»), always open
  const [myLine] = usePref<number | null>("myLine", null);
  const lineIds = useMemo(() => {
    const s = new Set<number>();
    for (let x: number | null | undefined = myLine; x != null && !s.has(x); x = parentOf.get(x)) s.add(x);
    return s;
  }, [myLine, parentOf]);
  // ---- 6: «where am I»: the way from the first guru down to the open record
  const trail = useMemo(() => {
    const out: PersonListItem[] = [];
    const byId = new Map(persons.map((x) => [x.id, x]));
    for (let x: number | null | undefined = activeId; x != null && out.length < 80; x = parentOf.get(x)) {
      const p = byId.get(x);
      if (!p) break;
      out.unshift(p);
    }
    return activeId != null && parentOf.has(activeId) ? out : [];
  }, [activeId, parentOf, persons]);

  const guruName = (id: number) => {
    const g = parentOf.get(id);
    return g != null ? persons.find((x) => x.id === g)?.name ?? null : null;
  };

  // ---- the arrows (15-11-2026): ↑ ↓ the record above / below (and open it), → unfold, ← fold or go to its guru.
  // Only after a click in the list, and never while typing.
  const keysHere = useRef(false);
  // (the ones with something to unfold: of «my paramparā» in a straight line, those with other disciples than the next one)
  const folds = useRef(new Map<number, boolean>());
  const keyState = useRef({ activeId, parentOf, onPerson, fold: (_id: number, _open: boolean) => {} });
  useEffect(() => {
    const down = (e: MouseEvent) => {
      keysHere.current = !!listRoot.current?.closest(".side-scroll")?.contains(e.target as globalThis.Node | null);
    };
    const key = (e: KeyboardEvent) => {
      if (!keysHere.current || e.altKey || e.ctrlKey || e.metaKey || !e.key.startsWith("Arrow")) return;
      const el = document.activeElement as HTMLElement | null;
      if (el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)) return;
      const s = keyState.current;
      e.preventDefault();
      setCard(null);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        const rows = [...(listRoot.current?.querySelectorAll<HTMLElement>(".tree-row.person") ?? [])];
        const i = rows.findIndex((r) => r.classList.contains("active"));
        const next = rows[i < 0 ? 0 : i + (e.key === "ArrowDown" ? 1 : -1)];
        if (next) {
          next.click();
          next.scrollIntoView({ block: "nearest" });
        }
        return;
      }
      const id = s.activeId;
      if (id == null) return;
      if (e.key === "ArrowRight") {
        if (folds.current.has(id)) s.fold(id, true);
      } else if (e.key === "ArrowLeft") {
        if (folds.current.get(id)) s.fold(id, false);
        else {
          const up = s.parentOf.get(id);
          if (up != null) s.onPerson(up);
        }
      }
    };
    window.addEventListener("mousedown", down, true);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("mousedown", down, true);
      window.removeEventListener("keydown", key);
    };
  }, []);

  // the Vaiṣṇava-maṇḍala (everyone outside the tree) by name: the many
  // Haridāsas, Govindas… together, under the name as written in them
  const mandala = useMemo(() => {
    const by = new Map<string, PersonListItem[]>();
    for (const p of others) {
      const k = namesakeKey(p.name);
      by.set(k, [...(by.get(k) ?? []), p]);
    }
    return [...by.values()]
      .map((g) => {
        const sorted = [...g].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
        return { label: namesakeLabel(sorted[0].name), people: sorted };
      })
      .sort((a, b) => foldName(a.label).localeCompare(foldName(b.label)));
  }, [others]);

  // the letters of the list, to jump in it: of what the filter leaves, or of the Vaiṣṇava-maṇḍala
  const headRef = useRef<HTMLDivElement>(null);
  const letters = useMemo(() => (az && !filter ? [...new Set((flat ? shown : mandala.map((g) => g.people[0])).map((p) => letterOf(p.name)))] : []), [az, filter, flat, shown, mandala]);
  const goLetter = (l: string) => {
    if (!flat) toggleGroup("other", false);
    window.setTimeout(() => {
      const box = listRoot.current?.closest(".side-scroll"), el = listRoot.current?.querySelector(`[data-letter="${CSS.escape(l)}"]`), head = headRef.current;
      if (box && el && head) box.scrollTop += el.getBoundingClientRect().top - head.getBoundingClientRect().bottom;
    }, 40);
  };

  // ---- 5: «my paramparā» as a straight line (26-12-2026): one under another, with their number, and the other disciples
  // under each of them; without it, the line goes inside the tree as any other, its names in gold
  const [straightOn, setStraightOn] = usePersisted("sideStraight", true);
  const straight = useMemo(() => (straightOn ? wayDown(parentOf, myLine) : []), [straightOn, parentOf, myLine]);
  // (whose other disciples are seen beside the line: the few, until one is opened or folded)
  const [besideKept, setBeside] = usePersisted<number[] | null>("sideBeside", null);
  const beside = useMemo(() => (besideKept ? new Set(besideKept) : fewBeside(straight, under)), [besideKept, straight, under]);
  const rows = useMemo(
    () => treeRows({ kids, parentOf, kindOf, under, closed, openFolders, line, back, straight, beside }),
    [kids, parentOf, kindOf, under, closed, openFolders, line, back, straight, beside],
  );
  const backOn = rows[1]?.type === "skip";
  folds.current = useMemo(() => new Map(rows.flatMap((r) => (r.type === "person" && r.hasKids ? [[r.p.id, r.open] as const] : []))), [rows]);
  /** Opens or folds what is under one, wherever he is seen: in the tree, or in the straight line. */
  const fold = (id: number, open: boolean) => {
    if (straight.includes(id) && id !== myLine)
      setBeside((old) => {
        const now = new Set(old ?? fewBeside(straight, under));
        if (open) now.add(id);
        else now.delete(id);
        return [...now];
      });
    if (backOn || open || !straight.includes(id) || id === myLine) toggleNode(id, !open);
  };
  keyState.current = { activeId, parentOf, onPerson, fold };
  // everything open from the first guru down to this one: the gurus, and the folders on the way. (Of those of the straight
  // line only the one he hangs from: the line is always in sight.)
  const openWayTo = (id: number, always = straight) => {
    for (let x = id; !always.includes(x); ) {
      const up = parentOf.get(x);
      if (up == null) return;
      fold(up, true);
      const fk = folderOf(kindOf.get(x) ?? undefined);
      if (fk) toggleFolder(folderKey(up, fk), true);
      // (he may be in the folder «Disciples» of his guru, or in «Dīkṣā» if he has disciples of his own)
      toggleFolder(folderKey(up, kids.has(x) ? "diksa" : "disciples"), true);
      x = up;
    }
  };
  useEffect(() => {
    if (myLine != null && !straightOn) openWayTo(myLine);
  }, [myLine, straightOn]); // eslint-disable-line react-hooks/exhaustive-deps

  // the menu's «collapse back» (App.tsx) comes as an event: the row is ours
  useEffect(() => {
    const on = (e: Event) => {
      const id = (e as CustomEvent<number>).detail;
      toggleNode(id, false);
      setBack(id);
      setPan(0);
      scrollToRow(`[data-ctx="person"][data-id="${id}"]`);
    };
    window.addEventListener("bio:tree-back", on);
    return () => window.removeEventListener("bio:tree-back", on);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // and back to the whole line, with him in sight
  const unBack = () => {
    const id = back;
    setBack(null);
    if (id === null) return;
    openWayTo(id);
    scrollToRow(`[data-ctx="person"][data-id="${id}"]`);
  };

  // open or close the whole tree at once (Whisper: «Dīkṣā» and then everything open, to see it well)
  const expandAll = () => {
    setBack(null);
    setClosed(new Set());
    setBeside(straight);
    const keys = new Set<string>();
    for (const [parent, list] of kids)
      if (parent !== null) {
        keys.add(folderKey(parent, "disciples"));
        keys.add(folderKey(parent, "diksa"));
        if (line === "all")
          for (const p of list) {
            const fk = kids.has(p.id) ? null : folderOf(kindOf.get(p.id) ?? undefined);
            if (fk) keys.add(folderKey(parent, fk));
          }
      }
    setOpenFolders(keys);
  };
  const collapseAll = () => {
    setBack(null);
    setClosed(new Set([...kids.keys()].filter((k): k is number => k !== null)));
    setBeside([]);
    setOpenFolders(new Set());
  };

  // a deep tree in a narrow panel: the levels come closer so that the names
  // are always seen (from INDENT down to MIN_INDENT px a level)
  const treeBox = useRef<HTMLDivElement>(null);
  const [treeW, setTreeW] = useState(0);
  useEffect(() => {
    const el = treeBox.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setTreeW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, [closedGroups, flat]);
  const deepest = rows.reduce((m, r) => Math.max(m, r.depth), 0);
  // where the tree begins: with a straight line, after its numbers and pictures
  const steps = backOn ? 0 : straight.length;
  const base = steps ? BESIDE : 4;
  const indent = treeW && deepest ? Math.max(MIN_INDENT, Math.min(INDENT, Math.floor((treeW - base - NAME_ROOM) / deepest))) : INDENT;
  // and if even so it does not fit, the tree slides sideways to the row clicked
  const [pan, setPan] = useState(0);
  const shift = treeW && base + deepest * indent + NAME_ROOM > treeW ? pan : 0;
  const follow = (depth: number) => {
    const start = base + depth * indent;
    setPan(Math.max(0, start + NAME_ROOM - treeW, Math.min(shift, start - 2 * indent)));
  };

  const noFilters = () => {
    setFilter("");
    if (tag) onTag(null);
    if (quickOn) setQuick(NO_QUICK);
  };
  // "show in the tree": no filter, its group and its gurus open
  useEffect(() => {
    if (!reveal || reveal.kind !== "person" || reveal.n === revealed) return;
    revealed = reveal.n;
    noFilters();
    // not in this line view: the whole tree (it comes back here with the new list)
    if (line !== "all" && !parentOf.has(reveal.id) && persons.find((q) => q.id === reveal.id)?.tree) {
      revealed = -1;
      return setLine("all");
    }
    if (parentOf.has(reveal.id)) {
      // collapsed back and he is not under that one: the whole line again
      const under = back !== null && isWithin(reveal.id, back);
      if (!under) setBack(null);
      toggleGroup("tree", false);
      openWayTo(reveal.id, under ? [] : straight);
    } else {
      const q = persons.find((x) => x.id === reveal.id);
      // (the records of the Bhāgavatam have their own group — the same choice as the lists above)
      toggleGroup(q && isPoet(q) ? "poets" : q && isBhagavatam(q) ? "sb" : "other", false);
    }
    scrollToRow(`[data-ctx="person"][data-id="${reveal.id}"]`);
  }, [reveal, parentOf]); // eslint-disable-line react-hooks/exhaustive-deps

  const isWithin = (id: number, ancestor: number) => {
    for (let x: number | null | undefined = id; x != null; x = parentOf.get(x)) if (x === ancestor) return true;
    return false;
  };

  // ---- drag and drop, done with the mouse: the window's own drag and drop
  // is taken by the import of files
  const dropAt = (x: number, y: number, id: number): Drop | null => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-drop]");
    if (!el) return null;
    const kind = el.dataset.drop;
    if (kind === "root") return { kind: "root" };
    if (kind === "out") return parentOf.has(id) ? { kind: "out" } : null;
    const target = Number(el.dataset.id);
    if (isWithin(target, id)) return null;
    if (kind === "folder") return { kind: "folder", target, fk: el.dataset.fk as FolderKind };
    const r = el.getBoundingClientRect();
    const f = (y - r.top) / r.height;
    return { kind: f < 0.28 ? "before" : f > 0.72 ? "after" : "inside", target };
  };

  const startDrag = (e: React.MouseEvent, p: PersonListItem) => {
    // (in a line view the places are not the real ones, and what a filter leaves has none: no dragging there)
    if (e.button !== 0 || flat || line !== "all") return;
    const x0 = e.clientX;
    const y0 = e.clientY;
    const scroller = (e.currentTarget as HTMLElement).closest(".side-scroll");
    let current: Drag | null = null;
    let last = { x: x0, y: y0 };
    // near the top or bottom edge the list scrolls by itself
    const scroll = window.setInterval(() => {
      if (!current || !scroller) return;
      const r = scroller.getBoundingClientRect();
      const dy = last.y < r.top + 36 ? -14 : last.y > r.bottom - 36 ? 14 : 0;
      if (dy) scroller.scrollBy(0, dy);
    }, 30);
    const move = (ev: MouseEvent) => {
      last = { x: ev.clientX, y: ev.clientY };
      if (!current && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
      current = { id: p.id, name: p.name, x: ev.clientX, y: ev.clientY, drop: dropAt(ev.clientX, ev.clientY, p.id) };
      document.body.classList.add("dragging-person");
      setDrag(current);
    };
    const end = (ev: MouseEvent | KeyboardEvent) => {
      if (ev instanceof KeyboardEvent && ev.key !== "Escape") return;
      window.clearInterval(scroll);
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", end);
      window.removeEventListener("keydown", end);
      document.body.classList.remove("dragging-person");
      setDrag(null);
      if (!current) return;
      dragged.current = true; // the click that ends a drag does not open the record
      window.setTimeout(() => (dragged.current = false), 0);
      const d = current.drop;
      if (ev instanceof KeyboardEvent || !d) return;
      if (d.kind === "out") return onMove(p.id, null);
      if (d.kind === "root") return onMove(p.id, { parent: null, before: null });
      if (d.kind === "inside") {
        fold(d.target, true);
        return onMove(p.id, { parent: d.target, before: null });
      }
      // into a folder: that relation (a vāṇī disciple stays vāṇī in the śikṣā one)
      // (into «Disciples»: as it was, or dīkṣā if it was a pārṣada / śikṣā)
      const asFolder = (fk: FolderKind): TreeKind | undefined =>
        fk === "diksa"
          ? p.tree?.kind === "diksa" ? undefined : "diksa"
          : fk === "disciples"
          ? folderOf(p.tree?.kind) ? "diksa" : undefined
          : folderOf(p.tree?.kind) === fk ? undefined : fk === "associate" ? "associate" : "siksa";
      if (d.kind === "folder") {
        fold(d.target, true);
        toggleFolder(folderKey(d.target, d.fk), true);
        return onMove(p.id, { parent: d.target, before: null }, asFolder(d.fk));
      }
      const parent = parentOf.get(d.target) ?? null;
      const sibs = (kids.get(parent) ?? []).map((s) => s.id).filter((s) => s !== p.id);
      const at = sibs.indexOf(d.target) + (d.kind === "after" ? 1 : 0);
      // next to one in a folder: into that folder; next to one outside the folders: out of them
      const targetKind = persons.find((x) => x.id === d.target)?.tree?.kind;
      // (only those without disciples of their own are in the folders)
      const tf = parent === null || kids.has(d.target) ? null : folderOf(targetKind);
      const inFolder = !kids.has(p.id) && folderOf(p.tree?.kind);
      const kind = tf ? asFolder(tf) : parent !== null && inFolder ? targetKind : undefined;
      onMove(p.id, { parent, before: sibs[at] ?? null }, kind);
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", end);
    window.addEventListener("keydown", end);
  };

  const dropLabel = (d: Drop) => {
    if (d.kind === "root") return t.dropRoot;
    if (d.kind === "out") return t.dropOut;
    const n = persons.find((x) => x.id === d.target)?.name ?? "";
    if (d.kind === "folder") return t.dropFolder(t.treeFolder[d.fk], n);
    return d.kind === "inside" ? t.dropInside(n) : d.kind === "before" ? t.dropBefore(n) : t.dropAfter(n);
  };
  const dropClass = (id: number) =>
    drag?.drop && "target" in drag.drop && drag.drop.kind !== "folder" && drag.drop.target === id ? ` drop-${drag.drop.kind}` : "";
  const folderHot = (parent: number, fk: FolderKind) => drag?.drop?.kind === "folder" && drag.drop.target === parent && drag.drop.fk === fk;

  // the lines of a row of the tree: those of its own guru, and the golden one of «my paramparā» beside it or through it
  const linesOf = (r: Exclude<TreeRow, { type: "skip" }>, kind: string) => {
    const step = r.type === "person" ? r.step : 0;
    return (
      <>
        {r.depth > 0 && treeLines(r.guides, r.last, kind, indent, base)}
        {r.beside && <span className="spine" />}
        {step > 1 && <span className="spine up" />}
        {step > 0 && step < steps && <span className="spine down" />}
      </>
    );
  };
  const personRow = (p: PersonListItem, r?: TreeRow & { type: "person" }, caret?: React.ReactNode) => {
    const inTree = !!r, depth = r?.depth ?? 0, step = r?.step ?? 0;
    return (
      <div
        data-ctx="person"
        data-id={p.id}
        data-drop={inTree ? "node" : "out"}
        data-like={repeats.get(p.id)?.map((x) => x.id).join(",")}
        data-back={inTree && back !== p.id && parentOf.get(parentOf.get(p.id) ?? -1) != null ? "1" : undefined}
        className={`tree-row person${activeId === p.id ? " active" : ""}${drag?.id === p.id ? " dragged" : ""}${inTree ? dropClass(p.id) : ""}${marks[p.id] ? ` mark-${marks[p.id]}` : ""}${repeats.has(p.id) ? " repeated" : ""}${step ? " on-line" : inTree && lineIds.has(p.id) ? " my-line" : ""}${inTree && p.id === myLine ? " my-end" : ""}`}
        style={inTree ? { paddingLeft: step ? 4 : base + depth * indent, marginLeft: -shift } : undefined}
        onMouseDown={(e) => startDrag(e, p)}
        onClick={() => {
          if (dragged.current) return;
          if (inTree) follow(depth);
          onPerson(p.id);
        }}
        onDoubleClick={() => onMark(p.id)}
        onMouseEnter={(e) => hoverIn(e, p)}
        onMouseLeave={hoverOut}
        title={repeats.has(p.id) ? t.maybeRepeated(repeats.get(p.id)!.map((x) => x.name).join(", ")) : undefined}
      >
        {r && linesOf(r, kindOf.get(p.id) ?? "diksa")}
        {caret}
        {step > 0 && (
          <span className="row-step" title={t.myLineStep(step)}>
            {step}
          </span>
        )}
        <span className="row-av">
          {/* only a real photo: a text's cover (a printed page) is a white blob at this size */}
          {p.hasPhoto ? <img src={fileUrl("photo", p.id)} alt="" loading="lazy" /> : <NoPhoto name="" small />}
        </span>
        <span className="row-name">
          <span className="name">{p.name}</span>
          {marks[p.id] && <span className="mark-dot" />}
        </span>
        {/* (the relation — dīkṣā, śikṣā, pārṣada… — and the other gurus are in the card now: 15-11-2026, Whisper) */}
        <span className="row-end">
          {!!r?.folded && (
            <span className="fold-count" title={t.foldedUnder(r.folded)}>
              +{r.folded.toLocaleString(lang)}
            </span>
          )}
          <span className="row-years">{yearsOf(p.id)}</span>
          <span className="row-docs" title={p.docs > 1 ? t.recordTexts(p.docs) : undefined}>
            {p.docs > 1 && (
              <>
                <FileText size={11} />
                {p.docs.toLocaleString(lang)}
              </>
            )}
          </span>
          <span className="row-id" title={t.recordNumberHint}>
            #{p.id}
          </span>
        </span>
      </div>
    );
  };

  const groupHead = (key: string, label: string, n: number, drop?: "root" | "out", hint?: string, open = !closedGroups.has(key)) => (
    <div data-drop={drop} className={`group-head${drop && drag?.drop?.kind === drop ? " drop-hot" : ""}`} title={hint} onClick={() => toggleGroup(key)}>
      <ChevronRight size={14} className={`caret ${open ? "open" : ""}`} />
      <span className="name">{label}</span>
      <span className="count">{n.toLocaleString(lang)}</span>
    </div>
  );

  const mine = myLine != null && parentOf.has(myLine) ? persons.find((x) => x.id === myLine) : undefined;
  let letter = "";
  /** The letter above the first one of each. */
  const letterHead = (l: string) =>
    l !== letter && (
      <div className="letter" data-letter={(letter = l)}>
        {l}
      </div>
    );
  return (
    <div className="fade-in rec-list" ref={listRoot}>
      <div className="rec-head" ref={headRef}>
        <div className="person-filter">
          <Search size={14} />
          <input value={filter} placeholder={t.filterPersons} title={t.filterPersonsHint} spellCheck={false} onChange={(e) => setFilter(e.target.value)} />
          {filter && (
            <button className="icon-btn" onClick={() => setFilter("")}>
              <X size={13} />
            </button>
          )}
          <button className={`icon-btn side-pin${pinned ? " on" : ""}`} title={pinned ? t.sidePinnedHint : t.sidePinHint} onClick={onPin}>
            {pinned ? <Pin size={15} fill="currentColor" /> : <PinOff size={14} />}
          </button>
        </div>
        {letters.length > 1 && (
          <div className="rec-letters">
            {letters.map((l) => (
              <button key={l} onClick={() => goLetter(l)}>
                {l}
              </button>
            ))}
          </div>
        )}
      </div>
      {/* the filters of one click (26-12-2026); they add up, also with what is typed */}
      <div className="rec-chips">
        <button className={`chip-pick${quick.noPhoto ? " on" : ""}`} aria-pressed={quick.noPhoto} title={t.quickNoPhotoHint} onClick={() => setQuick({ ...quick, noPhoto: !quick.noPhoto })}>
          {t.quickNoPhoto}
        </button>
        <button className={`chip-pick${quick.few ? " on" : ""}`} aria-pressed={quick.few} title={t.quickFewHint} onClick={() => setQuick({ ...quick, few: !quick.few })}>
          {t.quickFew}
        </button>
        <select
          className={`chip-pick${quick.century !== null ? " on" : ""}`}
          value={quick.century ?? ""}
          title={t.quickCenturyHint}
          onChange={(e) => setQuick({ ...quick, century: e.target.value ? Number(e.target.value) : null })}
        >
          <option value="">{t.quickCentury}</option>
          {centuries.map(([c, n]) => (
            <option key={c} value={c}>
              {c < 0 ? t.quickNoDates : c ? t.century(c) : t.quickBeforeChrist} ({n.toLocaleString(lang)})
            </option>
          ))}
        </select>
        {allTags.length > 0 && (
          <select className={`chip-pick${tag ? " on" : ""}`} value={tag ?? ""} title={t.quickTagsHint} onChange={(e) => onTag(e.target.value || null)}>
            <option value="">{t.tags}</option>
            {allTags.map(([tg, n]) => (
              <option key={tg} value={tg}>
                #{tg} ({n})
              </option>
            ))}
          </select>
        )}
        <button className={`chip-pick${az ? " on" : ""}`} aria-pressed={az} title={t.quickAZHint} onClick={() => setAz(!az)}>
          A–Z
        </button>
      </div>
      {flat ? (
        <>
          {waiting ? (
            <div className="side-empty">{t.working}</div>
          ) : shown.length === 0 && mentions.length === 0 ? (
            <div className="side-empty">{t.noPersons}</div>
          ) : null}
          {(tag || quickOn) && (
            <div className="rec-found">
              {!waiting && <span>{t.recordsFound(shown.length + mentions.length)}</span>}
              <button className="link-btn" onClick={noFilters}>
                {t.clearFilters}
              </button>
            </div>
          )}
          <div className="rec-rows">
            {shown.map((p) => (
              <div key={p.id}>
                {!filter && letterHead(letterOf(p.name))}
                {personRow(p)}
              </div>
            ))}
          </div>
          {mentions.length > 0 && (
            <>
              <div className="letter mentions-head" title={t.filterMentionsHint}>
                {t.filterMentions} <span className="count">{mentions.length}</span>
              </div>
              <div className="rec-rows">
                {mentions.map((p) => (
                  <div key={p.id}>{personRow(p)}</div>
                ))}
              </div>
            </>
          )}
        </>
      ) : (
        <>
          {groupHead("tree", t.parampara, parentOf.size, "root", t.paramparaHint)}
          {!closedGroups.has("tree") && (
            <div className="rec-tools">
              <div className="seg">
                {LINES.map((l) => (
                  <button key={l} className={line === l ? "on" : ""} title={t.treeLineHint[l]} onClick={() => setLine(l)}>
                    {t.sideTreeLine[l]}
                  </button>
                ))}
              </div>
              {/* 5: my paramparā, chosen with the right click: in a straight line, or inside the tree */}
              {mine && (
                <button className={`chip-pick gold${straightOn ? " on" : ""}`} aria-pressed={straightOn} title={t.myLineHint(shortName(mine.name))} onClick={() => setStraightOn(!straightOn)}>
                  <Star size={12} fill={straightOn ? "currentColor" : "none"} />
                  <span>{t.myLine}</span>
                </button>
              )}
              <span className="rec-fold">
                <button className="icon-btn" title={`${t.expandAll}. ${t.expandAllHint}`} aria-label={t.expandAll} onClick={expandAll}>
                  <ChevronsUpDown size={15} />
                </button>
                <button className="icon-btn" title={`${t.collapseAll}. ${t.collapseAllHint}`} aria-label={t.collapseAll} onClick={collapseAll}>
                  <ChevronsDownUp size={15} />
                </button>
              </span>
            </div>
          )}
          {/* 6: where am I — the way down to the open record (one of the straight line is seen in it) */}
          {!closedGroups.has("tree") && trail.length > 1 && !(steps && straight.includes(activeId!)) && (
            <div className="where-am-i" title={t.whereAmIHint}>
              {(trail.length > 5 ? [trail[0], null, ...trail.slice(-3)] : trail).map((x, i) => (
                <span key={x ? x.id : `gap${i}`} className="wai-step">
                  {i > 0 && <ChevronRight size={11} className="wai-sep" />}
                  {x ? (
                    <button className={x.id === activeId ? "on" : ""} title={x.name} onClick={() => onPerson(x.id)}>
                      {shortName(x.name)}
                    </button>
                  ) : (
                    <span className="wai-gap">…</span>
                  )}
                </span>
              ))}
            </div>
          )}

          {!closedGroups.has("tree") && (
            <div className="parampara" ref={treeBox}>
              {rows.map((r) => {
                if (r.type === "folder") {
                  const { parent, fk, n, depth, open } = r;
                  return (
                    <div key={`f${parent}:${fk}`}>
                      <div
                        data-drop="folder"
                        data-id={parent}
                        data-fk={fk}
                        className={`tree-row tree-folder ${fk}${folderHot(parent, fk) ? " drop-inside" : ""}`}
                        style={{ paddingLeft: base + depth * indent, marginLeft: -shift }}
                        title={t.treeFolderHint[fk]}
                        onClick={() => {
                          follow(depth + (open ? 0 : 1));
                          toggleFolder(folderKey(parent, fk));
                        }}
                      >
                        {linesOf(r, fk)}
                        <ChevronRight size={13} className={`caret ${open ? "open" : ""}`} />
                        {open ? <FolderOpen size={14} className="folder-icon" /> : <Folder size={14} className="folder-icon" />}
                        <span className="name">{t.treeFolder[fk]}</span>
                        <span className="count">{n.toLocaleString(lang)}</span>
                      </div>
                    </div>
                  );
                }
                if (r.type === "skip") {
                  return (
                    <div key="skip">
                      <div
                        className="tree-row tree-skip"
                        style={{ paddingLeft: base + r.depth * indent, marginLeft: -shift }}
                        title={t.treeSkippedHint(r.names)}
                        onClick={unBack}
                      >
                        {treeLines([], false, "diksa", indent, base)}
                        <span className="caret-space" />
                        <span className="name">{t.treeSkipped(r.n)}</span>
                      </div>
                    </div>
                  );
                }
                const { p, depth, hasKids } = r;
                // collapsed back, the first of the line is open: its caret shows the whole line again
                const backTop = backOn && depth === 0;
                return (
                <div key={p.id}>
                  {personRow(
                    p,
                    r,
                    hasKids ? (
                      <ChevronRight
                        size={13}
                        className={`caret ${r.open ? "open" : ""}`}
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (backTop) return unBack();
                          follow(depth + (r.open ? 0 : 1));
                          fold(p.id, !r.open);
                        }}
                      />
                    ) : (
                      <span className="caret-space" />
                    ),
                  )}
                </div>
                );
              })}
              {rows.length === 0 && (
                <div data-drop="root" className={`side-empty small${drag?.drop?.kind === "root" ? " drop-hot" : ""}`}>
                  {t.paramparaEmpty}
                </div>
              )}
            </div>
          )}
          {groupHead("other", t.otherVaisnavas, others.length, "out", t.otherVaisnavasHint)}
          {!closedGroups.has("other") && (
            <div data-drop="out" className={`rec-rows${drag?.drop?.kind === "out" ? " drop-zone-hot" : ""}`}>
              {mandala.map((g) => (
                <div key={g.label + g.people[0].id}>
                  {letterHead(letterOf(g.people[0].name))}
                  {g.people.length > 1 ? (
                    <div className="namesake-group">
                      <div className="namesake-head">
                        {g.label} <span className="count">{g.people.length}</span>
                      </div>
                      {g.people.map((p) => (
                        <div key={p.id}>{personRow(p)}</div>
                      ))}
                    </div>
                  ) : (
                    personRow(g.people[0])
                  )}
                </div>
              ))}
            </div>
          )}
          {sb.length > 0 && groupHead("sb", t.sbGroup, sb.length, undefined, t.sbGroupHint)}
          {sb.length > 0 && !closedGroups.has("sb") && (
            <div className="rec-rows">
              {sb.map((p) => (
                <div key={p.id}>{personRow(p)}</div>
              ))}
            </div>
          )}
          {/* the poets at the very bottom (Whisper, 16-11-2026) */}
          {poets.length > 0 && groupHead("poets", t.poets, poets.length, undefined, t.poetsHint)}
          {poets.length > 0 && !closedGroups.has("poets") && (
            <div className="rec-rows">
              {poets.map((p) => (
                <div key={p.id}>{personRow(p)}</div>
              ))}
            </div>
          )}
        </>
      )}
      {drag && (
        <div className="drag-ghost" style={{ left: drag.x + 14, top: drag.y + 10 }}>
          <div className="drag-name">{drag.name}</div>
          {drag.drop && <div className="drag-where">{dropLabel(drag.drop)}</div>}
        </div>
      )}
      {card && !drag && cardPerson?.id === card.id && (
        <PersonCard
          t={t}
          p={cardPerson}
          guru={guruName(cardPerson.id)}
          kind={kindOf.get(cardPerson.id) ? t.treeKindShort[kindOf.get(cardPerson.id)!] : null}
          more={(persons.find((x) => x.id === cardPerson.id)?.links ?? []).map((l) => `${persons.find((x) => x.id === l.guru)?.name ?? "?"} (${t.treeKindShort[l.kind]})`)}
          top={card.top}
          left={card.left}
        />
      )}
    </div>
  );
}

/** «Śrī Kṛṣṇa Dvaipāyana Vyāsadeva (…)» → «Kṛṣṇa Dvaipāyana Vyāsadeva»: the steps of «where am I». */
const shortName = (s: string) => s.replace(/\s*\([^)]*\)/g, "").replace(/^(Śrīla|Śrīmatī|Śrī|Lord)\s+/, "").trim();

/** «1287 AD (the record's text)» → «1287 AD»: the card shows the date, not where it comes from. */
const short = (s: string, n = 70) => {
  const x = s.replace(/\s*\([^)]*\)/g, "").split(/;\s/)[0].trim();
  return x.length > n ? x.slice(0, n - 1).trimEnd() + "…" : x;
};

/** The card beside the list (15-11-2026): photo, name, dates, place, guru and the start of the notes. */
function PersonCard({
  t,
  p,
  guru,
  kind,
  more,
  top,
  left,
}: {
  t: T;
  p: Person;
  guru: string | null;
  /** its relation to the guru above it in the tree (dīkṣā, śikṣā, pārṣada…) */
  kind: string | null;
  /** its other gurus («Name (śikṣā)») */
  more: string[];
  top: number;
  left: number;
}) {
  const notes = splitNotes(p.notes)
    .body.replace(/\*\*?([^*]+)\*\*?/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  const lead = notes.length > 260 ? notes.slice(0, 259).replace(/\s+\S*$/, "") + "…" : notes;
  const dates = [p.appearance, p.disappearance].map((d) => short(d, 40));
  const y = Math.max(8, Math.min(top - 12, window.innerHeight - 330));
  return (
    <div className="hover-card" style={{ top: y, left }}>
      <div className="pcard-photo">
        {p.hasPhoto ? <img src={`${fileUrl("photo", p.id)}?v=${encodeURIComponent(p.modified)}`} alt="" /> : <NoPhoto name={p.name} />}
      </div>
      <div className="pcard-body">
        <strong>
          {p.name} <span className="pcard-id">#{p.id}</span>
        </strong>
        {p.aka && <span className="pcard-aka">{short(p.aka, 80)}</span>}
        {(dates[0] || dates[1]) && (
          <span className="pcard-row">
            {dates[0] || "?"} — {dates[1] || "?"}
          </span>
        )}
        {p.place && (
          <span className="pcard-row">
            <MapPin size={11} /> {short(p.place)}
          </span>
        )}
        {(guru || p.guru) && (
          <span className="pcard-row">
            {t.guru}
            {kind ? ` · ${kind}` : ""}: {guru ?? short(p.guru)}
          </span>
        )}
        {more.length > 0 && <span className="pcard-row">+ {more.join(", ")}</span>}
        {lead && <p>{lead}</p>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- deities

/** The records that are a Deity, not a person (label «Deidades»), by name, with a filter. */
function DeityList({ t, persons, activeId, onPerson }: { t: T; persons: PersonListItem[]; activeId: number | null; onPerson: (id: number) => void }) {
  const [filter, setFilter] = useState("");
  const sorted = useMemo(() => persons.filter(isDeity).sort((a, b) => foldName(a.name).localeCompare(foldName(b.name))), [persons]);
  const shown = useMemo(() => {
    const words = foldName(filter).split(" ").filter(Boolean);
    if (!words.length) return sorted;
    return sorted.filter((p) => {
      const f = ` ${foldName(`${p.name} ${p.aka}`)}`;
      return words.every((w) => f.includes(` ${w}`));
    });
  }, [filter, sorted]);
  return (
    <div className="fade-in">
      <div className="person-filter">
        <Search size={14} />
        <input value={filter} placeholder={t.filterDeities} title={t.deitiesHint} spellCheck={false} onChange={(e) => setFilter(e.target.value)} />
        {filter && (
          <button className="icon-btn" onClick={() => setFilter("")}>
            <X size={13} />
          </button>
        )}
      </div>
      {sorted.length === 0 && (
        <div className="side-empty">
          <Flower2 size={28} />
          <p>{t.noDeities}</p>
        </div>
      )}
      {sorted.length > 0 && shown.length === 0 && <div className="side-empty small">{t.noDeityMatches}</div>}
      {shown.map((p) => (
        <div
          key={p.id}
          data-ctx="person"
          data-id={p.id}
          className={`tree-row person${activeId === p.id ? " active" : ""}`}
          onClick={() => onPerson(p.id)}
          title={p.aka ? `${p.name} · ${p.aka}` : p.name}
        >
          <Flower2 size={14} />
          <span className="name">{p.name}</span>
          {p.docs > 1 && <span className="count">{p.docs}</span>}
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- tīrthas

/** The holy places, by name as in a dictionary (Āṭapura with the A's), with a filter
 *  that also looks in their spellings, district and text. */
function PlaceList({ t, lang, places, activeId, onPlace }: { t: T; lang: Lang; places: Place[]; activeId: number | null; onPlace: (id: number) => void }) {
  const [filter, setFilter] = useState("");
  const sorted = useMemo(() => [...places].sort((a, b) => foldName(a.name).localeCompare(foldName(b.name))), [places]);
  const shown = useMemo(() => {
    const words = foldName(filter).split(" ").filter(Boolean);
    if (!words.length) return sorted;
    return sorted.filter((pl) => {
      const f = ` ${foldName(`${pl.name} ${pl.aka} ${pl.region} ${pl.location} ${pl.about}`)}`;
      return words.every((w) => f.includes(` ${w}`));
    });
  }, [filter, sorted]);
  // by areas (folders: Navadvīpa, Gauḍa, Kṣetra, Vraja with its parts, others), or A–Z; a filter shows a plain list
  const [byZone, setByZone] = useState(() => {
    try {
      return localStorage.getItem("bio.placesByZone") !== "0";
    } catch {
      return true;
    }
  });
  const flipZone = () =>
    setByZone((v) => {
      try {
        localStorage.setItem("bio.placesByZone", v ? "0" : "1");
      } catch {
        /* storage unavailable */
      }
      return !v;
    });
  const [openZones, toggleZone] = useStoredSet<string>("placeZonesOpen");
  const zoned = useMemo(() => {
    const m = new Map<string, Place[]>();
    for (const pl of sorted) {
      const z = placeZone(pl);
      const k = z.area ? `${z.zone}/${z.area}` : z.zone;
      m.set(k, [...(m.get(k) ?? []), pl]);
    }
    return m;
  }, [sorted]);
  // the folder of the place being shown opens by itself
  useEffect(() => {
    const pl = places.find((x) => x.id === activeId);
    if (!pl || !byZone) return;
    const z = placeZone(pl);
    toggleZone(z.zone, true);
    if (z.area) toggleZone(`${z.zone}/${z.area}`, true);
  }, [activeId]); // eslint-disable-line react-hooks/exhaustive-deps
  const row = (pl: Place, indent = 0) => (
    <div
      key={pl.id}
      data-ctx="place"
      data-id={pl.id}
      className={`tree-row person place${activeId === pl.id ? " active" : ""}`}
      style={indent ? { paddingLeft: 8 + indent * 14 } : undefined}
      onClick={() => onPlace(pl.id)}
      title={[pl.name, pl.aka, pl.region].filter(Boolean).join(" · ")}
    >
      <MapPin size={13} className="place-icon" />
      <span className="name">{pl.name}</span>
      {pl.region && <span className="place-region">{pl.region.split(",")[0]}</span>}
    </div>
  );
  const folder = (key: string, label: string, n: number, depth: number) => {
    const open = openZones.has(key);
    return (
      <div key={`z:${key}`} className="tree-row tree-folder" style={{ paddingLeft: 4 + depth * 14 }} onClick={() => toggleZone(key)}>
        <ChevronRight size={13} className={`caret ${open ? "open" : ""}`} />
        {open ? <FolderOpen size={14} className="folder-icon" /> : <Folder size={14} className="folder-icon" />}
        <span className="name">{label}</span>
        <span className="count">{n.toLocaleString(lang)}</span>
      </div>
    );
  };
  let letter = "";
  return (
    <div className="fade-in">
      <div className="person-filter">
        <Search size={14} />
        <input value={filter} placeholder={t.filterPlaces} title={t.placesHint} spellCheck={false} onChange={(e) => setFilter(e.target.value)} />
        {filter && (
          <button className="icon-btn" onClick={() => setFilter("")}>
            <X size={13} />
          </button>
        )}
      </div>
      {places.length === 0 && <div className="side-empty">{t.placesEmpty}</div>}
      {places.length > 0 && shown.length === 0 && <div className="side-empty">{t.noPlaces}</div>}
      {shown.length > 0 && (
        <div className="letter mentions-head">
          {t.tirthas} <span className="count">{shown.length.toLocaleString(lang)}</span>
          {!filter && (
            <button className="link-btn small places-order" onClick={flipZone} title={t.placesOrderHint}>
              {byZone ? t.placesAZ : t.placesByZone}
            </button>
          )}
        </div>
      )}
      {!filter && byZone &&
        ZONES.map((z) => {
          const AREAS = z === "vraja" ? VRAJA_AREAS : z === "gauda" ? GAUDA_AREAS : null;
          const areaName = (a: string) => (z === "vraja" ? t.vrajaArea[a as (typeof VRAJA_AREAS)[number]] : t.gaudaArea[a as (typeof GAUDA_AREAS)[number]]);
          if (!AREAS) {
            const list = zoned.get(z) ?? [];
            if (!list.length) return null;
            return (
              <div key={z}>
                {folder(z, t.placeZone[z], list.length, 0)}
                {openZones.has(z) && list.map((pl) => row(pl, 1))}
              </div>
            );
          }
          const areas = AREAS.map((a) => [a, zoned.get(`${z}/${a}`) ?? []] as const).filter(([, l]) => l.length);
          const n = areas.reduce((s, [, l]) => s + l.length, 0);
          if (!n) return null;
          return (
            <div key={z}>
              {folder(z, t.placeZone[z], n, 0)}
              {openZones.has(z) &&
                areas.map(([a, list]) => (
                  <div key={a}>
                    {folder(`${z}/${a}`, areaName(a), list.length, 1)}
                    {openZones.has(`${z}/${a}`) && list.map((pl) => row(pl, 2))}
                  </div>
                ))}
            </div>
          );
        })}
      {(filter || !byZone) && shown.map((pl) => {
        const first = foldWord(pl.name.trim()[0] ?? "#").toUpperCase() || "#";
        const header = !filter && first !== letter ? (letter = first) : null;
        return (
          <div key={pl.id}>
            {header && <div className="letter">{header}</div>}
            <div
              data-ctx="place"
              data-id={pl.id}
              className={`tree-row person place${activeId === pl.id ? " active" : ""}`}
              onClick={() => onPlace(pl.id)}
              title={[pl.name, pl.aka, pl.region].filter(Boolean).join(" · ")}
            >
              <MapPin size={13} className="place-icon" />
              <span className="name">{pl.name}</span>
              {pl.region && <span className="place-region">{pl.region.split(",")[0]}</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- sidebar

interface Props {
  t: T;
  lang: Lang;
  tab: SideTab;
  onTab: (t: SideTab) => void;
  persons: PersonListItem[];
  activePersonId: number | null;
  onPerson: (id: number) => void;
  onNewPerson: () => void;
  onMovePerson: (id: number, place: TreePlace, kind?: TreeKind) => void;
  docs: DocListItem[];
  activeDir: string | null;
  activeDocId: number | null;
  onFolder: (dir: string) => void;
  onDoc: (id: number, ordinal?: number) => void;
  onImport: () => void;
  bookmarks: Bookmark[];
  onBookmark: (b: Bookmark) => void;
  onBookmarkNote: (id: number, note: string) => void;
  onBookmarkDelete: (id: number) => void;
  history: string[];
  onHistory: (q: string) => void;
  onClearHistory: () => void;
  tag: string | null;
  onTag: (tag: string | null) => void;
  reveal: Reveal | null;
  marks: Marks;
  onMark: (id: number) => void;
  places: Place[];
  activePlaceId: number | null;
  onPlace: (id: number) => void;
  onNewPlace: () => void;
  /** pinned: opening a record leaves the list open (15-11-2026, Whisper) */
  pinned: boolean;
  onPin: () => void;
}

/** Indent of each level of the Guru Paramparā, in px. */
const INDENT = 16;
/** The least indent, when the tree is deep and the panel narrow. */
const MIN_INDENT = 6;
/** Room kept for the caret, the name and its relation at the deepest level, in px. */
const NAME_ROOM = 210;
/** With «my paramparā» in a straight line, where the other rows begin: the line passes under the middle of its pictures
 *  (23-records.css, `.spine`), and the rows beside it hang from there, as from a guru's triangle. */
const BESIDE = 48;

/** The lines from a guru down to his disciples: │ for each guru above whose
 *  disciples go on below, and ├ or └ joining the row to its own guru. */
function treeLines(guides: boolean[], last: boolean, kind: string, indent: number, base: number) {
  // the middle of the caret of a guru at level i
  const x = (i: number) => base + i * indent + 6;
  return (
    <span className="tree-lines" aria-hidden>
      {guides.map((on, i) => (on ? <span key={i} className="tl-down" style={{ left: x(i) }} /> : null))}
      {/* up to this row: drawn as its relation (solid / dashed / dotted); on down: the next disciples */}
      <span className={`tl-down tl-half tl-${kind}`} style={{ left: x(guides.length) }} />
      {!last && <span className="tl-down tl-rest" style={{ left: x(guides.length) }} />}
      <span className={`tl-across tl-${kind}`} style={{ left: x(guides.length), width: Math.max(indent - 6, 4) }} />
    </span>
  );
}

export function Sidebar(p: Props) {
  const { t } = p;
  const tree = useMemo(() => buildTree(p.docs), [p.docs]);
  const [open, setOpen] = useState<Set<string>>(new Set());
  // find in the library tree: only the branches with matching folders or titles, all open
  const [libFilter, setLibFilter] = useState("");
  const found = useMemo(() => {
    const words = foldName(libFilter).split(" ").filter(Boolean);
    if (!words.length) return null;
    const docs = p.docs.filter((d) => {
      const hay = ` ${foldName(`${d.title} ${d.dir.split("/").join(" ")}`)}`;
      return words.every((w) => hay.includes(` ${w}`));
    });
    const nodes = buildTree(docs);
    const keys = new Set<string>();
    const all = (ns: Node[]) => ns.forEach((n) => (keys.add(n.key), all(n.folders)));
    all(nodes);
    return { nodes, keys };
  }, [libFilter, p.docs]);

  useEffect(() => {
    const r = p.reveal;
    if (!r || r.kind !== "doc" || r.n === revealed) return;
    const d = p.docs.find((x) => x.id === r.id);
    if (!d) return;
    revealed = r.n;
    setLibFilter("");
    setOpen((s) => {
      const n = new Set(s);
      const parts = d.dir.split("/");
      parts.forEach((_, i) => n.add(parts.slice(0, i + 1).join("/")));
      return n;
    });
    const own = (Object.keys(COLLECTION_OF) as SideTab[]).find((k) => d.dir.split("/")[0] === COLLECTION_OF[k]);
    if (p.tab !== (own ?? "library")) p.onTab(own ?? "library");
    scrollToRow(`[data-ctx="doc"][data-id="${d.id}"]`);
  }, [p.reveal]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (p.reveal?.kind !== "person" || p.reveal.n === revealed) return;
    // a Deity is shown in its own panel, everyone else in the Vaiṣṇavas
    const q = p.persons.find((x) => x.id === p.reveal!.id);
    const tab: SideTab = q && isDeity(q) && !q.tree ? "deities" : "persons";
    if (p.tab !== tab) p.onTab(tab);
    if (tab === "deities") {
      revealed = p.reveal.n;
      scrollToRow(`[data-ctx="person"][data-id="${q!.id}"]`);
    }
  }, [p.reveal]); // eslint-disable-line react-hooks/exhaustive-deps
  const [editing, setEditing] = useState<number | null>(null);
  const toggle = (k: string) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });

  const tabs: [SideTab, typeof LibIcon, string][] = [
    ["persons", Users, t.vaisnavas],
    ["places", MapPin, t.tirthas],
    ["deities", Flower2, t.deities],
    ["library", LibIcon, t.library],
    ["bookmarks", Star, t.bookmarks],
    ["history", History, t.history],
    ["lectures", Mic, t.lecturesGurudeva],
  ];
  const coll = COLLECTION_OF[p.tab];
  const collTree = useMemo(() => {
    if (!coll) return null;
    const words = foldName(libFilter).split(" ").filter(Boolean);
    const docs = p.docs
      .filter((d) => d.dir.split("/")[0] === coll)
      .filter((d) => !words.length || words.every((w) => ` ${foldName(`${d.title} ${d.dir.split("/").join(" ")}`)}`.includes(` ${w}`)))
      .sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: "base" }));
    const root = buildTree(docs)[0];
    const keys = new Set<string>();
    const all = (ns: Node[]) => ns.forEach((n) => (keys.add(n.key), all(n.folders)));
    if (root && words.length) all(root.folders);
    return { root, keys: words.length ? keys : null };
  }, [coll, libFilter, p.docs]);

  return (
    <aside className="sidebar">
      <nav className="tabs four">
        {tabs.map(([k, I, label]) => (
          <button key={k} className={p.tab === k ? "active" : ""} onClick={() => p.onTab(k)} title={label}>
            <I size={15} />
            <span>{label}</span>
          </button>
        ))}      </nav>

      <div className="side-scroll" key={p.tab}>
        {p.tab === "persons" && (
          <PersonList
            t={t}
            lang={p.lang}
            persons={p.persons}
            activeId={p.activePersonId}
            onPerson={p.onPerson}
            onMove={p.onMovePerson}
            tag={p.tag}
            onTag={p.onTag}
            reveal={p.reveal}
            marks={p.marks}
            onMark={p.onMark}
            pinned={p.pinned}
            onPin={p.onPin}
          />
        )}

        {p.tab === "places" && <PlaceList t={t} lang={p.lang} places={p.places} activeId={p.activePlaceId} onPlace={p.onPlace} />}

        {p.tab === "deities" && <DeityList t={t} persons={p.persons} activeId={p.activePersonId} onPerson={p.onPerson} />}

        {p.tab === "library" && (
          <div className="fade-in">
            <div className="person-filter">
              <Search size={14} />
              <input value={libFilter} placeholder={t.filterLibrary} title={t.filterLibraryHint} spellCheck={false} onChange={(e) => setLibFilter(e.target.value)} />
              {libFilter && (
                <button className="icon-btn" onClick={() => setLibFilter("")}>
                  <X size={13} />
                </button>
              )}
            </div>
            {found && found.nodes.length === 0 && <div className="side-empty">{t.noLibMatches}</div>}
            <Tree
              nodes={found ? found.nodes : tree}
              depth={0}
              open={found ? found.keys : open}
              toggle={found ? () => {} : toggle}
              activeDir={p.activeDir}
              activeDocId={p.activeDocId}
              onFolder={p.onFolder}
              onDoc={(id) => p.onDoc(id)}
              lang={p.lang}
            />
          </div>
        )}

        {coll && collTree && (
          <div className="fade-in">
            <div className="person-filter">
              <Search size={14} />
              <input value={libFilter} placeholder={t.filterLibrary} title={t.filterLibraryHint} spellCheck={false} onChange={(e) => setLibFilter(e.target.value)} />
              {libFilter && (
                <button className="icon-btn" onClick={() => setLibFilter("")}>
                  <X size={13} />
                </button>
              )}
            </div>
            {!collTree.root && <div className="side-empty">{t.noLibMatches}</div>}
            {collTree.root && (
              <>
                {/* its own texts first («Daily Quotes»), then a folder per year or book */}
                <Tree nodes={[]} docs={collTree.root.docs} depth={0} open={open} toggle={toggle} activeDir={p.activeDir} activeDocId={p.activeDocId} onFolder={p.onFolder} onDoc={(id) => p.onDoc(id)} lang={p.lang} />
                <Tree
                  nodes={collTree.root.folders}
                  depth={1}
                  open={collTree.keys ?? open}
                  toggle={collTree.keys ? () => {} : toggle}
                  activeDir={p.activeDir}
                  activeDocId={p.activeDocId}
                  onFolder={p.onFolder}
                  onDoc={(id) => p.onDoc(id)}
                  lang={p.lang}
                />
              </>
            )}
          </div>
        )}

        {p.tab === "bookmarks" &&
          (p.bookmarks.length === 0 ? (
            <div className="side-empty">
              <BookMarked size={28} />
              <p>{t.noBookmarks}</p>
            </div>
          ) : (
            <div className="fade-in">
              {p.bookmarks.map((b) => (
                <div key={b.id} data-ctx="bookmark" data-id={b.id} className={`bookmark ${b.docId ? "" : "stale"}`}>
                  <div className="bm-head" onClick={() => p.onBookmark(b)}>
                    {b.quote && <p className={`bm-quote ${b.colour}`}>{b.quote.replace(/\s+/g, " ")}</p>}
                    <div className="bm-title">
                      {!b.colour && <Star size={12} />}
                      {b.title}
                    </div>
                    {b.heading && b.heading.toLowerCase() !== b.title.toLowerCase() && <div className="bm-sub">§ {b.heading}</div>}
                  </div>
                  {editing === b.id ? (
                    <textarea
                      autoFocus
                      defaultValue={b.note}
                      placeholder={t.notePlaceholder}
                      onBlur={(e) => {
                        setEditing(null);
                        if (e.target.value !== b.note) p.onBookmarkNote(b.id, e.target.value);
                      }}
                    />
                  ) : (
                    <div className={`bm-note ${b.note ? "" : "placeholder"}`} onClick={() => setEditing(b.id)}>
                      {b.note || t.notePlaceholder}
                    </div>
                  )}
                  <div className="bm-date">{b.created}</div>
                  <button className="icon-btn bm-del" title={t.delete} onClick={() => p.onBookmarkDelete(b.id)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          ))}

        {p.tab === "history" &&
          (p.history.length === 0 ? (
            <div className="side-empty">
              <History size={28} />
              <p>{t.noHistory}</p>
            </div>
          ) : (
            <div className="fade-in">
              {p.history.map((q) => (
                <div key={q} className="tree-row" onClick={() => p.onHistory(q)}>
                  <Search size={14} />
                  <span className="name">{q}</span>
                </div>
              ))}
              <button className="link-btn" onClick={p.onClearHistory}>
                {t.clearHistory}
              </button>
            </div>
          ))}
      </div>

      {p.tab === "places" && (
        <div className="side-actions">
          <button onClick={p.onNewPlace}>
            <Plus size={15} /> {t.newPlace}
          </button>
        </div>
      )}
      {(p.tab === "persons" || p.tab === "library") && (
        <div className="side-actions">
          <button onClick={p.onNewPerson}>
            <UserPlus size={15} /> {t.newPerson}
          </button>
          <button onClick={p.onImport} title={t.importHint}>
            <Upload size={15} /> {t.importFiles}
          </button>
        </div>
      )}
    </aside>
  );
}
