import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { open, save } from "@tauri-apps/plugin-dialog";
import {
  ArrowLeft,
  BookDown,
  ClipboardPaste,
  Copy,
  Download,
  Eraser,
  Feather,
  FileDown,
  Flower2,
  GitFork,
  FolderInput,
  FolderOpen,
  Ellipsis,
  GitMerge,
  MessageSquareText,
  Highlighter,
  History,
  UserCheck,
  Link as LinkIcon,
  Link2,
  ListTree,
  LocateFixed,
  ChevronsUp,
  Crown,
  ListX,
  Pencil,
  Quote,
  Scissors,
  Search,
  Settings as Gear,
  Star,
  TextCursorInput,
  TextSearch,
  Trash2,
  Upload,
  UploadCloud,
  UserPlus,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { ContextMenu, MenuItem, MenuState } from "./components/ContextMenu";
import {
  api,
  LibEntry,
  Bookmark,
  DocInfo,
  DocListItem,
  Hit,
  ImportProgress,
  ImportSummary,
  DEITIES,
  isDeity,
  isNamesake,
  isPoet,
  Marks,
  NAMESAKES,
  POETS,
  nextMark,
  Person,
  PersonFields,
  PersonListItem,
  Place,
  Replaced,
  SearchResult,
  SectionText,
  SemanticDone,
  StartupProblem,
  Slimmed,
  VersionsCleared,
  Joined,
  Sort,
  Status,
  Underline,
  TreePlace,
  TreeKind,
  MAIN_TEXT,
} from "./api";
import { dicts, Lang } from "./i18n";
import { buildNameIndex } from "./personLinks";
import { toMark } from "./find";
import type { Term } from "./fold";
import { isBook, SNM, SNM_DIR } from "./songBooks";
import { checkUpdate, Update } from "./update";
import { prefNow, setPref, setPrefsError } from "./prefs";
import { showMarks } from "./marks";
import { stored, usePersisted } from "./persisted";
import { showsResults, useSidePanel } from "./sidePanel";
import { enterGoes } from "./enter";
import { BookDialog, EditDialog, GuruDialog, LinkNameDialog, MoveTextDialog, NameSpot, LinesDialog, RelateDialog, ImportDialog, MergeDialog, PersonDialog, PlaceDialog, TrashDialog, VersionsDialog } from "./components/Dialogs";
import { goToStop, Parikrama } from "./components/Parikrama";
import { PlaceFinds, PlaceRounds } from "./components/PlaceFinds";
import type { ParikramaKey } from "./parikramas";
import { PlaceView } from "./components/PlaceView";
import { Home, RecentDoc } from "./components/Home";
import { EMPTY_FILTERS, Filters, hasFilter, Results } from "./components/Results";
import { Reader, ReaderStyle, ReaderTarget, tidyStyle } from "./components/Reader";
import type { Colour, Mark, PlacedLine } from "./components/reader/SelectBar";
import type { TitleFont } from "./components/Settings";
import { lotusMiniUrl, templeMandalaUrl } from "./components/TempleMandala";
import { PersonView } from "./components/PersonView";
import { DuplicatesDialog } from "./components/Review";
import { Timeline } from "./components/Timeline";
import { Panorama } from "./components/Panorama";
import { TreeView } from "./components/TreeView";
import { Settings, SettingsTab, Theme } from "./components/Settings";
import { convertorState } from "./components/Convertor";
import { noteOpened, Reveal, SideTab, Sidebar } from "./components/Sidebar";
import { Lineage, LineagePlace } from "./components/Lineage";
import { AudioBar, LibFile, PersonLibrary } from "./components/PersonLibrary";
import { Find } from "./components/Find";
import { WebPage } from "./components/WebPage";
import { Rail, railLayout, RailLayout } from "./components/Rail";
import { HariKatha, KathaTab, KathaTabs } from "./components/HariKatha";
import { LectureList, LecturesAt, LecturesHome } from "./components/Lectures";
import { around as neighbours, lecturesOf, looseTexts, READ_PREF, ReadOnes } from "./lectures";
import { ScreenTabs } from "./components/ScreenTabs";
import { Verses } from "./components/Verses";
import { findRef, prepareVerses, useVerses } from "./components/useVerses";
import { listsTexts, ResultTab, tabScope } from "./resultTabs";
import { keyOf, maybeRef, sameVerses, VerseKey, VersesAt } from "./verseRefs";
import { Vamsa, vamsaChart, VamsaPlace } from "./components/Vamsa";
import { Anthology } from "./components/Anthology";
import { Audios } from "./components/Audios";
import { setSongPage } from "./components/SongAudio";
import { Songs, SongsAsk } from "./components/Songs";
import { isAudio } from "./songAudio";
import { Dictionary } from "./components/Dictionary";
import { Gallery } from "./components/Gallery";
import { Harmonist } from "./components/Harmonist";
import type { Openers } from "./components/FoundRow";
import { ThemeAt, Themes } from "./components/Themes";
import { AudiosBar } from "./components/audios/Transport";
import { player as audiosPlayer, setOnStart as setAudiosOnStart } from "./audioPlayer";
import { LotusMandala } from "./components/Logo";
import { Rescue } from "./components/Rescue";
import { StatusBar } from "./components/StatusBar";
import { Topbar } from "./components/Topbar";
import { Calendar } from "./components/Calendar";
import { EpubsContext } from "./components/EpubButton";
import { ask, AskText, askText, Splitter, ViewGuard, setCollectionLabels } from "./components/ui";

const PAGE = 50;

// «Kindle» is the reading style by default (Whisper, 23-11-2026): once, whoever had another one saved moves to it
// (it can be changed back in Settings, and the change is not undone again)
try {
  if (localStorage.getItem("bio.kindleDefault") === null) {
    localStorage.setItem("bio.readerStyle", JSON.stringify("kindle"));
    localStorage.setItem("bio.kindleDefault", "1");
  }
} catch {
  /* storage unavailable */
}
/** panorama.place: open on the map at that place (`n` tells two requests apart); panorama.map: on the map, at no place */
/** Linaje, on the same person or paramparā (opened from the menu, it says a moment later who it shows: that is not a step) */
const sameVamsa = (a?: VamsaPlace, b?: VamsaPlace) => !a || !b || vamsaChart(a) === vamsaChart(b);
/** «Versos», on the same chapter (another verse of it is not a step) */
/** the tab where the results begin, by the screen where the words are typed */
const firstTab = (page: Main["kind"]): ResultTab => (page === "verses" ? "verses" : page === "katha" || page === "lectures" || page === "anthology" || page === "audios" || page === "videos" ? "talks" : "all");
const sameLineage = (a?: LineagePlace, b?: LineagePlace) => !a || !b || (a.pp ?? a.id) === (b.pp ?? b.id);
type Main = { kind: "home" } | { kind: "timeline" } | { kind: "lineage"; focus?: LineagePlace & { n: number } } | { kind: "panorama"; map?: number; place?: { id: number; n: number }; journey?: { id: string; n: number } } | { kind: "place"; id: number } | { kind: "calendar" } | { kind: "vamsa"; focus?: VamsaPlace } | { kind: "anthology" } | { kind: "lectures" } | { kind: "katha" } | { kind: "dictionary" } | { kind: "gallery" } | { kind: "harmonist" } | { kind: "parikrama"; at?: ParikramaKey } | { kind: "themes"; at?: ThemeAt } | { kind: "verses"; at?: VersesAt } | { kind: "audios"; focus?: { rel: string; n: number } } | { kind: "videos"; focus?: { rel: string; n: number } } | { kind: "songs"; by?: SongsAsk } | { kind: "tree"; focus?: { id: number; n: number }; pp?: { id: string; n: number } } | { kind: "doc"; target: ReaderTarget } | { kind: "person"; id: number } | { kind: "library"; id: number; file?: LibFile } | { kind: "find"; words?: { q: string; n: number } } | { kind: "web"; url: string; title: string };

type Dialog =
  | { kind: "settings"; tab: SettingsTab }
  | { kind: "edit"; doc: DocInfo; section: SectionText }
  | { kind: "trash"; doc: DocInfo }
  | { kind: "book"; id: number; out: boolean }
  | { kind: "import"; paths: string[]; person?: { id: number; name: string } }
  | { kind: "person"; person: Person | null; prefill?: Partial<PersonFields>; from?: { docId: number; fragment: string; source: string } }
  | { kind: "place"; place: Place | null }
  | { kind: "merge"; person: Person; suggested: number[] }
  | { kind: "versions"; what: "doc" | "person" | "place"; target: number; label: string }
  | { kind: "duplicates" }
  | { kind: "guru"; person: Person }
  | { kind: "relate"; id: number; place: NonNullable<TreePlace>; as?: TreeKind }
  | { kind: "lines"; id: number; guru?: number }
  | { kind: "moveText"; docId: number; fragment: string; from: string }
  | { kind: "linkName"; spot: NameSpot; create: boolean }
  | null;

export default function App() {
  const [lang, setLang] = usePersisted<Lang>("language", "es");
  const [theme, setTheme] = usePersisted<Theme>("theme", "system");
  // the marks of Sanskrit on the screen (28-12-2026, Whisper: «Kṛṣṇa» or «Krsna»); the texts are never changed (marks.ts)
  const [withMarks, setWithMarks] = usePersisted("letterMarks", true);
  useEffect(() => void showMarks(withMarks), [withMarks]);
  // 0.11.3: only the Windows 11 style is left (Whisper: "VS Code" and "Classic" out)
  const skin = "fluent";
  const [savedStyle, setReaderStyle] = usePersisted<string>("readerStyle", "kindle");
  const readerStyle: ReaderStyle = tidyStyle(savedStyle);
  const [fontSize, setFontSize] = usePersisted("fontSize", 18);
  // the lotus decorations in the corners (15-11-2026); Ajustes › General can turn them off
  const [lotus, setLotus] = usePersisted("lotus", true);
  // the font of the record names (15-11-2026): normal, calligraphy (Great Vibes) or classic (Cormorant Garamond italic)
  const [titleFont, setTitleFont] = usePersisted<TitleFont>("titleFont", "normal");
  // the portraits in the lotus of a temple floor or plain (Whisper, 18-11-2026)
  const [lotusPortrait, setLotusPortrait] = usePersisted<boolean>("lotusPortrait", true);
  // the bar of buttons on the left or in one row on top (Whisper, 17-11-2026)
  const [barTop, setBarTop] = usePersisted<boolean>("barTop", false);
  const [railSaved, setRailSaved] = usePersisted<RailLayout | null>("railZones", null);
  const railLay = useMemo(() => railLayout(railSaved), [railSaved]);
  // the parts of Hari-kathā are in the bar beside it: its row of tabs is only for those who hid one there
  const kathaInBar = ["lectures", "anthology", "audios", "songs"].every((k) => railLay.place[k] !== "hidden");
  const [titlesOnly, setTitlesOnly] = usePersisted("titlesOnly", false);
  // search by meaning (EmbeddingGemma); starts off each time
  const [meaning, setMeaning] = useState(false);
  const [semProgress, setSemProgress] = useState<[number, number] | null>(null);
  const [prefix, setPrefix] = usePersisted("prefix", false);
  const [sort, setSort] = usePersisted<Sort>("sort", "relevance");
  const [history, setHistory] = usePersisted<string[]>("history", []);
  const [recent, setRecent] = usePersisted<RecentDoc[]>("recent", []);
  const [sideTab, setSideTab] = usePersisted<SideTab>("sideTab", "persons");
  // «Books» is no longer a panel of its own (17-11-2026): the books are in the Library
  useEffect(() => {
    // nor the written lectures (27-12-2026): they have their page (Lectures.tsx)
    if (sideTab === "books" || (sideTab as string) === "lectures") setSideTab("library");
  }, [sideTab]); // eslint-disable-line react-hooks/exhaustive-deps
  const [sideW, setSideW] = usePersisted("sideW", 280);
  const [resW, setResW] = usePersisted("resW", 430);
  const [sideOpen, setSideOpen] = usePersisted("sideOpen", true);
  // pinned (15-11-2026, Whisper): opening a record does not fold the list away
  const [sidePinned, setSidePinned] = usePersisted("sidePinned", false);
  const t = dicts[lang];
  // the collections' names on screen in this language (CollectionChip, the search's chips)
  setCollectionLabels({ "Lectures Gurudeva": t.lecturesGurudeva, Anthology: t.anthology, [MAIN_TEXT]: t.mainText, "Mis textos": t.myTexts, Libros: t.books, Versos: t.verses, Fichas: t.railRecords });

  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  // one search box for everything (25-12-2026): what of all it finds is seen
  const [resTab, setResTab] = useState<ResultTab>("all");
  const [result, setResult] = useState<SearchResult | null>(null);
  const [hits, setHits] = useState<Hit[]>([]);
  const [generation, setGeneration] = useState(0);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(-1);
  const [main, setMain] = useState<Main>({ kind: "home" });
  const [status, setStatus] = useState<Status | null>(null);
  const [homeFacets, setHomeFacets] = useState<SearchResult["facets"]>([]);
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const [docs, setDocs] = useState<DocListItem[]>([]);
  const collections = useMemo(
    () => [...new Set(docs.map((d) => d.dir.split("/")[0]))].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" })),
    [docs],
  );
  const [persons, setPersons] = useState<PersonListItem[]>([]);
  const [places, setPlaces] = useState<Place[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [dialog, setDialog] = useState<Dialog>(null);
  const placed = dialog?.kind === "book" ? docs.find((d) => d.id === dialog.id) : undefined;
  // a record or text opened from Settings: the tab to come back to
  const [backTo, setBackTo] = useState<SettingsTab | null>(null);
  const [dragging, setDragging] = useState(false);
  const [toast, setToast] = useState<{ msg: string; id: number; undo?: () => void } | null>(null);
  // the records with a library (a folder of the PC), and the audio of one playing at the bottom
  const [libIds, setLibIds] = useState<number[]>([]);
  // the books each record has in the app: the texts of «Libros/<its name>» (23-11-2026: a Library for every record with books,
  // with or without a folder on the PC). Nārāyaṇa Mahārāja's two folders are kept under his record.
  const booksByPerson = useMemo(() => {
    const dirOf = new Map<string, number>();
    for (const p of persons) dirOf.set("Libros/" + p.name, p.id);
    dirOf.set(SNM_DIR, SNM);
    dirOf.set(`${SNM_DIR} · español`, SNM);
    const m = new Map<number, { id: number; title: string }[]>();
    for (const d of docs) {
      const pid = dirOf.get(d.dir);
      if (pid !== undefined) (m.get(pid) ?? m.set(pid, []).get(pid)!).push({ id: d.id, title: d.title });
    }
    for (const l of m.values()) l.sort((x, y) => x.title.localeCompare(y.title));
    return m;
  }, [persons, docs]);
  useEffect(() => void api.libraryIds().then(setLibIds, () => {}), []);
  const [player, setPlayer] = useState<{ id: number; list: LibEntry[]; index: number } | null>(null);
  // «Audios» and a record's library do not play at the same time
  useEffect(() => {
    setAudiosOnStart(() => setPlayer(null));
    return () => setAudiosOnStart(null);
  }, []);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [readerDoc, setReaderDoc] = useState<DocInfo | null>(null);
  const [dataTick, setDataTick] = useState(0);
  const [resultsOpen, setResultsOpen] = useState(false);
  const [personTag, setPersonTag] = useState<string | null>(null);
  // colours given with a double click in the tree (kept in the database)
  const [marks, setMarks] = useState<Marks>({});
  useEffect(() => void api.treeMarks().then(setMarks, () => {}), []);
  const cycleMark = (id: number) =>
    setMarks((m) => {
      const next = { ...m };
      const c = nextMark(m[id]);
      if (c) next[id] = c;
      else delete next[id];
      api.setTreeMarks(next).catch((e) => showToast(String(e)));
      return next;
    });
  // a record and all its gurus up to the first one, in its colour (green if it has none)
  const markLine = (id: number) =>
    setMarks((m) => {
      const next = { ...m };
      const colour = m[id] ?? "green";
      const byId = new Map(persons.map((p) => [p.id, p]));
      for (let x: number | null | undefined = id, n = 0; x != null && n < 200; x = byId.get(x)?.tree?.parent, n++) next[x] = colour;
      api.setTreeMarks(next).catch((e) => showToast(String(e)));
      return next;
    });
  const [update, setUpdate] = useState<Update | null>(null);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const openKatha = (kind: KathaTab) => setMain({ kind });
  // the written lectures one after another, and their list beside the one that is read (Lectures.tsx)
  const lectures = useMemo(() => lecturesOf(docs), [docs]);
  const looseLectures = useMemo(() => looseTexts(docs), [docs]);
  const lectureIds = useRef(new Set<number>());
  lectureIds.current = useMemo(() => new Set([...lectures, ...looseLectures].map((l) => l.id)), [lectures, looseLectures]);
  const [lecList, setLecList] = usePersisted("lecList", true);
  const [lecW, setLecW] = usePersisted("lecW", 330);
  const [lecAt, setLecAt] = useState<LecturesAt>();
  const lectureRead = (id: number) => {
    const read = prefNow<ReadOnes>(READ_PREF, {});
    if (!read[id]) setPref(READ_PREF, { ...read, [id]: Date.now() });
  };
  const revealIn = (kind: Reveal["kind"], id: number) => {
    sideByHand();
    setSideOpen(true);
    setReveal({ kind, id, n: Date.now() });
  };
  // a new version on GitHub? (at most once a day)
  useEffect(() => {
    const day = new Date().toISOString().slice(0, 10);
    if (stored("updateChecked", "") === day) return;
    const h = window.setTimeout(
      () =>
        checkUpdate()
          .then((u) => {
            localStorage.setItem("bio.updateChecked", JSON.stringify(day));
            setUpdate(u);
          })
          .catch(() => {}),
      8000,
    );
    return () => window.clearTimeout(h);
  }, []);
  // the base of verses, if there is none (the first time, or after an update that makes it in another way)
  useEffect(() => {
    const h = window.setTimeout(() => void prepareVerses().catch(() => {}), 4000);
    return () => window.clearTimeout(h);
  }, []);
  const searchRef = useRef<HTMLInputElement>(null);
  const reqId = useRef(0);

  const target = main.kind === "doc" ? main.target : null;
  const personId = main.kind === "person" ? main.id : null;
  const readingId = target?.docId;
  useEffect(() => {
    if (readingId !== undefined) noteOpened(readingId);
  }, [readingId]);
  // names of the records, linked wherever a text mentions them
  const nameIndex = useMemo(() => buildNameIndex(persons), [persons]);

  // ---- back / forward, like a browser. Every change of `main` is a step;
  // a text is remembered at the section that was being read.
  const backStack = useRef<Main[]>([]);
  const fwdStack = useRef<Main[]>([]);
  const prevMain = useRef<Main>(main);
  const travelling = useRef(false);
  const readingAt = useRef(new Map<number, { ordinal: number; c: number }>()); // docId → the part and the letter being read
  const [, setNavTick] = useState(0);
  const samePlace = (a: Main, b: Main) =>
    a.kind === b.kind &&
    (a.kind === "person" || a.kind === "place" || a.kind === "library"
      ? a.id === (b as typeof a).id
      : a.kind === "doc"
        ? a.target.docId === (b as typeof a).target.docId
        : a.kind === "web"
          ? a.url === (b as typeof a).url
          : a.kind === "lineage"
            ? sameLineage(a.focus, (b as typeof a).focus)
            : a.kind === "vamsa"
              ? sameVamsa(a.focus, (b as typeof a).focus)
              : a.kind === "verses"
                ? sameVerses(a.at, (b as typeof a).at)
                : a.kind === "parikrama"
                  ? a.at === (b as typeof a).at
                  : a.kind === "themes"
                    ? a.at?.theme === (b as typeof a).at?.theme
                    : true);
  const withPosition = (m: Main): Main =>
    m.kind === "doc" ? { ...m, target: { ...m.target, ...readingAt.current.get(m.target.docId), line: undefined, resume: false } } : m;
  useEffect(() => {
    const prev = prevMain.current;
    prevMain.current = main;
    if (travelling.current) {
      travelling.current = false;
      return;
    }
    if (samePlace(prev, main)) return;
    backStack.current = [...backStack.current, withPosition(prev)].slice(-60);
    fwdStack.current = [];
    setNavTick((n) => n + 1);
  }, [main]);
  // the page is still there (what has been deleted since is passed over: it would open empty)
  const stillThere = useRef<(m: Main) => boolean>(() => true);
  stillThere.current = (m) =>
    m.kind === "person" || m.kind === "library"
      ? !persons.length || persons.some((p) => p.id === m.id)
      : m.kind === "place"
        ? !places.length || places.some((p) => p.id === m.id)
        : m.kind !== "doc" || !docs.length || docs.some((d) => d.id === m.target.docId);
  // `over`: the places passed over (they are still there to go forward to)
  const travel = useCallback((dir: "back" | "fwd", over?: (m: Main) => boolean) => {
    const from = dir === "back" ? backStack : fwdStack;
    const to = dir === "back" ? fwdStack : backStack;
    const passed: Main[] = [];
    for (let last; (last = from.current[from.current.length - 1]); from.current = from.current.slice(0, -1)) {
      if (!stillThere.current(last)) continue;
      if (!over?.(last)) break;
      passed.push(last);
    }
    const m = from.current[from.current.length - 1];
    if (!m) {
      from.current = passed.reverse();
      return setNavTick((n) => n + 1);
    }
    from.current = from.current.slice(0, -1);
    to.current = [...to.current, withPosition(prevMain.current), ...passed];
    travelling.current = true;
    setMain(m.kind === "doc" ? { ...m, target: { ...m.target, nonce: Date.now() } } : m);
    setNavTick((n) => n + 1);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        e.preventDefault();
        travel(e.key === "ArrowLeft" ? "back" : "fwd");
      }
    };
    // the mouse's side buttons
    const onMouse = (e: MouseEvent) => {
      if (e.button === 3 || e.button === 4) {
        e.preventDefault();
        travel(e.button === 3 ? "back" : "fwd");
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mouseup", onMouse);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mouseup", onMouse);
    };
  }, [travel]);

  // The results pane follows the search: it opens when there is a query or a
  // filter and closes when both are cleared. The toolbar button / Ctrl+J
  // override it at any time. (A folder or a filter pressed opens it again if a screen had closed it.)
  const hasQuery = !!query.trim();
  const wantResults = hasQuery || hasFilter(filters);
  useEffect(() => setResultsOpen(wantResults), [wantResults, filters]);
  // the tabs are for words looked for in the whole library, not in a folder, a record or a text
  const everywhere = hasQuery && !filters.scope && !filters.doc && !filters.person;
  useEffect(() => {
    if (hasQuery) setResTab(firstTab(prevMain.current.kind));
  }, [hasQuery]);
  const verses = useVerses(everywhere ? query : "", docs);
  // the texts asked for: those of the tab (the tabs without texts keep those of «Todo»: the counts come with them)
  const textTab = resTab === "talks" || resTab === "texts" ? resTab : "all";
  const onlyRecords = everywhere && resTab === "persons";

  // `undo`: with a button that undoes it, and longer to have time to press it
  const showToast = useCallback((msg: string, undo?: () => void) => {
    const id = Date.now();
    setToast({ msg, id, undo });
    window.setTimeout(() => setToast((m) => (m?.id === id ? null : m)), undo ? 12000 : 5200);
  }, []);
  const fail = useCallback((e: unknown) => showToast(String(e)), [showToast]);

  // the books that have an EPUB, to open it from any list (read when the window is quiet: nothing waits for it)
  const [epubsOf, setEpubsOf] = useState<ReadonlyMap<number, boolean>>(new Map());
  useEffect(() => {
    if (!docs.length) return;
    const h = window.setTimeout(() => api.listEpubs().then((l) => setEpubsOf(new Map(l.map((e) => [e.id, e.same]))), () => {}), 1200);
    return () => window.clearTimeout(h);
  }, [docs]);
  const epubs = useMemo(
    () => ({ of: epubsOf, open: (id: number) => (showToast(t.epubOpening), void api.openEpub(id).catch(fail)) }),
    [epubsOf, showToast, fail, t],
  );
  useEffect(() => setPrefsError(fail), [fail]);

  // ---- theme
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "system") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", theme);
    root.dataset.skin = skin;
    root.lang = lang;
  }, [theme, skin, lang]);
  useEffect(() => {
    document.documentElement.classList.toggle("lotus", lotus);
  }, [lotus]);
  useEffect(() => {
    document.documentElement.dataset.titleFont = titleFont;
  }, [titleFont]);
  useEffect(() => {
    const r = document.documentElement;
    if (lotusPortrait) {
      r.style.setProperty("--temple-frame", templeMandalaUrl(1, true));
      r.style.setProperty("--lotus-mini", lotusMiniUrl());
      r.dataset.portrait = "lotus";
    } else delete r.dataset.portrait;
  }, [lotusPortrait]);
  useEffect(() => {
    if (barTop) document.documentElement.dataset.rail = "top";
    else delete document.documentElement.dataset.rail;
  }, [barTop]);
  const [systemDark, setSystemDark] = useState(() => window.matchMedia("(prefers-color-scheme: dark)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const on = () => setSystemDark(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const isDark = theme === "dark" || (theme === "system" && systemDark);

  // ---- splash (index.html): fade out once the first data is in, or after 3 s
  useEffect(() => {
    const hide = () => {
      const s = document.getElementById("splash");
      if (!s || s.classList.contains("hide")) return;
      s.classList.add("hide");
      window.setTimeout(() => s.remove(), 400);
    };
    if (status) hide();
    const h = window.setTimeout(hide, 3000);
    return () => window.clearTimeout(h);
  }, [status]);

  // ---- data refresh
  // the database could not be opened when the program started (any other error is only told)
  const [fatal, setFatal] = useState<StartupProblem | null>(null);
  const refreshStatus = useCallback(
    () =>
      api
        .status()
        .then((s) => (setStatus(s), s))
        .catch(async (e) => {
          const problem = await api.startupProblem().catch(() => null);
          if (problem) setFatal(problem);
          else fail(e);
          document.getElementById("splash")?.remove();
          return null;
        }),
    [fail],
  );
  const refreshAll = useCallback(() => {
    refreshStatus();
    api.listDocs().then(setDocs).catch(() => {});
    api.listPersons().then(setPersons).catch(() => {});
    api.listPlaces().then(setPlaces).catch(() => {});
    api.listBookmarks().then(setBookmarks).catch(() => {});
    api
      .search({ query: "", titlesOnly: false, prefix: false, sort: "relevance", collections: [], dir: null, docId: null, personId: null, offset: 0, limit: 1 })
      .then((r) => setHomeFacets(r.facets))
      .catch(() => {});
    setDataTick((n) => n + 1);
  }, [refreshStatus]);

  useEffect(() => {
    refreshAll();
    let lastRefresh = 0;
    const unsubs = [
      listen<ImportProgress>("import-progress", (e) => {
        setProgress(e.payload);
        // show what is already in while a long import goes on
        if (e.payload.phase === "import" && Date.now() - lastRefresh > 4000) {
          lastRefresh = Date.now();
          refreshAll();
        }
      }),
      listen<ImportSummary>("import-done", (e) => {
        const s = e.payload;
        const d = dicts[stored<Lang>("language", "es")];
        if (s.added + s.duplicates + s.failed.length === 0) showToast(d.searchReady);
        else showToast(d.importDone(s.added, s.duplicates, s.persons, s.millis / 1000) + (s.failed.length ? ` · ${d.importFailed(s.failed.length)}` : ""));
      }),
      listen<string>("import-error", (e) => showToast(`Error: ${e.payload}`)),
      listen<Replaced>("replace-done", (e) => {
        const r = e.payload;
        showToast(dicts[stored<Lang>("language", "es")].replaceDone(r.total, r.texts, r.titles, r.persons));
      }),
      listen<Joined>("join-done", (e) => {
        const j = e.payload;
        showToast(dicts[stored<Lang>("language", "es")].joinDone(j.persons, j.docs, j.repeated));
        setPersonReload((n) => n + 1);
      }),
      listen<VersionsCleared>("versions-cleared", (e) =>
        showToast(dicts[stored<Lang>("language", "es")].versionsCleared(e.payload.count, e.payload.before, e.payload.after)),
      ),
      listen<Slimmed>("slim-done", (e) => showToast(dicts[stored<Lang>("language", "es")].slimDone(e.payload.before, e.payload.after))),
      listen<[number, number]>("semantic-progress", (e) => setSemProgress(e.payload)),
      listen<SemanticDone>("semantic-done", (e) => {
        setSemProgress(null);
        if (e.payload.added && !e.payload.stopped) showToast(dicts[stored<Lang>("language", "es")].meaningDone(e.payload.added));
      }),
      listen<string>("semantic-error", (e) => {
        setSemProgress(null);
        showToast(e.payload);
      }),
      listen<[number, number, string]>("export-done", (e) => {
        const d = dicts[stored<Lang>("language", "es")];
        showToast(d.exportDone(e.payload[0], e.payload[1]));
        api.openExternal(e.payload[2]).catch(() => {});
      }),
      listen<string>("backup-done", () => showToast(dicts[stored<Lang>("language", "es")].backupAutoDone)),
      listen<number>("copies-tidied", (e) => e.payload > 1 && showToast(dicts[stored<Lang>("language", "es")].copiesTidied(e.payload))),
      listen("busy-end", () => {
        setProgress(null);
        refreshAll();
      }),
      getCurrentWebview().onDragDropEvent((e) => {
        const p = e.payload;
        if (convertorState.active) return setDragging(false); // Ajustes › Convertor PDF takes the dropped file
        if (p.type === "enter" || p.type === "over") setDragging(true);
        else if (p.type === "leave") setDragging(false);
        else if (p.type === "drop") {
          setDragging(false);
          const ics = p.paths.filter((x) => x.toLowerCase().endsWith(".ics"));
          // a calendar file is the user's Vaiṣṇava calendar, not a text
          if (ics.length)
            api.importCalendar(ics[0]).then(
              (n) => (showToast(dicts[stored<Lang>("language", "es")].calendarDone(n)), refreshAll()),
              (err) => showToast(String(err)),
            );
          // recordings dropped on «Canciones» are new songs
          else if (prevMain.current.kind === "songs" && p.paths.some(isAudio)) setMain({ kind: "songs", by: { files: p.paths.filter(isAudio), n: Date.now() } });
          else if (p.paths.length) setDialog({ kind: "import", paths: p.paths });
        }
      }),
    ];
    return () => unsubs.forEach((u) => u.then((f) => f()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- search (debounced, newest request wins)
  /** the words the results on screen are of */
  const resultOf = useRef("");
  const enterWaits = useRef<string | null>(null);
  const runSearch = useCallback(
    async (offset: number) => {
      const id = ++reqId.current;
      setLoading(true);
      try {
        // (the records are always looked for by the words)
        const r = await (meaning && query.trim() && !onlyRecords ? api.semanticSearch : api.search)({
          query,
          titlesOnly: titlesOnly && !onlyRecords,
          prefix,
          sort,
          collections: filters.collections,
          dir: filters.scope?.dir ?? null,
          docId: filters.doc?.id ?? null,
          personId: filters.person?.id ?? null,
          paramparaOnly: filters.paramparaOnly,
          kinds: filters.kinds,
          ...(everywhere ? tabScope(textTab, filters.collections) : {}),
          offset,
          limit: PAGE,
        });
        if (id !== reqId.current) return;
        setResult(r);
        resultOf.current = query;
        if (offset === 0) {
          // Enter was pressed before the answer came
          if (enterWaits.current === query) openFirstNow.current(r);
          enterWaits.current = null;
          setHits(r.hits);
          setSelected(-1);
          setGeneration((g) => g + 1);
        } else setHits((h) => [...h, ...r.hits]);
      } catch (e) {
        if (id === reqId.current) showToast(String(e));
      } finally {
        if (id === reqId.current) setLoading(false);
      }
    },
    [query, titlesOnly, prefix, sort, filters, showToast, meaning, everywhere, textTab, onlyRecords],
  );

  useEffect(() => {
    // asking the model takes longer: wait until the typing stops
    const h = window.setTimeout(() => runSearch(0), query ? (meaning ? 600 : 160) : 0);
    return () => window.clearTimeout(h);
  }, [runSearch, dataTick, query, meaning]);

  const remember = useCallback(() => {
    const q = query.trim();
    if (q) setHistory((h) => [q, ...h.filter((x) => x !== q)].slice(0, 40));
  }, [query, setHistory]);

  /** what is marked in a text that is opened from the results (a title is not looked for inside; nor is a question, by its meaning) */
  const marksOf = useCallback(
    (r: SearchResult) => (!query.trim() || titlesOnly ? [] : meaning ? r.terms : toMark(query, r.terms)),
    [query, titlesOnly, meaning],
  );
  const openHit = useCallback(
    (i: number) => {
      const h = hits[i];
      if (!h) return;
      setSelected(i);
      remember();
      setMain({ kind: "doc", target: { docId: h.docId, ordinal: h.ordinal, terms: result ? marksOf(result) : [], nonce: Date.now() } });
    },
    [hits, result, remember, marksOf],
  );

  // `terms`: words to light and go to (a verse opened from «Vaṁśa»: «SB 1.9.13»). Without a part: where it was left.
  const openDoc = useCallback((docId: number, ordinal?: number, terms: Term[] = []) => {
    setMain({ kind: "doc", target: { docId, ordinal: ordinal ?? 0, terms, resume: ordinal === undefined && !terms.length, nonce: Date.now() } });
  }, []);
  // a verse: on its page of «Versos»
  const openVerse = useCallback(
    (one: VerseKey) => {
      remember();
      setMain({ kind: "verses", at: { one } });
    },
    [remember],
  );
  // a bookmark: the very words it was put on
  const openBookmark = useCallback((b: Bookmark) => {
    if (b.docId === null) return;
    setMain({ kind: "doc", target: { docId: b.docId, ordinal: b.ordinal, terms: [], line: b.quote ? { quote: b.quote, nth: b.nth } : undefined, nonce: Date.now() } });
  }, []);
  const { fold: foldSide, byHand: sideByHand, whole } = useSidePanel({
    page: main.kind,
    side: sideOpen,
    setSide: setSideOpen,
    pinned: sidePinned,
    results: resultsOpen,
    setResults: setResultsOpen,
  });
  const openPerson = useCallback(
    (id: number) => {
      // (also from a record to another: the list gives way)
      foldSide();
      setMain({ kind: "person", id });
    },
    [foldSide],
  );
  /** «Back» in a lecture: to where the first one was opened from, however many were read since; if from nowhere, to their page */
  const leaveLectures = () => {
    const isLecture = (m: Main) => m.kind === "doc" && lectureIds.current.has(m.target.docId);
    if (backStack.current.some((m) => !isLecture(m) && stillThere.current(m))) travel("back", isLecture);
    else setMain({ kind: "lectures" });
  };
  /** a list of the panel on the left, opened by hand */
  const openSide = useCallback(
    (tab: SideTab) => {
      sideByHand();
      setSideTab(tab);
      setSideOpen(true);
    },
    [sideByHand, setSideTab, setSideOpen],
  );
  // the Tīrthas: their list and the map
  const openTirthas = useCallback(() => {
    openSide("places");
    sideByHand("panorama");
    setMain({ kind: "panorama", map: Date.now() });
  }, [openSide, sideByHand]);
  // one of their list: the map with its point, and all that is known of it beside (31-12-2026, Whisper: before, its page and then «See on the map»)
  const tirthaOnMap = useCallback((id: number) => setMain({ kind: "panorama", map: Date.now(), place: { id, n: Date.now() } }), []);
  const [mapTirtha, setMapTirtha] = useState<number | null>(null);
  // «Advanced search», with the words typed on top (without them, as it was left)
  const openFind = useCallback(
    (q: string) => {
      whole();
      setMain({ kind: "find", words: q.trim() ? { q: q.trim(), n: Date.now() } : undefined });
    },
    [whole],
  );
  // a web link of a record, inside the window (WebPage.tsx)
  const openWeb = useCallback((url: string, title: string) => setMain({ kind: "web", url, title }), []);
  useEffect(() => setSongPage(openWeb), [openWeb]);
  const toggleSide = useCallback(() => {
    sideByHand();
    setSideOpen((o) => !o);
  }, [sideByHand, setSideOpen]);

  // «Recently opened» forgets the texts and records that are no longer there (merged, split, emptied
  // from the bin): they would only give «Query returned no rows»
  useEffect(() => {
    if (!docs.length || !persons.length) return;
    const texts = new Set(docs.map((d) => d.id));
    const people = new Set(persons.map((x) => x.id));
    const there = (x: RecentDoc) => (x.personId ? people.has(x.personId) : !!x.docId && texts.has(x.docId));
    setRecent((r) => (r.every(there) ? r : r.filter(there)));
  }, [docs, persons, setRecent]);
  const personName = personId === null ? undefined : persons.find((x) => x.id === personId)?.name;
  useEffect(() => {
    if (personId === null || !personName) return;
    setRecent((r) => [{ personId, title: personName, collection: "" }, ...r.filter((x) => x.personId !== personId)].slice(0, 20));
  }, [personId, personName, setRecent]);

  const onDocLoaded = useCallback(
    (d: DocInfo) => {
      setReaderDoc(d);
      setRecent((r) => [{ docId: d.id, title: d.title, collection: d.collection }, ...r.filter((x) => x.docId !== d.id)].slice(0, 20));
    },
    [setRecent],
  );

  // ---- keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName ?? "");
      if ((e.ctrlKey && (e.key === "k" || e.key === "f")) || (e.key === "/" && !typing)) {
        e.preventDefault();
        // («Advanced search» has its own box)
        const own = document.querySelector<HTMLInputElement>("input[data-find]") ?? searchRef.current;
        own?.focus();
        own?.select();
      } else if (e.ctrlKey && e.key === "b") {
        e.preventDefault();
        toggleSide();
      } else if (e.ctrlKey && e.key === "j") {
        e.preventDefault();
        setResultsOpen((o) => !o);
      } else if (e.key.toLowerCase() === "d" && !e.ctrlKey && !e.altKey && !e.metaKey && !e.repeat && !typing && !document.querySelector(".modal-backdrop, .ctx-menu")) {
        setWithMarks((m) => !m);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleSide, setWithMarks]);

  const openFirst = (r: SearchResult) => {
    const to = enterGoes(r);
    if (!to) return;
    if ("person" in to) {
      remember();
      openPerson(to.person);
    } else if (r === result) openHit(0);
    else {
      const h = r.hits[0];
      remember();
      setMain({ kind: "doc", target: { docId: h.docId, ordinal: h.ordinal, terms: marksOf(r), nonce: Date.now() } });
    }
  };
  const openFirstNow = useRef(openFirst);
  openFirstNow.current = openFirst;

  /** Enter: a reference opens its verse or its chapter; in the tabs without texts, the first of them */
  const enterElsewhere = async (): Promise<boolean> => {
    if (!everywhere) return false;
    const ref = await findRef(query, docs);
    if (ref?.page) {
      remember();
      setMain({ kind: "verses", at: ref.page });
      return true;
    }
    const v = ref?.list[0] ?? (resTab === "verses" ? verses.list[0] : undefined);
    const at = v && keyOf(v);
    if (at) openVerse(at);
    return !!v || (resTab === "verses" && verses.busy);
  };
  const enterWords = () => {
    // (what is on screen may still be of the words before: then it opens when the answer comes)
    if (!result || resultOf.current !== query) enterWaits.current = query;
    else if (selected >= 0) openHit(selected);
    else openFirst(result);
  };
  const enterWordsNow = useRef(enterWords);
  enterWordsNow.current = enterWords;
  const onSearchKey = (e: React.KeyboardEvent) => {
    const withTexts = !everywhere || listsTexts(resTab);
    if (e.key === "ArrowDown" && withTexts) {
      e.preventDefault();
      openHit(Math.min(hits.length - 1, selected + 1));
    } else if (e.key === "ArrowUp" && withTexts) {
      e.preventDefault();
      openHit(Math.max(0, selected - 1));
    } else if (e.key === "Enter" && (selected < 0 || !withTexts) && everywhere && (resTab === "verses" || maybeRef(query))) {
      enterElsewhere().then((done) => done || enterWordsNow.current(), fail);
    } else if (e.key === "Enter") enterWords();
    else if (e.key === "Escape") setQuery("");
  };

  // ---- actions
  const readBookmarks = () => api.listBookmarks().then(setBookmarks);
  const onBookmark = async (docId: number, ordinal: number, line?: Underline) => {
    try {
      await api.addBookmark(docId, ordinal, "", line);
      await readBookmarks();
      showToast(t.bookmarkAdded);
    } catch (e) {
      fail(e);
    }
  };
  /** underlines what is selected in the reader (one line for each part of the text it is in); the number of the first */
  const underline = async (docId: number, marks: Mark[], colour: Colour): Promise<number | null> => {
    try {
      let first: number | null = null;
      for (const m of marks) {
        if (m.id !== null) await api.updateBookmark(m.id, m.note, colour);
        const id = m.id ?? (await api.addBookmark(docId, m.ordinal, m.note, { quote: m.quote, nth: m.nth, colour }));
        for (const g of m.gone) await api.deleteBookmark(g);
        first ??= id;
      }
      await readBookmarks();
      return first;
    } catch (e) {
      fail(e);
      return null;
    }
  };
  /** takes away what is underlined (it can be undone: with their notes) */
  const unline = async (docId: number, lines: PlacedLine[]) => {
    for (const l of lines) await api.deleteBookmark(l.id);
    await readBookmarks();
    const back = async () => {
      for (const l of lines) await api.addBookmark(docId, l.ordinal, l.note, { quote: l.quote, nth: l.nth, colour: l.colour });
      await readBookmarks();
    };
    showToast(t.rd.unlined, () => void back().catch(fail));
  };

  const pickImport = async (person?: { id: number; name: string }) => {
    const files = await open({
      multiple: true,
      filters: [{ name: "Documentos (md, txt, pdf, docx, doc, html)", extensions: ["md", "markdown", "txt", "pdf", "docx", "doc", "html", "htm"] }],
    });
    const paths = Array.isArray(files) ? files : typeof files === "string" ? [files] : [];
    if (paths.length) setDialog({ kind: "import", paths, person });
  };
  const pickImportFolder = async () => {
    const dir = await open({ directory: true });
    if (typeof dir === "string") setDialog({ kind: "import", paths: [dir] });
  };

  const importDefaults = async () => {
    try {
      const list = await api.defaultSources();
      await api.importSources({ sources: list.filter((s) => s.exists), personPerFile: false, personId: null });
      showToast(t.importStarted);
      refreshStatus();
    } catch (e) {
      fail(e);
    }
  };

  const saveOriginal = async (doc: DocInfo) => {
    if (!doc.original) return;
    const ext = doc.original.split(".").pop() ?? "pdf";
    const path = await save({ defaultPath: doc.original, filters: [{ name: ext.toUpperCase(), extensions: [ext] }] });
    if (path) api.saveOriginal(doc.id, path).then(() => showToast(t.exported), fail);
  };
  const exportDoc = async (doc: DocInfo) => {
    const path = await save({ defaultPath: `${doc.title.replace(/[\\/:*?"<>|]/g, "-")}.md`, filters: [{ name: "Markdown", extensions: ["md"] }] });
    if (path) api.exportDoc(doc.id, path).then(() => showToast(t.exported), fail);
  };

  const editSectionOf = (docId: number, ordinal: number) =>
    api
      .getDoc(docId)
      .then(async ({ doc }) => {
        const [section] = await api.getSections(docId, ordinal, ordinal);
        if (section) setDialog({ kind: "edit", doc, section });
      })
      .catch(fail);

  const addTextFor = async (p: Person) => {
    try {
      const id = await api.createDoc(p.id, t.newTextTitle(p.name), "Mis textos");
      refreshAll();
      openDoc(id);
      editSectionOf(id, 0);
    } catch (e) {
      fail(e);
    }
  };

  const withPerson = (id: number, f: (p: Person) => unknown) => () => api.getPerson(id).then(f).catch(fail);
  const deletePerson = async (p: Person) => {
    if (!(await ask(t.deletePersonConfirm(p.name)))) return;
    api
      .deletePerson(p.id)
      .then(() => {
        showToast(t.personDeleted, () => api.restorePerson(p.id).then(() => (openPerson(p.id), refreshAll()), fail));
        setMain({ kind: "home" });
        refreshAll();
      })
      .catch(fail);
  };
  const openPlace = useCallback((id: number) => setMain({ kind: "place", id }), []);
  const deletePlace = async (pl: Place) => {
    if (!(await ask(t.deletePlaceAsk(pl.name)))) return;
    api
      .deletePlace(pl.id)
      .then(() => {
        // (its last version is the place as it was)
        const back = async () => {
          const [last] = await api.listVersions("place", pl.id);
          if (last) await api.restoreVersion(last.id);
          setPlaces(await api.listPlaces());
          openPlace(pl.id);
        };
        showToast(t.placeDeleted, () => void back().catch(fail));
        setMain({ kind: "home" });
        refreshAll();
      })
      .catch(fail);
  };
  const movePerson = (id: number, place: TreePlace, as?: TreeKind) => {
    // under another guru, or into / out of a folder (pārṣadas, śikṣā) of the same one:
    // ask how they are related, and write it in both records
    const now = persons.find((p) => p.id === id)?.tree;
    const otherKind = !!as && !!now && as !== now.kind;
    if (place && place.parent != null && (!now || now.parent !== place.parent || otherKind)) return setDialog({ kind: "relate", id, place, as });
    // out of the tree, or to its first level: the records may forget that guru too
    const guru = now?.parent != null && place?.parent == null ? persons.find((p) => p.id === now.parent) : undefined;
    const name = persons.find((p) => p.id === id)?.name ?? "";
    return api
      .movePerson(id, place)
      .then(async () => {
        if (guru && now?.kind !== "associate" && (await ask(t.unrelateAsk(name, guru.name)))) {
          showToast(t.unrelateDone(await api.unrelate(id, guru.id)));
          refreshAll();
        }
      })
      .then(() => api.listPersons().then(setPersons))
      .catch(fail);
  };
  const findMentions = (p: Person) => {
    setFilters(EMPTY_FILTERS);
    setTitlesOnly(false);
    setQuery(`"${p.name.replace(/"/g, "")}"`);
  };
  const searchInPerson = (p: Person) => {
    setFilters({ ...EMPTY_FILTERS, person: { id: p.id, name: p.name } });
    searchRef.current?.focus();
  };

  // ---- right-click menu (replaces the browser's own menu everywhere)
  const copyText = async (s: string) => {
    try {
      await navigator.clipboard.writeText(s);
      showToast(t.copied);
    } catch (e) {
      fail(e);
    }
  };
  const withDoc = (docId: number, f: (d: DocInfo) => unknown) => () =>
    api
      .getDoc(docId)
      .then((r) => f(r.doc))
      .catch(fail);
  const bookActs = {
    place: (docId: number) => setDialog({ kind: "book", id: docId, out: true }),
    trash: (docId: number) => withDoc(docId, (doc) => setDialog({ kind: "trash", doc }))(),
  };
  const docItems = (docId: number, ordinal: number, here = false): MenuItem[] => [
    { label: here ? t.bookmarkHere : t.addBookmark, icon: Star, onClick: () => onBookmark(docId, ordinal) },
    { label: here ? t.editThisSection : t.editTitle, icon: Pencil, onClick: () => editSectionOf(docId, ordinal) },
    {
      label: t.searchInDoc,
      icon: TextSearch,
      onClick: withDoc(docId, (d) => {
        setFilters((f) => ({ ...f, doc: { id: d.id, title: d.title } }));
        searchRef.current?.focus();
      }),
    },
    { label: t.openPerson, icon: UserRound, onClick: withDoc(docId, (d) => (d.personId ? openPerson(d.personId) : showToast(t.noPerson))) },
    { label: t.revealInTree, icon: LocateFixed, onClick: () => revealIn("doc", docId) },
    "sep",
    ...(isBook(docs.find((d) => d.id === docId)) ? [{ label: t.bookAt.menu, icon: FolderInput, onClick: () => setDialog({ kind: "book", id: docId, out: false }) }] : []),
    ...(epubs.of.has(docId) ? [{ label: t.epubMenu, icon: BookDown, onClick: () => epubs.open(docId) }] : []),
    { label: t.saveOriginal, icon: Download, onClick: withDoc(docId, (d) => (d.original ? saveOriginal(d) : showToast("—"))) },
    { label: t.exportText, icon: FileDown, onClick: withDoc(docId, exportDoc) },
    { label: t.versions, icon: History, onClick: withDoc(docId, (d) => setDialog({ kind: "versions", what: "doc", target: d.id, label: d.title })) },
    "sep",
    { label: `${t.moveToTrash}…`, icon: Trash2, danger: true, onClick: withDoc(docId, (doc) => setDialog({ kind: "trash", doc })) },
  ];

  const buildMenu = (e: MouseEvent): MenuState | null => {
    const el = e.target as HTMLElement;
    const at = { x: e.clientX, y: e.clientY };

    const input = el.closest<HTMLInputElement | HTMLTextAreaElement>("input:not([type=checkbox]), textarea");
    if (input) {
      const hasSel = input.selectionStart !== input.selectionEnd;
      const ro = input.readOnly || input.disabled;
      return {
        ...at,
        items: [
          { label: t.cut, icon: Scissors, hint: "Ctrl X", disabled: !hasSel || ro, onClick: () => (input.focus(), document.execCommand("cut")) },
          { label: t.copy, icon: Copy, hint: "Ctrl C", disabled: !hasSel, onClick: () => (input.focus(), document.execCommand("copy")) },
          {
            label: t.paste,
            icon: ClipboardPaste,
            hint: "Ctrl V",
            disabled: ro,
            onClick: async () => {
              input.focus();
              try {
                document.execCommand("insertText", false, await navigator.clipboard.readText());
              } catch (err) {
                fail(err);
              }
            },
          },
          "sep",
          { label: t.selectAll, icon: TextCursorInput, hint: "Ctrl A", onClick: () => (input.focus(), input.select()) },
        ],
      };
    }

    const ctxEl = el.closest<HTMLElement>("[data-ctx]");
    const ctx = ctxEl?.dataset.ctx;
    const items: MenuItem[] = [];
    const sel = (window.getSelection()?.toString() ?? "").replace(/\s+/g, " ").trim();
    if (sel) {
      const short = sel.length > 30 ? sel.slice(0, 30) + "…" : sel;
      const q = /\s/.test(sel) ? `"${sel.replace(/"/g, "")}"` : sel;
      items.push({ label: t.copy, icon: Copy, hint: "Ctrl C", onClick: () => copyText(window.getSelection()?.toString() ?? sel) });
      if (ctx === "reader" && readerDoc) {
        const ref = `— ${readerDoc.person && readerDoc.person !== readerDoc.title ? `${readerDoc.person}, ` : ""}${readerDoc.title}`;
        items.push({ label: t.copyWithRef, icon: Quote, onClick: () => copyText(`«${window.getSelection()?.toString().trim() ?? sel}»\n${ref}`) });
      }
      items.push({
        label: t.searchFor(short),
        icon: Search,
        onClick: () => {
          setFilters((f) => ({ ...f, doc: null }));
          setQuery(q);
        },
      });
      if (ctx === "reader" && readerDoc) {
        const d = readerDoc;
        items.push({
          label: t.searchForInDoc(short),
          icon: TextSearch,
          onClick: () => {
            setFilters((f) => ({ ...f, doc: { id: d.id, title: d.title } }));
            setQuery(q);
          },
        });
      }
      // a piece that tells of someone else: to another record
      const inlineDoc = ctx === "doc" && el.closest(".reader-body") ? Number(ctxEl!.dataset.id) : null;
      const moveDoc = ctx === "reader" && readerDoc ? readerDoc.id : inlineDoc;
      if (moveDoc) {
        const fragment = window.getSelection()?.toString() ?? sel;
        const from = ctx === "reader" ? readerDoc?.person ?? "" : main.kind === "person" ? persons.find((x) => x.id === main.id)?.name ?? "" : "";
        items.push({ label: t.moveText, icon: Scissors, onClick: () => setDialog({ kind: "moveText", docId: moveDoc, fragment, from }) });
        // a name in the text: to its record, or a new record for it
        const range = window.getSelection()?.rangeCount ? window.getSelection()!.getRangeAt(0) : null;
        const part = range ? (range.startContainer.parentElement?.closest<HTMLElement>("section[data-ord]") ?? null) : null;
        // a name (short, no sentence in it) → link it; a longer piece → a new record with it in its notes
        const nameLike = sel.length <= 60 && sel.split(" ").length <= 6 && !/[.;:()!?]/.test(sel);
        if (!nameLike && sel.length >= 15) {
          const source = from || readerDoc?.title || "";
          items.push({
            label: t.newFromText,
            icon: UserPlus,
            onClick: () => setDialog({ kind: "person", person: null, prefill: { name: source, notes: fragment.trim() }, from: { docId: moveDoc, fragment, source } }),
          });
        }
        if (range && part && nameLike) {
          const around = (start: boolean) => {
            const r = document.createRange();
            r.selectNodeContents(part);
            if (start) r.setEnd(range.startContainer, range.startOffset);
            else r.setStart(range.endContainer, range.endOffset);
            return r.toString().replace(/\s+/g, " ");
          };
          const spot: NameSpot = { docId: moveDoc, ord: Number(part.dataset.ord ?? 0), name: sel, before: around(true).slice(-200), after: around(false).slice(0, 200) };
          items.push(
            { label: t.linkName, icon: Link2, onClick: () => setDialog({ kind: "linkName", spot, create: false }) },
            { label: t.linkNameCreate(short), icon: UserPlus, onClick: () => setDialog({ kind: "linkName", spot, create: true }) },
          );
        }
      }
      if (ctx !== "reader") return { ...at, items };
      items.push("sep");
    }

    if (ctx === "reader" && readerDoc) {
      const ord = Number(el.closest<HTMLElement>("section[data-ord]")?.dataset.ord ?? 0);
      const link = el.closest("a");
      if (link) items.push({ label: t.openLink, icon: LinkIcon, onClick: () => link.click() }, "sep");
      return { ...at, title: readerDoc.title, items: [...items, ...docItems(readerDoc.id, ord, true)] };
    }
    if (ctx === "hit") {
      const i = Number(ctxEl!.dataset.i);
      const h = hits[i];
      if (h) return { ...at, title: h.title, items: [{ label: t.open, icon: FolderOpen, onClick: () => openHit(i) }, "sep", ...docItems(h.docId, h.ordinal)] };
    }
    if (ctx === "doc") {
      const id = Number(ctxEl!.dataset.id);
      const d = docs.find((x) => x.id === id);
      return { ...at, title: d?.title, items: [{ label: t.open, icon: FolderOpen, onClick: () => openDoc(id) }, "sep", ...docItems(id, 0)] };
    }
    if (ctx === "person") {
      const id = Number(ctxEl!.dataset.id);
      const p = persons.find((x) => x.id === id);
      return {
        ...at,
        title: p?.name,
        items: [
          { label: t.openPerson, icon: UserRound, onClick: () => openPerson(id) },
          { label: t.showLineage, icon: GitFork, onClick: () => setMain({ kind: "lineage", focus: { id, pp: null, n: Date.now() } }) },
          { label: t.revealInTree, icon: LocateFixed, onClick: () => revealIn("person", id) },
          // (only in the side tree, for one with two or more gurus above: Sidebar.tsx)
          ...(ctxEl!.dataset.back
            ? [{ label: t.collapseBack, icon: ChevronsUp, onClick: () => window.dispatchEvent(new CustomEvent("bio:tree-back", { detail: id })) }]
            : []),
          { label: t.editPerson, icon: Pencil, onClick: withPerson(id, (person) => setDialog({ kind: "person", person })) },
          { label: t.searchInPerson, icon: TextSearch, onClick: withPerson(id, searchInPerson) },
          { label: t.findMentions, icon: Search, onClick: withPerson(id, findMentions) },
          { label: t.guruTitle + "…", icon: ListTree, onClick: withPerson(id, (person) => setDialog({ kind: "guru", person })) },
          // what is said on its lines, and its group (27-12-2026)
          ...(p && (p.tree || p.links.length || p.family.length) ? [{ label: t.lines.title, icon: MessageSquareText, onClick: () => setDialog({ kind: "lines", id }) }] : []),
          ...(ctxEl!.dataset.like
            ? [
                {
                  label: t.notRepeated,
                  icon: UserCheck,
                  onClick: async () => {
                    // each pair apart: the records it looks like may still be one person between them
                    for (const other of ctxEl!.dataset.like!.split(",").map(Number)) await api.markDistinct([id, other]).catch(fail);
                    setPersons(await api.listPersons());
                  },
                },
              ]
            : []),
          {
            label: `${t.more}…`,
            icon: Ellipsis,
            more: [
              // «my paramparā» (15-11-2026): the line down to this one in gold in the side tree (Sidebar.tsx)
              ...(p?.tree
                ? [
                    prefNow<number | null>("myLine", null) === id
                      ? { label: t.myLineClear, icon: Crown, onClick: () => setPref("myLine", null) }
                      : { label: t.myLineSet, icon: Crown, onClick: () => setPref("myLine", id) },
                  ]
                : []),
              { label: t.mergePersons, icon: GitMerge, onClick: withPerson(id, (person) => setDialog({ kind: "merge", person, suggested: [] })) },
              { label: t.versions, icon: History, onClick: () => p && setDialog({ kind: "versions", what: "person", target: p.id, label: p.name }) },
              { label: t.importFiles, icon: Upload, onClick: () => p && pickImport({ id: p.id, name: p.name }) },
              ...(p?.tree?.parent != null ? [{ label: t.markLine, icon: Highlighter, onClick: () => markLine(id) }] : []),
              p?.tree
                ? { label: t.removeFromParampara, icon: ListX, onClick: () => movePerson(id, null) }
                : { label: t.addToParampara, icon: ListTree, onClick: () => movePerson(id, { parent: null, before: null }) },
              {
                label: p && isNamesake(p) ? t.outOfNamesakes : t.toNamesakes,
                icon: Users,
                onClick: async () => {
                  await api.setTag([id], NAMESAKES, !(p && isNamesake(p))).catch(fail);
                  setPersons(await api.listPersons());
                },
              },
              {
                label: p && isPoet(p) ? t.outOfPoets : t.toPoets,
                icon: Feather,
                onClick: async () => {
                  await api.setTag([id], POETS, !(p && isPoet(p))).catch(fail);
                  setPersons(await api.listPersons());
                },
              },
              {
                label: p && isDeity(p) ? t.outOfDeities : t.toDeities,
                icon: Flower2,
                onClick: async () => {
                  await api.setTag([id], DEITIES, !(p && isDeity(p))).catch(fail);
                  setPersons(await api.listPersons());
                },
              },
              "sep",
              { label: t.deletePerson, icon: Trash2, danger: true, onClick: withPerson(id, deletePerson) },
            ],
          },
        ],
      };
    }
    if (ctx === "folder") {
      const dir = ctxEl!.dataset.dir ?? "";
      const label = dir.split("/").pop() ?? dir;
      return {
        ...at,
        title: label,
        items: [
          {
            label: t.searchInFolder,
            icon: Search,
            onClick: () => {
              setFilters((f) => ({ ...f, doc: null, scope: { dir, label } }));
              searchRef.current?.focus();
            },
          },
          {
            label: t.renameFolder,
            icon: Pencil,
            onClick: async () => {
              const name = await askText(t.renamePrompt, label);
              if (name && name !== label) api.renameFolder(dir, name).then(refreshAll, fail);
            },
          },
          "sep",
          {
            label: t.trashFolder,
            icon: Trash2,
            danger: true,
            onClick: async () => {
              const n = docs.filter((d) => d.dir === dir || d.dir.startsWith(dir + "/")).length;
              if (!(await ask(t.trashFolderConfirm(label, n)))) return;
              api.trashFolder(dir).then((done) => {
                showToast(t.trashFolderDone(done));
                setFilters((f) => (f.scope && (f.scope.dir === dir || f.scope.dir.startsWith(dir + "/")) ? { ...f, scope: null } : f));
                refreshAll();
              }, fail);
            },
          },
        ],
      };
    }
    if (ctx === "bookmark") {
      const b = bookmarks.find((x) => x.id === Number(ctxEl!.dataset.id));
      if (b)
        return {
          ...at,
          title: b.title,
          items: [
            { label: t.open, icon: FolderOpen, disabled: !b.docId, onClick: () => openBookmark(b) },
            { label: t.copy, icon: Copy, disabled: !b.quote, onClick: () => copyText(b.quote) },
            "sep",
            { label: t.deleteBookmark, icon: Trash2, danger: true, onClick: () => api.deleteBookmark(b.id).then(() => api.listBookmarks().then(setBookmarks)) },
          ],
        };
    }
    return {
      ...at,
      items: [
        { label: t.focusSearch, icon: Search, hint: "Ctrl K", onClick: () => searchRef.current?.focus() },
        { label: t.clearSearch, icon: Eraser, disabled: !query && !hasFilter(filters), onClick: () => (setQuery(""), setFilters(EMPTY_FILTERS)) },
        "sep",
        { label: t.newPerson, icon: UserPlus, onClick: () => setDialog({ kind: "person", person: null }) },
        { label: t.importFiles, icon: Upload, onClick: () => pickImport() },
        { label: `${t.importFiles.replace("…", "")} (${t.library.toLowerCase()})…`, icon: FolderOpen, onClick: pickImportFolder },
        "sep",
        { label: t.settings, icon: Gear, onClick: () => setDialog({ kind: "settings", tab: "general" }) },
      ],
    };
  };
  // The listener is attached once; it always calls the latest builder.
  const buildMenuRef = useRef(buildMenu);
  buildMenuRef.current = buildMenu;
  useEffect(() => {
    const onCtx = (e: MouseEvent) => {
      e.preventDefault();
      setMenu(buildMenuRef.current(e));
    };
    window.addEventListener("contextmenu", onCtx);
    return () => window.removeEventListener("contextmenu", onCtx);
  }, []);

  const [personReload, setPersonReload] = useState(0);
  const reloadPerson = () => setPersonReload((n) => n + 1);

  // In a narrow window the side panes give way so the reader always fits:
  // first the results pane shrinks, then the sidebar.
  const [winW, setWinW] = useState(window.innerWidth);
  useEffect(() => {
    const on = () => setWinW(window.innerWidth);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  const MAIN_MIN = 560;
  // the Windows 11 style has a bar on the left (only icons in a narrow window)
  const railCompact = winW < 1200;
  const railW = skin === "fluent" ? (railCompact ? 60 : 210) : 0;
  let side = sideOpen ? sideW : 0;
  let res = resultsOpen ? resW : 0;
  const spare = winW - railW - MAIN_MIN - (sideOpen ? 5 : 0) - (resultsOpen ? 5 : 0);
  if (side + res > spare) {
    if (resultsOpen) res = Math.max(260, spare - side);
    if (sideOpen && side + res > spare) side = Math.max(190, spare - res);
  }
  const panesStyle = {
    gridTemplateColumns: `${sideOpen ? `${side}px 5px ` : ""}${resultsOpen ? `${res}px 5px ` : ""}minmax(0, 1fr)`,
  } as React.CSSProperties;

  if (fatal) return <Rescue t={t} lang={lang} problem={fatal} />;
  // the written lectures: their list beside the text if there is room for both
  const inLectures = main.kind === "lectures" || (main.kind === "doc" && lectureIds.current.has(main.target.docId));
  const paneW = winW - railW - (sideOpen ? side + 5 : 0) - (resultsOpen ? res + 5 : 0);
  const lecFits = paneW >= MAIN_MIN + 245;
  const lecShown = main.kind === "lectures" || (lecList && lecFits);
  const lecWidth = Math.max(240, Math.min(lecW, paneW - MAIN_MIN - 5));
  // Linaje, the Tree and Vaṁśa are one button of the bar
  const lineTabs = (on: "lineage" | "tree" | "vamsa") => (
    <ScreenTabs
      tabs={[
        ["lineage", t.lineage],
        ["tree", t.tree, t.paramparaTree],
        ["vamsa", t.vamsa],
      ]}
      on={on}
      onTab={(kind) => setMain({ kind })}
    />
  );
  const mediaTabs = (on: "audios" | "videos") => (
    <ScreenTabs
      tabs={[
        ["audios", t.audios],
        ["videos", t.videos],
      ]}
      on={on}
      onTab={(kind) => setMain({ kind })}
    />
  );
  // the search box on top, for one kind of thing
  const findIn = (tab: ResultTab) => {
    setResTab(tab);
    if (everywhere) setResultsOpen(true);
    searchRef.current?.focus();
    searchRef.current?.select();
  };
  // where the things of «Advanced search» and «Temas» are opened
  const openers: Openers = {
    t,
    lang,
    onOpenDoc: openDoc,
    onPerson: openPerson,
    onPlace: openPlace,
    onAudio: (rel) => setMain({ kind: "audios", focus: { rel, n: Date.now() } }),
    onVideo: (rel) => setMain({ kind: "videos", focus: { rel, n: Date.now() } }),
    onSong: (at) => setMain({ kind: "verses", at }),
    onLibFile: (id, file) => setMain({ kind: "library", id, file }),
    onPlayLib: (id, list, index) => (audiosPlayer.close(), setPlayer({ id, list, index })),
    playingLib: player ? player.list[player.index]?.rel ?? null : null,
    onToast: showToast,
  };
  // what is on the page, for the guards: a view that failed is tried again when it changes
  const at = `${main.kind}:${"id" in main ? main.id : main.kind === "doc" ? main.target.docId : ""}`;

  const tirtha = main.kind === "place" ? places.find((x) => x.id === main.id) : undefined;
  /** …with all that is known of it: the rounds that pass by it, and what the library says of it */
  const wholePlace = (place: Place, inMap = false) =>
    placePage(
      place,
      <PlaceFinds key={place.id} {...openers} place={place} docs={docs} persons={persons} places={places} onFind={findWords} />,
      <PlaceRounds
        t={t}
        place={place}
        places={places}
        onRound={(at, stop) => {
          if (stop !== undefined) goToStop(at, stop);
          setMain({ kind: "parikrama", at });
        }}
      />,
      inMap,
    );
  const findWords = (q: string) => setMain({ kind: "find", words: { q, n: Date.now() } });
  /** the page of a tīrtha. `more`: what another page puts at its end; `under`: under its name */
  const placePage = (place: Place | undefined, more?: ReactNode, under?: ReactNode, inMap = false) =>
    place && (
      <PlaceView
        t={t}
        lang={lang}
        place={place}
        persons={persons}
        reload={dataTick}
        onPerson={openPerson}
        onEdit={(place) => setDialog({ kind: "place", place })}
        onDelete={deletePlace}
        onVersions={(place) => setDialog({ kind: "versions", what: "place", target: place.id, label: place.name })}
        onMap={inMap ? undefined : (place) => tirthaOnMap(place.id)}
        onToast={showToast}
        onChanged={() => api.listPlaces().then(setPlaces).catch(fail)}
        under={under}
      >
        {more}
      </PlaceView>
    );

  /** a text in its reader. `beside`: inside another page, chosen there or not */
  const readerOf = (target: ReaderTarget, beside?: { quiet: boolean }) => (
    <Reader
      key={target.docId}
      target={target}
      t={t}
      lang={lang}
      fontSize={fontSize}
      readerStyle={readerStyle}
      names={nameIndex}
      onFontSize={setFontSize}
      onReaderStyle={setReaderStyle}
      onOpenDoc={openDoc}
      onPerson={openPerson}
      onBack={beside ? undefined : inLectures ? leaveLectures : backStack.current.length ? () => travel("back") : undefined}
      lecture={
        inLectures && !beside
          ? {
              ...neighbours(lectures, target.docId),
              onPage: () => setMain({ kind: "lectures" }),
              onList: lecFits && !lecList ? () => setLecList(true) : undefined,
              onEnd: () => lectureRead(target.docId),
            }
          : undefined
      }
      onLoaded={beside?.quiet ? setReaderDoc : onDocLoaded}
      onPlace={(docId, at) => readingAt.current.set(docId, at)}
      onSearchInDoc={(doc) => {
        setFilters((f) => ({ ...f, doc: { id: doc.id, title: doc.title } }));
        searchRef.current?.focus();
      }}
      onBookmark={onBookmark}
      bookmarks={bookmarks}
      onUnderline={underline}
      onLineChange={(id, note, colour) => api.updateBookmark(id, note, colour).then(readBookmarks).catch(fail)}
      onLineDelete={(docId, lines) => void unline(docId, lines).catch(fail)}
      onCopy={copyText}
      onEdit={(doc, section) => setDialog({ kind: "edit", doc, section })}
      onTrash={(doc) => setDialog({ kind: "trash", doc })}
      onVersions={(doc) => setDialog({ kind: "versions", what: "doc", target: doc.id, label: doc.title })}
      onSaveOriginal={saveOriginal}
      onExport={exportDoc}
      libraryOf={(d) => {
        const id = [...booksByPerson].find(([, l]) => l.some((b) => b.id === d.id))?.[0];
        return id === undefined ? null : { id, name: persons.find((x) => x.id === id)?.name ?? "" };
      }}
      onLibrary={(id) => setMain({ kind: "library", id })}
      onReveal={(d) => (inLectures && lecFits ? setLecList(true) : revealIn("doc", d.id))}
      onToast={showToast}
    />
  );
  const reader = main.kind === "doc" && readerOf(main.target);
  /** the recordings, or (`alone`) the page of one of them inside another page */
  const recordings = (kind: "audios" | "videos", focus?: { rel: string; n: number }, alone = false) => (
    <Audios
      key={kind}
      tabs={mediaTabs(kind)}
      kind={kind === "videos" ? "video" : "audio"}
      t={t}
      lang={lang}
      docs={docs}
      readerStyle={readerStyle}
      onReaderStyle={setReaderStyle}
      fontSize={fontSize}
      onFontSize={setFontSize}
      reload={dataTick}
      onNewText={async (title, collection) => {
        const id = await api.createDoc(null, title, collection);
        refreshAll();
        return id;
      }}
      onEditText={editSectionOf}
      focus={focus}
      onLists={alone ? () => setMain({ kind }) : undefined}
      onOpenDoc={openDoc}
      onToast={showToast}
      places={places}
      onPlace={openPlace}
    />
  );

  return (
    <EpubsContext.Provider value={epubs}>
    <div className="app">
      {skin === "fluent" && (
        <Rail
          t={t}
          compact={railCompact}
          // (the map opened from «Tīrthas» is theirs, not the Panorama)
          view={main.kind === "panorama" && main.map ? "places" : inLectures ? "lectures" : main.kind}
          sideTab={sideTab}
          sideOpen={sideOpen}
          layout={railLay}
          onView={(kind) => {
            if (showsResults(kind, everywhere)) findIn("verses");
            else whole();
            setMain({ kind });
          }}
          onSide={(tab) => {
            if (sideOpen && sideTab === tab && (tab !== "places" || main.kind === "panorama")) toggleSide();
            else if (tab === "places") openTirthas();
            else openSide(tab);
          }}
        />
      )}
      <Topbar
        t={t}
        lang={lang}
        onLang={() => setLang(lang === "es" ? "en" : "es")}
        marks={withMarks}
        onMarks={() => setWithMarks((m) => !m)}
        isDark={isDark}
        onTheme={() => setTheme(isDark ? "light" : "dark")}
        onSettings={() => setDialog({ kind: "settings", tab: "general" })}
        onHome={() => setMain({ kind: "home" })}
        sideOpen={sideOpen}
        onSide={toggleSide}
        resultsOpen={resultsOpen}
        onResults={() => setResultsOpen((o) => !o)}
        onBack={backStack.current.length ? () => travel("back") : undefined}
        onForward={fwdStack.current.length ? () => travel("fwd") : undefined}
        query={query}
        onQuery={(q) => {
          setQuery(q);
          // (folded away while a text is read: what is looked for now has to be seen)
          if (q.trim()) setResultsOpen(true);
        }}
        onKey={onSearchKey}
        inputRef={searchRef}
        advanced={main.kind === "find"}
        onAdvanced={() => openFind(query)}
      />

      {/* one, at the top (16-11-2026), and only on Home (24-12-2026): elsewhere it was behind the buttons */}
      {lotus && main.kind === "home" && (
        <div className="lotus-deco tr" aria-hidden="true">
          <LotusMandala />
        </div>
      )}
      <main className="panes" style={panesStyle}>
        {sideOpen && (
          <>
            <ViewGuard at={`${sideTab}:${dataTick}`} message={t.viewFailed} back={t.closePanel} onBack={toggleSide}>
            <Sidebar
              t={t}
              lang={lang}
              tab={sideTab}
              onTab={(k) => (k === sideTab ? toggleSide() : setSideTab(k))}
              persons={persons}
              activePersonId={personId}
              onPerson={openPerson}
              onNewPerson={() => setDialog({ kind: "person", person: null })}
              onMovePerson={movePerson}
              places={places}
              activePlaceId={main.kind === "place" ? main.id : main.kind === "panorama" ? mapTirtha : null}
              onPlace={tirthaOnMap}
              onNewPlace={() => setDialog({ kind: "place", place: null })}
              pinned={sidePinned}
              onPin={() => setSidePinned((v) => !v)}
              docs={docs}
              activeDir={filters.scope?.dir ?? null}
              activeDocId={target?.docId ?? null}
              onFolder={(dir) =>
                setFilters((f) => (f.scope?.dir === dir ? { ...f, scope: null } : { ...f, doc: null, scope: { dir, label: dir.split("/").pop() ?? dir } }))
              }
              onDoc={openDoc}
              onImport={() => pickImport()}
              bookmarks={bookmarks}
              onBookmark={openBookmark}
              onBookmarkNote={(id, note) => api.updateBookmark(id, note).then(() => api.listBookmarks().then(setBookmarks))}
              onBookmarkDelete={(id) => api.deleteBookmark(id).then(() => api.listBookmarks().then(setBookmarks))}
              history={history}
              onHistory={(q) => {
                setQuery(q);
                searchRef.current?.focus();
              }}
              onClearHistory={() => setHistory([])}
              tag={personTag}
              onTag={setPersonTag}
              reveal={reveal}
              marks={marks}
              onMark={cycleMark}
            />
            </ViewGuard>
            <Splitter onDrag={(dx) => setSideW((w) => Math.min(480, Math.max(200, w + dx)))} onDoubleClick={() => setSideW(280)} />
          </>
        )}
        {resultsOpen && (
          <>
            <ViewGuard at={String(generation)} message={t.viewFailed} back={t.closePanel} onBack={() => setResultsOpen(false)}>
            <Results
              t={t}
              tab={everywhere ? resTab : null}
              onTab={(k) => {
                setResTab(k);
                // (the collections chosen are of the tab that is left)
                if (filters.collections.length) setFilters((f) => ({ ...f, collections: [] }));
              }}
              query={query}
              verses={verses}
              places={places}
              docs={docs}
              persons={persons}
              onAdvanced={() => (remember(), openFind(query))}
              onLibFile={(id, file) => (remember(), setMain({ kind: "library", id, file }))}
              onPlayLib={(id, list, index) => (audiosPlayer.close(), setPlayer({ id, list, index }))}
              onToast={showToast}
              onVerse={openVerse}
              onVersePage={(at) => (remember(), setMain({ kind: "verses", at }))}
              onPlace={(id) => (remember(), openPlace(id))}
              onAudio={(rel) => (remember(), setMain({ kind: "audios", focus: { rel, n: Date.now() } }))}
              onVideo={(rel) => (remember(), setMain({ kind: "videos", focus: { rel, n: Date.now() } }))}
              onOpenDoc={openDoc}
              mode={meaning ? "meaning" : titlesOnly ? "titles" : "text"}
              onMode={(m) => (setTitlesOnly(m === "titles"), setMeaning(m === "meaning"))}
              prefix={prefix}
              onPrefix={setPrefix}
              sort={sort}
              onSort={setSort}
              lang={lang}
              result={result}
              hits={hits}
              loading={loading}
              selected={selected}
              onSelect={openHit}
              onPerson={openPerson}
              onLoadMore={() => runSearch(hits.length)}
              filters={filters}
              onFilters={setFilters}
              hasQuery={hasQuery}
              generation={generation}
            />
            </ViewGuard>
            <Splitter onDrag={(dx) => setResW((w) => Math.min(760, Math.max(300, w + dx)))} onDoubleClick={() => setResW(430)} />
          </>
        )}
        <ViewGuard key={inLectures ? "lectures" : main.kind} at={at} message={t.viewFailed} back={t.viewFailedBack} onBack={() => setMain({ kind: "home" })}>
        {!inLectures && reader}
        {inLectures && (
          <div className="lec-split" style={{ gridTemplateColumns: lecShown && lecFits ? `${lecWidth}px 5px minmax(0, 1fr)` : "minmax(0, 1fr)" }}>
            {lecShown && (
              <LectureList
                t={t}
                lang={lang}
                lectures={lectures}
                loose={looseLectures}
                docId={target?.docId ?? null}
                at={lecAt}
                onOpen={openDoc}
                onFold={main.kind === "doc" ? () => setLecList(false) : undefined}
              />
            )}
            {lecShown && lecFits && <Splitter onDrag={(dx) => setLecW((w) => Math.min(560, Math.max(240, Math.min(w, lecWidth) + dx)))} onDoubleClick={() => setLecW(330)} />}
            {main.kind === "doc"
              ? reader
              : lecFits && (
                  <LecturesHome
                    t={t}
                    lang={lang}
                    lectures={lectures}
                    onOpen={openDoc}
                    onMonth={(month) => setLecAt({ month, n: Date.now() })}
                    tabs={!kathaInBar && <KathaTabs t={t} on="lectures" onTab={openKatha} />}
                  />
                )}
          </div>
        )}
        {main.kind === "person" && (
          <PersonView
            id={main.id}
            reload={personReload}
            t={t}
            lang={lang}
            persons={persons}
            onPerson={openPerson}
            onOpenDoc={openDoc}
            onBookmark={onBookmark}
            onEdit={(person) => setDialog({ kind: "person", person })}
            onMerge={(person, suggested) => setDialog({ kind: "merge", person, suggested })}
            onDelete={deletePerson}
            onVersions={(person) => setDialog({ kind: "versions", what: "person", target: person.id, label: person.name })}
            onTag={(tg) => {
              setPersonTag(tg);
              openSide("persons");
            }}
            onAddText={addTextFor}
            onFindMentions={findMentions}
            docs={docs}
            onAudio={(rel) => setMain({ kind: "audios", focus: { rel, n: Date.now() } })}
            onOpenLecture={openDoc}
            onSearchIn={searchInPerson}
            onEditDoc={(docId, ord) => editSectionOf(docId, ord ?? 0)}
            onNewFromText={(docId, fragment, notes, source) =>
              setDialog({ kind: "person", person: null, prefill: { name: source, notes }, from: { docId, fragment, source } })
            }
            onGuru={(person) => setDialog({ kind: "guru", person })}
            onReveal={(person) => revealIn("person", person.id)}
            onShowInTree={(person) => setMain({ kind: "tree", focus: { id: person.id, n: Date.now() } })}
            onShowLineage={(person) => setMain({ kind: "lineage", focus: { id: person.id, pp: null, n: Date.now() } })}
            onShowVamsa={(key) => setMain({ kind: "vamsa", focus: { key } })}
            onShowJourney={(id) => setMain({ kind: "panorama", journey: { id, n: Date.now() } })}
            onPhotoChanged={() => {
              reloadPerson();
              refreshAll();
            }}
            onListsChanged={refreshAll}
            onToast={showToast}
            onDistinct={() => api.listPersons().then(setPersons, () => {})}
            readerStyle={readerStyle}
            fontSize={fontSize}
            names={nameIndex}
            places={places}
            onPlace={openPlace}
            hasLibrary={libIds.includes(main.id) || booksByPerson.has(main.id)}
            onLibrary={(person) => setMain({ kind: "library", id: person.id })}
            onOpenWeb={openWeb}
          />
        )}
        {tirtha && wholePlace(tirtha)}
        {main.kind === "home" && (
          <Home
            t={t}
            lang={lang}
            status={status}
            facets={homeFacets}
            persons={persons}
            recent={recent}
            bookmarks={bookmarks}
            onCollection={(name) => setFilters({ ...EMPTY_FILTERS, collections: [name] })}
            onPerson={openPerson}
            onRecent={(r) => (r.personId ? openPerson(r.personId) : r.docId && openDoc(r.docId))}
            onBookmark={openBookmark}
            onImportDefaults={importDefaults}
            reload={dataTick}
            places={places}
            onPlace={openPlace}
            onCalendar={() => setMain({ kind: "calendar" })}
            onClearRecent={() => setRecent([])}
            docs={docs}
            onOpenDoc={openDoc}
            onAudio={(rel) => setMain({ kind: "audios", focus: { rel, n: Date.now() } })}
            onVerse={openVerse}
            onZone={(z) => {
              if (z === "time") return setMain({ kind: "calendar" });
              if (z === "katha") return setMain({ kind: "katha" });
              if (z === "dhama") return openTirthas();
              openSide(z === "people" ? "persons" : "library");
            }}
          />
        )}
          {main.kind === "timeline" && <Timeline t={t} lang={lang} reload={dataTick} persons={persons} onPerson={openPerson} onOpenDoc={openDoc} />}
          {main.kind === "library" && (
            <PersonLibrary
              key={main.id}
              t={t}
              id={main.id}
              name={persons.find((x) => x.id === main.id)?.name ?? ""}
              hasPhoto={!!persons.find((x) => x.id === main.id)?.hasPhoto}
              onBack={() => openPerson(main.id)}
              onPlay={(list, index) => (audiosPlayer.close(), setPlayer({ id: main.id, list, index }))}
              playing={player && player.id === main.id ? player.list[player.index]?.rel ?? null : null}
              onToast={showToast}
              onChanged={() => api.libraryIds().then(setLibIds, () => {})}
              onOpenWeb={openWeb}
              readerStyle={readerStyle}
              fontSize={fontSize}
              docs={docs}
              onOpenDoc={(docId) => openDoc(docId)}
              appBooks={booksByPerson.get(main.id) ?? []}
              file={main.file}
              onLeaveFile={() => travel("back")}
            />
          )}
          {main.kind === "find" && (
            <Find
              {...openers}
              docs={docs}
              persons={persons}
              places={places}
              words={main.words}
              onVerse={openVerse}
              onVersePage={(at) => setMain({ kind: "verses", at })}
            />
          )}
          {main.kind === "themes" && (
            <Themes
              {...openers}
              docs={docs}
              persons={persons}
              places={places}
              at={main.at}
              room={paneW}
              reader={(target, quiet) => readerOf(target, { quiet })}
              recording={(kind, rel) => recordings(kind === "video" ? "videos" : "audios", { rel, n: 0 }, true)}
              readerStyle={readerStyle}
              fontSize={fontSize}
              onAt={(at) => setMain({ kind: "themes", at })}
              onVerses={(at) => setMain({ kind: "verses", at })}
              onFind={(q) => setMain({ kind: "find", words: { q, n: Date.now() } })}
            />
          )}
          {main.kind === "parikrama" && (
            <Parikrama
              {...openers}
              docs={docs}
              persons={persons}
              places={places}
              room={paneW}
              reader={(target, quiet) => readerOf(target, { quiet })}
              recording={(kind, rel) => recordings(kind === "video" ? "videos" : "audios", { rel, n: 0 }, true)}
              readerStyle={readerStyle}
              fontSize={fontSize}
              placePage={placePage}
              at={main.at}
              onAt={(at) => setMain({ kind: "parikrama", at })}
              onFind={findWords}
            />
          )}
          {main.kind === "web" && (
            <WebPage
              key={main.url}
              t={t}
              url={main.url}
              title={main.title}
              hidden={!!dialog || !!menu}
              onBack={() => (backStack.current.length ? travel("back") : setMain({ kind: "home" }))}
              onToast={showToast}
            />
          )}
          {main.kind === "lineage" && (
            <Lineage tabs={lineTabs("lineage")} t={t} lang={lang} persons={persons} onPerson={openPerson} focus={main.focus} onPlace={(at) => setMain({ kind: "lineage", focus: { ...at, n: Date.now() } })} onTreePp={(id) => setMain({ kind: "tree", pp: { id, n: Date.now() } })} onLines={(id, guru) => setDialog({ kind: "lines", id, guru })} />
          )}
          {main.kind === "panorama" && (
            <Panorama t={t} lang={lang} reload={dataTick} persons={persons} onPerson={openPerson} places={places} onPlace={openPlace} placePage={(place) => wholePlace(place, true)} onTirtha={setMapTirtha} map={main.map} focus={main.place} journey={main.journey} status={status} onPlacesChanged={() => api.listPlaces().then(setPlaces).catch(fail)} onToast={showToast} />
          )}
          {main.kind === "vamsa" && <Vamsa tabs={lineTabs("vamsa")} t={t} lang={lang} persons={persons} onPerson={openPerson} onOpenDoc={openDoc} focus={main.focus} onPlace={(at) => setMain({ kind: "vamsa", focus: at })} />}
          {(main.kind === "katha" || main.kind === "anthology" || main.kind === "audios" || main.kind === "videos" || main.kind === "songs") && (
            <div className="katha-wrap">
              {!kathaInBar && <KathaTabs t={t} on={main.kind} onTab={openKatha} />}
              <div className="katha-body">
                {main.kind === "katha" && (
                  <HariKatha t={t} lang={lang} docs={docs} onTab={openKatha} onFind={() => findIn("talks")} />
                )}
                {main.kind === "anthology" && <Anthology t={t} lang={lang} docs={docs} onOpenDoc={openDoc} />}
                {main.kind === "songs" && <Songs t={t} docs={docs} by={main.by} room={paneW} fontSize={fontSize} onVerses={(at) => setMain({ kind: "verses", at })} onOpenDoc={openDoc} bookActs={bookActs} />}
                {(main.kind === "audios" || main.kind === "videos") && recordings(main.kind, main.focus)}
                    </div>
            </div>
          )}
          {main.kind === "verses" && <Verses t={t} lang={lang} docs={docs} at={main.at} fontSize={fontSize} onAt={(at) => setMain({ kind: "verses", at })} onOpenDoc={openDoc} onFind={() => findIn("verses")} onCopy={copyText} />}
          {main.kind === "dictionary" && <Dictionary t={t} lang={lang} onVerse={(one, word) => setMain({ kind: "verses", at: { one, word } })} onOpenDoc={openDoc} />}
          {main.kind === "gallery" && <Gallery t={t} lang={lang} persons={persons} places={places} reload={dataTick} onPerson={openPerson} onPlace={openPlace} />}
          {main.kind === "harmonist" && <Harmonist t={t} lang={lang} docs={docs} reload={dataTick} onOpenDoc={openDoc} />}
          {main.kind === "calendar" && <Calendar t={t} lang={lang} reload={dataTick} onPerson={openPerson} page />}
          {main.kind === "tree" && <TreeView tabs={lineTabs("tree")} t={t} lang={lang} persons={persons} onPerson={openPerson} marks={marks} onMark={cycleMark} focus={main.focus} ppFocus={main.pp} />}
        </ViewGuard>
      </main>

      <AudiosBar t={t} onOpen={(tr) => setMain(tr.song ? { kind: "songs", by: { ...(tr.song.at ? { at: tr.song.at } : { singer: tr.song.by ?? "" }), n: Date.now() } } : { kind: tr.video ? "videos" : "audios", focus: { rel: tr.rel, n: Date.now() } })} />
      {player && (
        <AudioBar
          t={t}
          id={player.id}
          list={player.list}
          index={player.index}
          onIndex={(index) => setPlayer({ ...player, index })}
          onClose={() => setPlayer(null)}
          onLibrary={() => setMain({ kind: "library", id: player.id })}
        />
      )}
      <StatusBar t={t} lang={lang} status={status} progress={progress} semProgress={semProgress} update={update} onUpdate={setUpdate} onError={fail} />

      {dragging && (
        <div className="drop-overlay">
          <div className="drop-card">
            <UploadCloud size={44} />
            <strong>{t.dropTitle}</strong>
            <span>{t.dropSub}</span>
          </div>
        </div>
      )}

      {dialog?.kind === "settings" && (
        <Settings
          t={t}
          lang={lang}
          status={status}
          theme={theme}
          readerStyle={readerStyle}
          initialTab={dialog.tab}
          onLang={setLang}
          onTheme={setTheme}
          onReaderStyle={setReaderStyle}
          lotus={lotus}
          onLotus={setLotus}
          titleFont={titleFont}
          onTitleFont={setTitleFont}
          lotusPortrait={lotusPortrait}
          onLotusPortrait={setLotusPortrait}
          barTop={barTop}
          onBarTop={setBarTop}
          railLayout={railLay}
          onRailLayout={setRailSaved}
          onClose={() => setDialog(null)}
          onToast={showToast}
          onChanged={refreshAll}
          onImportStarted={() => {
            showToast(t.importStarted);
            refreshStatus();
          }}
          persons={persons}
          onDuplicates={() => setDialog({ kind: "duplicates" })}
          onOpenPerson={(id, from) => {
            setDialog(null);
            setBackTo(from);
            openPerson(id);
          }}
          onOpenDoc={(id, from) => {
            setDialog(null);
            setBackTo(from);
            openDoc(id);
          }}
        />
      )}
      {/* opened from Settings (the review…): back to it, where it was left */}
      {backTo && dialog?.kind !== "settings" && (
        <div className="back-to">
          <button className="btn" onClick={() => (setDialog({ kind: "settings", tab: backTo }), setBackTo(null))}>
            <ArrowLeft size={15} /> {t.backToSettings(t.settingsTabName[backTo])}
          </button>
          <button className="icon-btn" title={t.close} onClick={() => setBackTo(null)}>
            <X size={14} />
          </button>
        </div>
      )}
      {dialog?.kind === "moveText" && (
        <MoveTextDialog
          t={t}
          docId={dialog.docId}
          fragment={dialog.fragment}
          from={dialog.from}
          persons={persons}
          onClose={() => setDialog(null)}
          onDone={(_, name) => {
            setDialog(null);
            showToast(t.moveTextDone(name));
            reloadPerson();
            refreshAll();
          }}
        />
      )}
      {dialog?.kind === "linkName" && (
        <LinkNameDialog
          t={t}
          spot={dialog.spot}
          create={dialog.create}
          persons={persons}
          onClose={() => setDialog(null)}
          onDone={(_, msg) => {
            setDialog(null);
            showToast(msg);
            reloadPerson();
            refreshAll();
          }}
        />
      )}
      {dialog?.kind === "relate" && (
        <RelateDialog
          t={t}
          id={dialog.id}
          place={dialog.place}
          as={dialog.as}
          persons={persons}
          onClose={() => setDialog(null)}
          onDone={(msg) => {
            setDialog(null);
            showToast(msg);
            reloadPerson();
            refreshAll();
          }}
        />
      )}
      {dialog?.kind === "lines" && (
        <LinesDialog
          lang={lang}
          t={t}
          id={dialog.id}
          guru={dialog.guru}
          persons={persons}
          onClose={() => setDialog(null)}
          onDone={(msg) => {
            setDialog(null);
            showToast(msg);
            reloadPerson();
            refreshAll();
          }}
        />
      )}
      {dialog?.kind === "guru" && (
        <GuruDialog
          t={t}
          person={dialog.person}
          persons={persons}
          onClose={() => setDialog(null)}
          onDone={(msg) => {
            const id = dialog.person.id;
            setDialog(null);
            showToast(msg);
            api
              .listPersons()
              .then((list) => {
                setPersons(list);
                revealIn("person", id);
              })
              .catch(fail);
          }}
        />
      )}
      {dialog?.kind === "edit" && (
        <EditDialog
          t={t}
          doc={dialog.doc}
          section={dialog.section}
          persons={persons}
          collections={collections}
          onClose={() => setDialog(null)}
          onSaved={(docId, ordinal) => {
            setDialog(null);
            showToast(t.saved);
            // edited from a record (its single text shown inline): stay there
            if (main.kind === "person") reloadPerson();
            // a transcription written from «Audios»: stay on the recording's page
            else if (main.kind === "audios" || main.kind === "videos") void 0;
            else {
              const was = readingAt.current.get(docId);
              setMain({ kind: "doc", target: { docId, ordinal, c: was?.ordinal === ordinal ? was.c : undefined, terms: target?.terms ?? [], nonce: Date.now() } });
            }
            refreshAll();
          }}
        />
      )}
      {dialog?.kind === "book" && placed && (
        <BookDialog
          key={placed.id}
          t={t}
          book={placed}
          out={dialog.out}
          docs={docs}
          persons={persons}
          onClose={() => setDialog(null)}
          onDone={(library, songs) => {
            const was = placed;
            setDialog(null);
            showToast(t.bookAt.done(was.title, library, songs), () => api.placeBook(was.id, was.dir, was.songs ?? null).then(refreshAll, fail));
            refreshAll();
          }}
        />
      )}
      {dialog?.kind === "trash" && (
        <TrashDialog
          t={t}
          doc={dialog.doc}
          onClose={() => setDialog(null)}
          onDone={() => {
            const doc = dialog.doc;
            setDialog(null);
            showToast(t.trashedDone, () => api.restoreDoc(doc.id).then(() => (reloadPerson(), refreshAll()), fail));
            // (from the covers of the books: the page stays, there may be another one to take out)
            if (main.kind !== "songs" && main.kind !== "library") setMain(doc.personId ? { kind: "person", id: doc.personId } : { kind: "home" });
            reloadPerson();
            refreshAll();
          }}
        />
      )}
      {dialog?.kind === "import" && (
        <ImportDialog
          t={t}
          paths={dialog.paths}
          person={dialog.person}
          onClose={() => setDialog(null)}
          onStarted={() => {
            setDialog(null);
            showToast(t.importStarted);
            refreshStatus();
          }}
        />
      )}
      {dialog?.kind === "place" && (
        <PlaceDialog
          t={t}
          place={dialog.place}
          persons={persons}
          onClose={() => setDialog(null)}
          onSaved={(id) => {
            setDialog(null);
            showToast(t.placeSaved);
            api
              .listPlaces()
              .then((list) => {
                setPlaces(list);
                openPlace(id);
              })
              .catch(fail);
          }}
        />
      )}
      {dialog?.kind === "person" && (
        <PersonDialog
          t={t}
          person={dialog.person}
          persons={persons}
          prefill={dialog.prefill}
          from={dialog.from}
          onClose={() => setDialog(null)}
          onSaved={(id, moved) => {
            setDialog(null);
            showToast(moved ? `${t.personSaved} · ${moved}` : t.personSaved);
            openPerson(id);
            reloadPerson();
            refreshAll();
            if (moved)
              api
                .listPersons()
                .then((list) => {
                  setPersons(list);
                  revealIn("person", id);
                })
                .catch(fail);
          }}
        />
      )}
      {dialog?.kind === "merge" && (
        <MergeDialog
          t={t}
          person={dialog.person}
          persons={persons}
          suggested={dialog.suggested}
          onClose={() => setDialog(null)}
          onDone={() => {
            const id = dialog.person.id;
            setDialog(null);
            showToast(t.merged);
            openPerson(id);
            reloadPerson();
            refreshAll();
          }}
        />
      )}
      {dialog?.kind === "versions" && (
        <VersionsDialog
          t={t}
          kind={dialog.what}
          target={dialog.target}
          label={dialog.label}
          onClose={() => setDialog(null)}
          onRestored={() => {
            const d = dialog;
            setDialog(null);
            showToast(t.versionRestored);
            if (d.what === "doc" && main.kind === "doc" && main.target.docId === d.target)
              setMain({ kind: "doc", target: { ...main.target, nonce: Date.now() } });
            reloadPerson();
            refreshAll();
          }}
        />
      )}
      {dialog?.kind === "duplicates" && (
        <DuplicatesDialog
          t={t}
          persons={persons}
          onClose={() => setDialog(null)}
          onChanged={() => {
            showToast(t.merged);
            refreshAll();
          }}
        />
      )}
      {menu && <ContextMenu menu={menu} onClose={() => setMenu(null)} />}
      {toast && (
        <div className="toast" key={toast.id}>
          {toast.msg}
          {toast.undo && (
            <button
              className="toast-undo"
              onClick={() => {
                setToast(null);
                toast.undo!();
              }}
            >
              {t.undo}
            </button>
          )}
        </div>
      )}
      <AskText accept={t.accept} cancel={t.cancel} />
    </div>
    </EpubsContext.Provider>
  );
}
