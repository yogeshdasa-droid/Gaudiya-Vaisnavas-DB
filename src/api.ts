import { invoke } from "@tauri-apps/api/core";
import type { Term } from "./fold";

export type Sort = "relevance" | "title" | "person";

export interface SearchParams {
  query: string;
  titlesOnly: boolean;
  prefix: boolean;
  sort: Sort;
  collections: string[];
  dir: string | null;
  docId: number | null;
  /** only these texts */
  docs?: number[];
  personId: number | null;
  paramparaOnly?: boolean;
  kinds?: string[];
  /** the tab of the results: only these collections, or all but these (resultTabs.ts) */
  only?: string[];
  skip?: string[];
  offset: number;
  limit: number;
}

export interface Hit {
  sectionId: number;
  docId: number;
  ordinal: number;
  sections: number;
  heading: string | null;
  title: string;
  collection: string;
  dir: string;
  personId: number | null;
  person: string | null;
  /** its record is in the Guru Paramparā */
  tree: boolean;
  snippet: string;
  hits: number;
}

export interface SearchResult {
  total: number;
  hits: Hit[];
  /** records that say it in their notes, dates, works… (first page only) */
  persons: { id: number; name: string; snippet: string; tree: boolean; /** Enter opens it */ exact: boolean }[];
  facets: { name: string; count: number }[];
  terms: Term[];
  /** words of the library that were looked for too, a letter away from those typed */
  also: string[];
  millis: number;
  error: string | null;
}

export interface Status {
  docs: number;
  sections: number;
  persons: number;
  trash: number;
  filesMb: number;
  busy: boolean;
  dbPath: string;
  dbSize: number;
}

export interface DocListItem {
  id: number;
  dir: string;
  title: string;
  personId: number | null;
  /** what was said of a book: among the song books, or not (nothing said: songBooks.ts) */
  songs?: boolean | null;
  /** «1929-06», if it has one */
  date?: string;
}

export interface DocInfo {
  id: number;
  dir: string;
  collection: string;
  title: string;
  date: string | null;
  tags: string[];
  size: number;
  sections: number;
  kind: string;
  source: string;
  personId: number | null;
  person: string | null;
  /** file name of the original PDF / Word kept in the database */
  original: string | null;
  hasCover: boolean;
  created: string;
  modified: string;
}

export interface TocEntry {
  ordinal: number;
  heading: string | null;
  /** bytes of its text */
  size: number;
}

export interface SectionText {
  id: number;
  ordinal: number;
  heading: string | null;
  text: string;
}

export interface PersonFields {
  name: string;
  aka: string;
  appearance: string;
  disappearance: string;
  place: string;
  guru: string;
  disciples: string;
  works: string;
  notes: string;
  /** labels, comma separated */
  tags: string;
}

/** The collection of a record's main text: all its versions written as one
 *  (the record shows it, and the others under «Otras versiones»). */
export const MAIN_TEXT = "Texto principal";

/** The collection of a record's «Gaṇoddeśa» text (15-11-2026): who the person is in Kṛṣṇa-līlā (his form as a gopī,
 *  a mañjarī…), from the Gaura-gaṇoddeśa-dīpikā and other books. The record does not list it with its texts: it opens
 *  with its own button. «Unir sus textos» leaves it out (store.rs). */
export const GANODDESA = "Gaṇoddeśa";
/** «Vraja-Nitya-līlā» (15-11-2026, Whisper): what the person does and says in Vraja according to the Gopāla-campū and the
 *  Ujjvala-nīlamaṇi-kiraṇa (the books that rank above all others). Kept apart like Gaṇoddeśa, with a blue button. */
export const VRAJA_LILA = "Vraja-Nitya-līlā";

export const EMPTY_PERSON: PersonFields = {
  name: "",
  aka: "",
  appearance: "",
  disappearance: "",
  place: "",
  guru: "",
  disciples: "",
  works: "",
  notes: "",
  tags: "",
};

/** relation with the guru above in the Guru Paramparā */
export type TreeKind = "diksa" | "siksa" | "disciple" | "vani" | "sannyasa" | "vesa" | "associate";
/** All of them, in the order offered in the lists. */
/** «disciple»: the source says disciple without saying whether dīkṣā or śikṣā. */
export const TREE_KINDS: TreeKind[] = ["diksa", "siksa", "disciple", "vani", "sannyasa", "vesa", "associate"];
/** The line view a relation belongs to: śikṣā por vāṇī goes in the śikṣā
 *  line; sannyāsa, veśa and associates in neither (only in the whole tree). */
export const lineOfKind = (k: TreeKind): "diksa" | "siksa" | null => (k === "diksa" ? "diksa" : k === "siksa" || k === "vani" ? "siksa" : null);
/** Colours given to records with a double click in the tree. */
export type MarkColor = "yellow" | "green" | "blue";
export type Marks = Record<number, MarkColor>;
/** A double click goes yellow → green → blue → none. */
export const nextMark = (m: MarkColor | undefined): MarkColor | undefined =>
  m === undefined ? "yellow" : m === "yellow" ? "green" : m === "green" ? "blue" : undefined;

/** A record that writing the Guru Paramparā in the records changes, with the names it adds. */
export interface SyncChange {
  id: number;
  name: string;
  gurus: string[];
  disciples: string[];
}

/** Something that does not fit in a record (see check.rs); the text comes from `t.checkItem[kind]`. */
export type IssueKind =
  | "treeGuru"
  | "missingGuru"
  | "missingDisciple"
  | "notBackGuru"
  | "notBackDisciple"
  | "selfGuru"
  | "unknownGuru"
  | "noOverlap"
  | "diedBefore"
  | "tooLong"
  | "sameDates"
  | "oddName"
  | "oddGuru";
export interface Issue {
  kind: IssueKind;
  id: number;
  name: string;
  inTree: boolean;
  a: string;
  b: string;
  other: number | null;
}

export interface PersonListItem {
  id: number;
  name: string;
  aka: string;
  docs: number;
  hasPhoto: boolean;
  /** place in the Guru Paramparā; null = "Other Vaiṣṇavas".
   *  group: the box it is drawn in («Pañca-tattva»); note / disputed: on the line to its guru. */
  tree: { parent: number | null; pos: number; kind: TreeKind; group: string; note: string; disputed: boolean } | null;
  /** labels, comma separated */
  tags: string;
  /** more gurus besides its place in the tree (its śikṣā gurus) */
  links: TreeLinkItem[];
  /** its relatives drawn in the tree: relative = the elder (father, uncle…), note = how («son») */
  family: { relative: number; note: string; disputed: boolean }[];
}
export interface TreeLinkItem {
  guru: number;
  kind: TreeKind;
  note: string;
  disputed: boolean;
}
/** A family line between husband and wife (16-11-2026): its word is «wife», «husband» or «spouse» — the record with
 *  the line is the wife (or husband) of `relative`. Every other family line goes from a parent to a son or daughter. */
export const isSpouse = (note: string) => /^([a-z]+ )?(wife|husband|spouse)(?![a-z'’-])/i.test(note.trim());

/** As the backend sends a record of the list: the family lines among the links. */
type RawPersonListItem = Omit<PersonListItem, "links" | "family"> & { links: (Omit<TreeLinkItem, "kind"> & { kind: TreeKind | "family" })[] };

/** The label of the "Namesakes" group: records with the same name as others
 *  who are other people (from other times). Never marked as repeated. */
export const NAMESAKES = "Homónimos";

export function isNamesake(p: PersonListItem): boolean {
  return p.tags.split(",").some((x) => x.trim().toLowerCase() === NAMESAKES.toLowerCase());
}

/** The label of the favourite records (13-11-2026, Whisper: «fichas favoritas… que salgan en la pantalla principal»):
 *  the star by a record's name; the home page shows them under «Of the day». */
export const FAVORITES = "Favoritas";

export function isFavorite(p: PersonListItem): boolean {
  return p.tags.split(",").some((x) => x.trim().toLowerCase() === FAVORITES.toLowerCase());
}

/** The label of the "Poets" group:Vaiṣṇava poets (padakartās) with no clear guru.
 *  Outside the tree they are shown in their own group, not in the Vaiṣṇava-maṇḍala. */
export const POETS = "Poetas";
/** the people of the Śrīmad-Bhāgavatam (16-11-2026, Whisper: «en otra paramparā aparte, no mezclarlos»): a group of their own */
export const BHAGAVATAM = "Bhāgavata-maṇḍala";
export function isBhagavatam(p: PersonListItem): boolean {
  return p.tags.split(",").some((x) => x.trim().toLowerCase() === BHAGAVATAM.toLowerCase());
}

export function isPoet(p: PersonListItem): boolean {
  return p.tags.split(",").some((x) => x.trim().toLowerCase() === POETS.toLowerCase());
}

/** The label of the "Deities" panel (Whisper, 11-11-2026): records that are a Deity (Śrī Rasikarāya…), not a
 *  person. They have their own panel in the sidebar, between Tīrthas and Library, and are not in the
 *  Vaiṣṇava-maṇḍala. */
export const DEITIES = "Deidades";

/** label of a text that always opens on its original PDF (its text is only for searching) */
export const ALWAYS_ORIGINAL = "original";
/** the labels that only tell the app something: they are not shown in the heading of a text */
export const OWN_LABELS = [ALWAYS_ORIGINAL, "cancionero", "no-cancionero"];

export function isDeity(p: PersonListItem): boolean {
  return p.tags.split(",").some((x) => x.trim().toLowerCase() === DEITIES.toLowerCase());
}

/** How a record is tied to a holy place (format 7). */
export const PLACE_ROLES = ["sripata", "samadhi", "birth", "lived", "other"] as const;
export type PlaceRole = (typeof PLACE_ROLES)[number];

export interface PlaceFields {
  name: string;
  /** other spellings, comma separated: found in the records' "Place" */
  aka: string;
  /** district, state */
  region: string;
  /** where exactly ("2 miles from Kāṭwā station") */
  location: string;
  /** what there is there (Markdown) */
  about: string;
  source: string;
  lat: number | null;
  lon: number | null;
  people: { personId: number; role: PlaceRole }[];
  /** texts written for the place (format 10); left out = keep them as they are */
  texts?: PlaceText[] | null;
}

/** A text written for a place (Markdown). */
export interface PlaceText {
  title: string;
  body: string;
}

/** A gallery picture of a place; `name` is its caption (at first, the file name). */
export interface PlaceImage {
  id: number;
  name: string;
}

/** What to show under a gallery picture: the name without «.jpg», nothing for
 *  camera names («IMG_1234») or the old main picture («anterior»). */
export function imageCaption(name: string): string {
  const s = name.replace(/\.(jpe?g|png|webp|gif|bmp|avif)$/i, "").trim();
  if (!s || s === "anterior" || /^(img|dsc|dscn|pxl|photo|image|screenshot|wa)[\s_-]*\d/i.test(s) || /^\d+$/.test(s)) return "";
  return s;
}

export interface Place extends PlaceFields {
  id: number;
  modified: string;
  /** a picture chosen for it (served at /placephoto/<id>) */
  hasPhoto: boolean;
  /** more pictures (served at /placeimage/<image id>), with their caption */
  images: PlaceImage[];
}

/** A picture of a record or of a place (served at /<role>/<id>); `key` is the same for the same picture in two of them. */
export interface Picture {
  role: "photo" | "image" | "placephoto" | "placeimage";
  id: number;
  /** its record or its place */
  owner: number;
  /** its caption or the name of its file: show with imageCaption */
  name: string;
  /** 0: not known */
  w: number;
  h: number;
  key: string;
}

export const EMPTY_PLACE: PlaceFields = { name: "", aka: "", region: "", location: "", about: "", source: "", lat: null, lon: null, people: [] };

/** Where a record goes in the Guru Paramparā (null = take it out). */
export type TreePlace = { parent: number | null; before: number | null } | null;

export interface PersonDoc {
  id: number;
  title: string;
  collection: string;
  kind: string;
  size: number;
  hasCover: boolean;
}

export interface Person extends PersonFields {
  id: number;
  created: string;
  modified: string;
  hasPhoto: boolean;
  /** gallery pictures (served at /image/<id>) */
  images: number[];
  /** their names, same order (caption or file name: show with imageCaption) */
  imageNames: string[];
  /** lunar days read from the appearance / disappearance fields */
  appearanceDay: string | null;
  disappearanceDay: string | null;
  docs: PersonDoc[];
}

export interface CalDay {
  /** YYYY-MM-DD */
  date: string;
  labels: string[];
  events: CalEvent[];
}

export interface CalEvent {
  personId: number | null;
  /** the record's name, or the event as the calendar says it */
  name: string;
  kind: "appearance" | "disappearance" | "ekadasi" | "parana" | "festival";
  hasPhoto: boolean;
  /** the calendar's note ("Fast till noon…") */
  note: string;
  /** worked out by the program (not in the imported calendar) */
  computed: boolean;
}

/** What a record has, for the Panorama. */
export interface OverviewPerson {
  id: number;
  name: string;
  tree: boolean;
  born: number | null;
  died: number | null;
  /** [month 0–12, tithi 1–30] */
  appearanceDay: [number, number] | null;
  disappearanceDay: [number, number] | null;
  hasAppearance: boolean;
  hasDisappearance: boolean;
  hasGuru: boolean;
  hasDisciples: boolean;
  hasPlace: boolean;
  hasWorks: boolean;
  hasNotes: boolean;
  hasPhoto: boolean;
  docs: number;
  place: string;
  works: string;
}

export interface LifeSpan {
  id: number;
  name: string;
  born: number | null;
  died: number | null;
  parampara: boolean;
  hasPhoto: boolean;
}

/** a dated event of a chronology of the library (Digdarśanī) */
export interface ChronicleEntry {
  year: number;
  saka: number | null;
  lunar: string;
  text: string;
  kind: "birth" | "death" | "other";
  personId: number | null;
  person: string | null;
  docId: number;
  ordinal: number;
}

export interface CalendarInfo {
  count: number;
  from: string | null;
  to: string | null;
  /** people named in the calendar that no record matches */
  unmatched: string[];
}

export interface DocMeta {
  title: string;
  date: string;
  collection: string;
  personId: number | null;
}

export type LinkTarget = { kind: "doc"; id: number } | { kind: "person"; id: number } | { kind: "none" };

export interface Bookmark {
  id: number;
  docId: number | null;
  ordinal: number;
  title: string;
  heading: string | null;
  note: string;
  /** what was underlined (or the first words of the page, for a star), and which one if it is repeated in its part */
  quote: string;
  /** the colour of the underlining: "yellow", "green", "blue", "pink"; "": only a star */
  colour: string;
  nth: number;
  created: string;
}
/** the words underlined in a part of a text */
export type Underline = Pick<Bookmark, "quote" | "colour" | "nth">;

export interface Trashed {
  id: number;
  title: string;
  collection: string;
  person: string | null;
  deleted: string;
}

/** A record in the bin (id: its number). */
export interface GonePerson {
  id: number;
  name: string;
  deleted: string;
}

/** Why the database could not be opened (Rescue.tsx). */
export interface StartupProblem {
  kind: "newer" | "damaged" | "copy" | "other";
  message: string;
}

export interface ImportSource {
  path: string;
  collection: string;
}

export interface DefaultSource extends ImportSource {
  exists: boolean;
}

export interface ImportOptions {
  sources: ImportSource[];
  personPerFile: boolean;
  /** only the text, as a Markdown note (no original file, no cover) */
  textOnly?: boolean;
  personId: number | null;
}

export interface ImportProgress {
  phase: "scan" | "import" | "fts" | "export" | "backup" | "replace" | "slim" | "join" | "done";
  done: number;
  total: number;
}

export interface ImportSummary {
  added: number;
  duplicates: number;
  persons: number;
  failed: string[];
  millis: number;
}

export interface BackupSettings {
  /** 0 = never */
  days: number;
  keep: number;
  /** seconds since 1970 of the last automatic copy (0 = none) */
  last: number;
}

export interface BackupCopy {
  path: string;
  name: string;
  size: number;
  /** seconds since 1970 */
  modified: number;
  auto: boolean;
}

/** An earlier state of a text or a record. */
export interface Version {
  id: number;
  label: string;
  saved: string;
  /** doc: JSON list of {heading, text}; person: JSON of PersonFields */
  data: string;
}

export interface ReviewDoc {
  id: number;
  title: string;
  collection: string;
  kind: string;
  size: number;
  person: string | null;
  hasOriginal: boolean;
}

export const api = {
  status: () => invoke<Status>("get_status"),
  startupProblem: () => invoke<StartupProblem | null>("startup_problem"),
  /** the database cannot be opened: that copy takes its place; returns where the file there was has been put */
  rescueWithCopy: (path: string) => invoke<string>("rescue_with_copy", { path }),
  /** what the user has arranged by hand (prefs.ts) */
  getPrefs: () => invoke<Record<string, string>>("get_prefs"),
  setPref: (name: string, value: string | null) => invoke<void>("set_pref", { name, value }),
  importSources: (options: ImportOptions) => invoke<void>("import_sources", { options }),
  rebuildSearch: () => invoke<void>("rebuild_search"),
  defaultSources: () => invoke<DefaultSource[]>("default_sources"),
  pathKinds: (paths: string[]) => invoke<("dir" | "text" | "other")[]>("path_kinds", { paths }),

  search: (params: SearchParams) => invoke<SearchResult>("search", { params }),
  listDocs: () => invoke<DocListItem[]>("list_docs"),
  getDoc: (id: number) => invoke<{ doc: DocInfo; toc: TocEntry[] }>("get_doc", { id }),
  /** the headings of several texts in one go: [text, part, heading] */
  getHeadings: (ids: number[]) => invoke<[number, number, string][]>("get_headings", { ids }),
  getSections: (docId: number, from: number, to: number) => invoke<SectionText[]>("get_sections", { docId, from, to }),
  resolveLink: (target: string) => invoke<LinkTarget>("resolve_link", { target }),

  listPersons: () =>
    invoke<RawPersonListItem[]>("list_persons").then((ps) =>
      ps.map((p) => ({
        ...p,
        links: p.links.filter((l): l is TreeLinkItem => l.kind !== "family"),
        family: p.links.filter((l) => l.kind === "family").map((l) => ({ relative: l.guru, note: l.note, disputed: l.disputed })),
      })),
    ),
  getPerson: (id: number) => invoke<Person>("get_person", { id }),
  searchPersons: (query: string) => invoke<number[]>("search_persons", { query }),
  newPerson: (fields: PersonFields) => invoke<number>("new_person", { fields }),
  /** `base`: the fields as they were when the edition began (it fails with "stale" if they are others now: edit.ts) */
  updatePerson: (id: number, fields: PersonFields, base?: PersonFields, over?: boolean) => invoke<void>("update_person", { id, fields, base, over }),
  /** to the bin */
  deletePerson: (id: number) => invoke<void>("delete_person", { id }),
  listGone: () => invoke<GonePerson[]>("list_gone"),
  restorePerson: (id: number) => invoke<void>("restore_person", { id }),
  purgePersons: (ids: number[]) => invoke<void>("purge_persons", { ids }),
  mergePersons: (into: number, from: number[]) => invoke<void>("merge_persons", { into, from }),
  movePerson: (id: number, place: TreePlace) => invoke<void>("move_person", { id, place }),
  setTreeKind: (id: number, kind: TreeKind) => invoke<void>("set_tree_kind", { id, kind }),
  /** writes guru and disciple in both records; returns how many changed */
  setLinks: (id: number, links: [number, TreeKind][]) => invoke<void>("set_links", { id, links }),
  /** the drawn tree as an SVG file */
  saveTreeSvg: (path: string, svg: string) => invoke<void>("save_tree_svg", { path, svg }),
  /** the group records are drawn in, in the tree ("" = none) */
  setTreeGroup: (ids: number[], group: string) => invoke<number>("set_tree_group", { ids, group }),
  /** a word on a line and «disputed»: to its guru in the tree (guru null) or to another guru / relative */
  setLineInfo: (id: number, guru: number | null, note: string, disputed: boolean) => invoke<number>("set_line_info", { id, guru, note, disputed }),
  /** its relatives drawn in the tree: [relative, «son»…] (replaces the list) */
  setFamily: (id: number, relatives: [number, string][]) => invoke<void>("set_family", { id, relatives }),
  treeMarks: () => invoke<string>("tree_marks").then((s) => JSON.parse(s) as Marks),
  setTreeMarks: (marks: Marks) => invoke<void>("set_tree_marks", { marks: JSON.stringify(marks) }),
  /** the written lecture linked to each recording of «Audios» (key: file name in lower case) */
  audioTexts: () => invoke<string>("audio_texts").then((s) => JSON.parse(s) as AudioTexts),
  audioLists: () => invoke<string>("audio_lists").then((s) => JSON.parse(s) as AudioList[]),
  setAudioLists: (lists: AudioList[]) => invoke<void>("set_audio_lists", { lists: JSON.stringify(lists) }),
  setAudioTexts: (links: AudioTexts) => invoke<void>("set_audio_texts", { links: JSON.stringify(links) }),
  relate: (disciple: number, guru: number, kind: TreeKind, oldGuru: number | null) => invoke<number>("relate", { disciple, guru, kind, oldGuru }),
  unrelate: (disciple: number, guru: number) => invoke<number>("unrelate", { disciple, guru }),
  syncTree: (write: boolean) => invoke<SyncChange[]>("sync_tree", { write }),
  /** what record `id` says about `other`, written in `other` too */
  completeBack: (id: number, other: number) => invoke<SyncChange[]>("complete_back", { id, other }),
  checkData: () => invoke<Issue[]>("check_data"),
  setPersonPhoto: (id: number, path: string) => invoke<void>("set_person_photo", { id, path }),
  /** a picture pasted with Ctrl+V */
  setPersonPhotoBytes: (id: number, data: number[], ext: string) => invoke<void>("set_person_photo_bytes", { id, data, ext }),
  /** the cover of a text (a book): a picture of the PC */
  setDocCover: (docId: number, path: string) => invoke<void>("set_doc_cover", { docId, path }),
  removePersonPhoto: (id: number) => invoke<void>("remove_person_photo", { id }),

  createDoc: (personId: number | null, title: string, collection: string) =>
    invoke<number>("create_doc", { personId, title, collection }),
  saveSection: (docId: number, ordinal: number, text: string) => invoke<void>("save_section", { docId, ordinal, text }),
  /** a part of a text and its title, date… at once (all of it is saved or nothing); `base`: the part as it was, as in updatePerson */
  saveText: (docId: number, part: { ordinal: number; text: string; base: string } | null, meta: DocMeta | null, over = false) =>
    invoke<void>("save_text", { docId, ordinal: part?.ordinal, text: part?.text, base: part?.base, meta, over }),
  /** a section's text exactly as given (no re-cutting at its headings; the earlier version is kept) */
  setSectionText: (docId: number, ordinal: number, text: string) => invoke<void>("set_section_text", { docId, ordinal, text }),
  moveText: (docId: number, fragment: string, toPerson: number, title: string) => invoke<number>("move_text", { docId, fragment, toPerson, title }),
  /** takes the piece out of its text (whole lines; earlier version kept) and gives it back as written */
  cutText: (docId: number, fragment: string) => invoke<string>("cut_text", { docId, fragment }),
  updateDoc: (docId: number, meta: DocMeta) => invoke<void>("update_doc", { docId, meta }),
  setDocTag: (docId: number, tag: string, on: boolean) => invoke<void>("set_doc_tag", { docId, tag, on }),
  /** the pictures a Markdown note of a library embeds: their paths in the library (null: not found) */
  libraryAttachments: (id: number, rel: string, names: string[]) => invoke<(string | null)[]>("library_attachments", { id, rel, names }),
  /** a web page in the window's browser view (web.rs), at that place (CSS pixels) */
  webOpen: (url: string, r: { x: number; y: number; w: number; h: number }) => invoke<void>("web_open", { url, ...r }),
  webBounds: (r: { x: number; y: number; w: number; h: number }) => invoke<void>("web_bounds", r),
  webHide: () => invoke<void>("web_hide"),
  webShow: () => invoke<void>("web_show"),
  webGo: (dir: "back" | "fwd" | "reload") => invoke<void>("web_go", { dir }),
  webCurrent: () => invoke<string | null>("web_current"),
  /** a book to another library, and among the song books or not (null: as its folder and its title say) */
  placeBook: (docId: number, dir: string, songs: boolean | null) => invoke<void>("place_book", { docId, dir, songs }),
  renameFolder: (dir: string, name: string) => invoke<void>("rename_folder", { dir, name }),
  trashFolder: (dir: string) => invoke<number>("trash_folder", { dir }),
  trashDoc: (docId: number) => invoke<void>("trash_doc", { docId }),
  restoreDoc: (docId: number) => invoke<void>("restore_doc", { docId }),
  listTrash: () => invoke<Trashed[]>("list_trash"),
  purgeDocs: (ids: number[]) => invoke<void>("purge_docs", { ids }),

  listBookmarks: () => invoke<Bookmark[]>("list_bookmarks"),
  addBookmark: (docId: number, ordinal: number, note: string, line?: Underline) => invoke<number>("add_bookmark", { docId, ordinal, note, line: line ?? null }),
  updateBookmark: (id: number, note: string, colour?: string) => invoke<void>("update_bookmark", { id, note, colour: colour ?? null }),
  deleteBookmark: (id: number) => invoke<void>("delete_bookmark", { id }),

  saveOriginal: (docId: number, path: string) => invoke<void>("save_original", { docId, path }),
  openOriginal: (docId: number) => invoke<void>("open_original", { docId }),
  /** the PDF on the PC a text came from (its Calibre book), if it is there */
  docSourcePdf: (id: number) => invoke<string | null>("doc_source_pdf", { id }),
  /** the EPUB made of a book, to be read outside the app (same: the text of the app is the one of the EPUB) */
  docEpub: (id: number) => invoke<{ path: string; same: boolean } | null>("doc_epub", { id }),
  openEpub: (id: number) => invoke<void>("open_epub", { id }),
  /** the chapters that its EPUB has, and the first words of each */
  epubChapters: (id: number) => invoke<{ title: string; text: string }[]>("epub_chapters", { id }),
  /** the texts that have an EPUB */
  listEpubs: () => invoke<{ id: number; same: boolean }[]>("list_epubs"),
  /** a file shown selected in the Windows Explorer */
  revealFile: (path: string) => invoke<void>("reveal_file", { path }),
  /** where the Whisper Library of Calibre is (the PDFs of the books loaded from it) */
  getCalibreLibrary: () => invoke<{ path: string; ok: boolean; isDefault: boolean }>("get_calibre_library"),
  /** null: back to the usual place */
  setCalibreLibrary: (path: string | null) => invoke<void>("set_calibre_library", { path }),
  /** the chapters found in a book kept by pages, as they were written down (null: not looked for, or the text has changed) */
  getChapters: (id: number) => invoke<string | null>("get_chapters", { id }),
  setChapters: (id: number, list: string) => invoke<void>("set_chapters", { id, list }),
  exportDoc: (docId: number, path: string) => invoke<void>("export_doc", { docId, path }),
  backup: (path: string) => invoke<void>("backup", { path }),
  backupSettings: () => invoke<BackupSettings>("backup_settings"),
  setBackupSettings: (days: number, keep: number) => invoke<void>("set_backup_settings", { days, keep }),
  listCopies: () => invoke<{ dir: string; copies: BackupCopy[] }>("list_copies"),
  backupNow: () => invoke<string>("backup_now"),
  deleteCopy: (path: string) => invoke<void>("delete_copy", { path }),
  /** returns the copy kept of what there was before */
  restoreCopy: (path: string) => invoke<string>("restore_copy", { path }),
  listVersions: (kind: "doc" | "person" | "place", target: number) => invoke<Version[]>("list_versions", { kind, target }),
  restoreVersion: (id: number) => invoke<void>("restore_version", { id }),
  versionsSize: () => invoke<[number, number]>("versions_size"),
  clearVersions: () => invoke<void>("clear_versions"),
  fillGather: () => invoke<number>("fill_gather"),
  fillList: () => invoke<Proposal[]>("fill_list"),
  fillAccept: (ids: number[]) => invoke<number>("fill_accept", { ids }),
  fillReject: (ids: number[]) => invoke<void>("fill_reject", { ids }),
  aiStatus: () => invoke<AiStatus>("ai_status"),
  aiStart: (limit: number | null) => invoke<void>("ai_start", { limit }),
  aiStop: () => invoke<void>("ai_stop"),
  aiPull: () => invoke<void>("ai_pull"),
  aiSetModel: (name: string) => invoke<void>("ai_set_model", { name }),
  upcoming: (date: Date, count: number) =>
    invoke<CalDay[]>("upcoming", { y: date.getFullYear(), m: date.getMonth() + 1, d: date.getDate(), count }),
  lunarLabel: (text: string) => invoke<string | null>("lunar_label", { text }),
  importCalendar: (path: string) => invoke<number>("import_calendar", { path }),
  calendarInfo: () => invoke<CalendarInfo>("calendar_info"),
  clearCalendar: () => invoke<void>("clear_calendar"),
  timeline: () => invoke<LifeSpan[]>("timeline"),
  overview: () => invoke<OverviewPerson[]>("overview"),
  chronicle: () => invoke<ChronicleEntry[]>("chronicle"),
  exportMarkdown: (dir: string) => invoke<void>("export_markdown", { dir }),
  exportPerson: (id: number, path: string) => invoke<void>("export_person", { id, path }),
  addPersonImages: (id: number, paths: string[]) => invoke<number>("add_person_images", { id, paths }),
  removePersonImage: (imageId: number) => invoke<void>("remove_person_image", { imageId }),
  renamePersonImage: (imageId: number, name: string) => invoke<void>("rename_person_image", { imageId, name }),
  imageAsPhoto: (imageId: number) => invoke<void>("image_as_photo", { imageId }),
  reviewDocs: () => invoke<{ empty: ReviewDoc[]; oddTitles: ReviewDoc[] }>("review_docs"),
  markDistinct: (ids: number[]) => invoke<void>("mark_distinct", { ids }),
  listDistinct: () => invoke<[number, number][]>("list_distinct"),
  listPlaces: () => invoke<Place[]>("list_places"),
  /** «Galería»: every picture of the records and the places, with its size */
  listPictures: () => invoke<Picture[]>("list_pictures"),
  savePlace: (id: number | null, fields: PlaceFields, base?: PlaceFields, over?: boolean) => invoke<number>("save_place", { id, fields, base, over }),
  deletePlace: (id: number) => invoke<void>("delete_place", { id }),
  setPlacePhoto: (id: number, path: string) => invoke<void>("set_place_photo", { id, path }),
  removePlacePhoto: (id: number) => invoke<void>("remove_place_photo", { id }),
  addPlaceImages: (id: number, paths: string[]) => invoke<number>("add_place_images", { id, paths }),
  removePlaceImage: (imageId: number) => invoke<void>("remove_place_image", { imageId }),
  placeImageAsPhoto: (imageId: number) => invoke<void>("place_image_as_photo", { imageId }),
  renamePlaceImage: (imageId: number, name: string) => invoke<void>("rename_place_image", { imageId, name }),
  getLibrary: (id: number) => invoke<LibraryView>("get_library", { id }),
  setLibraryFolder: (id: number, folder: string | null) => invoke<void>("set_library_folder", { id, folder }),
  /** recordings of the PC copied to the library's folder, in that of who sings: their paths inside it */
  libraryAddAudio: (id: number, files: string[], singer: string) => invoke<string[]>("library_add_audio", { id, files, singer }),
  libraryIds: () => invoke<number[]>("library_ids"),
  /** how long each recording of a library lasts (seconds; 0 = not known), read once and kept next to the database */
  buildVerseIndex: () => invoke<{ verses: number; in_several_texts: number }>("build_verse_index"),
  /** «Diccionario»: what the glossaries and the verses say of a word */
  lookUpWord: (word: string) => invoke<WordAnswer>("look_up_word", { word }),
  verseIndexStatus: () => invoke<{ verses: number; stale: boolean; age_hours: number }>("verse_index_status"),
  searchVerseIndex: (query: string, limit = 40) => invoke<VerseHit[]>("search_verse_index", { query, limit }),
  /** a reference to a work that is not whole in the books of verses («cb madhya 28.200»), or to a chapter of it */
  versesTyped: (query: string) => invoke<{ work: string; nums: number[]; verses: VerseHit[] } | null>("verses_typed", { query }),
  /** the verses at these places of the books of verses: [text, part] */
  verseCards: (places: [number, number][]) => invoke<VerseHit[]>("verse_cards", { places }),
  /** a verse by its number in the index (null: it is not there any more) */
  verseOne: (id: number, work?: string) => invoke<VerseHit | null>("verse_one", { id, work }),
  /** the verses before and after it, in its work */
  verseSteps: (id: number, work?: string) => invoke<[VerseStep | null, VerseStep | null]>("verse_steps", { id, work }),
  /** the translation that the user writes for it (empty: it is taken away) */
  verseOwnSet: (v: VerseHit, text: string, source: string) => invoke<void>("verse_own_set", { id: v.id || null, verse: v.best, reference: v.reference, text, source }),
  /** what a book says about a verse, in its own words */
  verseComment: (c: VerseComment) => invoke<string>("verse_comment", { doc: c.from.doc_id, from: [c.from.ordinal, c.at], to: [c.ordinal_to, c.to] }),
  /** the works that are not among the books of verses, and are known from the texts (the Caitanya-bhāgavata…) */
  verseWorks: () => invoke<VerseWork[]>("verse_works"),
  workVerses: (work: string, chapter?: string) => invoke<VerseHit[]>("work_verses", { work, chapter }),
  /** the books made of verses: the Ślokāmṛtam by its chapters, the Gauḍīya-gīti-guccha by its songs */
  verseSets: () => invoke<VerseSet[]>("verse_sets"),
  verseSetSection: (doc: number, ordinal: number) => invoke<SetItem[]>("verse_set_section", { doc, ordinal }),
  /** «Temas»: what the sections of the books of verses that go by topics speak of */
  verseTopics: () => invoke<Topics[]>("verse_topics"),
  /** the texts that quote the verses of some of those sections [book, section], those that are more about them first */
  versesQuotedIn: (sections: [number, number][]) => invoke<{ doc_id: number; verses: number; at: number; score: number }[]>("verses_quoted_in", { sections }),
  /** the verse of the day: one of those in the texts of that record or, if there is none, one of the most quoted */
  verseOfDay: (person: number | null, day: number) => invoke<{ verse: VerseHit; theirs: boolean } | null>("verse_of_day", { person, day }),
  audioDurations: (id: number) => invoke<Record<string, number>>("audio_durations", { id }),
  /** `later`: books that are not read now (the app has their text) */
  libraryIndex: (id: number, later?: string[]) => invoke<{ files: number; changed: number }>("library_index", { id, later: later ?? null }),
  findEverywhere: (query: string, prefix: boolean, filesOnly: boolean) => invoke<FoundEverywhere>("find_everywhere", { query, prefix, filesOnly }),
  /** the extracts of what is on screen (HTML, with <mark>): of texts [text, part] and of files [library, file, where] */
  findExtracts: (terms: Term[], docs: [number, number][], files: [number, string, number][]) => invoke<[string[], string[]]>("find_extracts", { terms, docs, files }),
  docSamples: () => invoke<Bookish>("doc_samples"),
  librarySearch: (id: number, query: string) => invoke<LibHit[]>("library_search", { id, query }),
  libraryOpen: (id: number, rel: string) => invoke<void>("library_open", { id, rel }),
  unmarkDistinct: (a: number, b: number) => invoke<void>("unmark_distinct", { a, b }),
  /** merges into a record that can be undone (newest first): the names that went away */
  listMerges: (person: number) => invoke<{ id: number; saved: string; names: string[] }[]>("list_merges", { person }),
  undoMerge: (id: number) => invoke<void>("undo_merge", { id }),
  setTag: (ids: number[], tag: string, on: boolean) => invoke<void>("set_tag", { ids, tag, on }),
  openExternal: (target: string) => invoke<void>("open_external", { target }),
  replacePreview: (spec: ReplaceSpec) => invoke<ReplacePreview>("replace_preview", { spec }),
  replaceApply: (spec: ReplaceSpec) => invoke<void>("replace_apply", { spec }),
  slimLibrary: (what: Slim) => invoke<void>("slim_library", { what }),
  /** one text per record: all records (null) or one */
  joinTexts: (personId: number | null, order: number[] | null = null) => invoke<void>("join_texts", { personId, order }),
  diacriticSuggestions: () => invoke<DiacriticSuggestion[]>("diacritic_suggestions"),
  semanticStatus: () => invoke<SemanticStatus>("semantic_status"),
  semanticIndex: () => invoke<void>("semantic_index"),
  semanticStop: () => invoke<void>("semantic_stop"),
  semanticPull: () => invoke<void>("semantic_pull"),
  semanticSearch: (params: SearchParams) => invoke<SearchResult>("semantic_search", { params }),

  /** Convert a PDF file to text with optional Balaram→IAST encoding */
  convertPdf: (path: string, applyBalaram: boolean, force = false) => invoke<PdfConvertResult>("convert_pdf", { path, applyBalaram, force }),
  /** is the good converter on this PC? (the workshop of books) */
  convertReady: () => invoke<boolean>("convert_ready"),
  /** reads a PDF with it, whatever it is made of; the event «convert-book» says how it goes. Stopped: the error is empty */
  convertBook: (path: string) => invoke<Converted>("convert_book", { path }),
  convertStop: () => invoke<void>("convert_stop"),
  /** puts in the library the book that was read, and makes its EPUB */
  convertAdd: (key: string, title: string, author: string) => invoke<{ id: number; epub: string | null; failed: string | null }>("convert_add", { key, title, author }),
  /** Write a UTF-8 text file to disk */
  writeTextFile: (path: string, text: string) => invoke<void>("write_text_file", { path, text }),
  /** Add a whole book (title + sections) to the library; replaces if same source */
  putBook: (args: {
    collection: string; dir: string; title: string; date: string | null;
    source: string; sections: BookSection[]; cover: string | null;
  }) => invoke<number>("put_book", args),
};

// ---- PDF convertor

export interface PdfConvertResult {
  text: string;
  pages: number;
  is_balaram: boolean;
}

/** A PDF that was read, before it goes into the library. */
export interface Converted {
  key: string;
  /** its letters were good; it had letters of its own; or they were photos of the pages */
  kind: "listo" | "letras" | "foto";
  pages: number;
  title: string;
  author: string;
  /** the part of its words that are known, 0–1 */
  quality: number;
  verses: number;
  parts: number;
  preview: string;
}

export interface BookSection {
  heading: string | null;
  text: string;
}

// ---- find and replace / diacritics

export interface ReplaceScope {
  texts: boolean;
  titles: boolean;
  persons: boolean;
}

export interface ReplaceSpec {
  find: string;
  replace: string;
  regex: boolean;
  caseSensitive: boolean;
  wholeWord: boolean;
  /** whole words instead of find/replace: [plain, with diacritics] */
  words: [string, string][];
  scope: ReplaceScope;
}

export interface ReplaceSample {
  docId: number | null;
  personId: number | null;
  ordinal: number;
  label: string;
  before: string;
  old: string;
  new: string;
  after: string;
}

export interface ReplacePreview {
  total: number;
  texts: number;
  titles: number;
  persons: number;
  samples: ReplaceSample[];
}

export interface Replaced {
  total: number;
  texts: number;
  titles: number;
  persons: number;
  backup: string;
}

export interface DiacriticSuggestion {
  word: string;
  proposed: string;
  count: number;
  texts: number;
  source: "dict" | "library";
  others: string[];
  doubtful: boolean;
  example: string;
}

// ---- take less space

export interface Slim {
  covers: boolean;
  pdfText: boolean;
  originals: boolean;
}

export interface Slimmed {
  covers: number;
  converted: number;
  originals: number;
  before: number;
  after: number;
  backup: string;
}

export interface Proposal {
  id: number;
  personId: number;
  person: string;
  field: string;
  value: string;
  source: string;
  evidence: string;
  toTree: boolean;
}

export interface VersionsCleared {
  count: number;
  before: number;
  after: number;
  backup: string;
}

export interface Joined {
  persons: number;
  docs: number;
  repeated: number;
  backup: string;
}

// ---- search by meaning

export interface SemanticStatus {
  ollama: boolean;
  model: boolean;
  pieces: number;
  indexed: string;
  busy: boolean;
  done: number;
  total: number;
}

export interface SemanticDone {
  added: number;
  pieces: number;
  millis: number;
  stopped: boolean;
}

/** filling in records with the local AI */
export interface AiStatus {
  ollama: boolean;
  model: boolean;
  modelName: string;
  /** downloaded language models */
  installed: string[];
  /** suggested models: [name, size] */
  suggested: [string, string][];
  busy: boolean;
  done: number;
  total: number;
  current: string;
  /** records already read */
  read: number;
}

export interface AiDone {
  records: number;
  proposals: number;
  failed: number;
  stopped: boolean;
}

export interface PullProgress {
  status: string;
  completed: number;
  total: number;
}

/** URL of a file stored in the database (cover image, original PDF, or a record's picture by person id). */
/** «Audios» (18-11-2026): a recording's written lecture — a text of the database (ord: its part, for a book like the
 *  Anthology whose chapters are lectures) —, the title given to it by hand, and the lectures of that day that are not
 *  its own («doc» or «doc:ord»). */
export type AudioTexts = Record<string, { doc?: number; ord?: number; title?: string; hide?: string[]; fav?: boolean; heard?: boolean; marks?: AudioMark[] }>;
/** one of Whisper's own lists of recordings: its recordings by their key (file name in lower case), in order */
export type AudioList = { id: string; name: string; items: string[] };
/** a moment marked in a recording (seconds) with a note */
export type AudioMark = { t: number; note?: string };
/** «Audios»: its folder is the library number 0 (`lib/0/…`). */
export const AUDIOS_LIB = 0;
/** «Vídeos» (21-11-2026): its folder is the library number -1 (not a record: they are all > 0). */
export const VIDEOS_LIB = -1;
/** the recordings of the songs (26-12-2026): their folder, with one for each singer, is the library number -2 */
export const SONGS_LIB = -2;

/** A file of a record's library (a folder on the PC linked to it). */
export interface LibEntry {
  /** path inside the folder, with «/» */
  rel: string;
  name: string;
  /** its sub-folder («» = the folder itself) */
  dir: string;
  kind: "book" | "page" | "audio" | "video" | "image" | "subtitle" | "other";
  size: number;
  /** a video's subtitles */
  subs: string | null;
  /** a book's cover («cover.jpg» of its own folder, as Calibre keeps them) */
  cover: string | null;
  /** a book's title from its Calibre folder or «metadata.opf» */
  title: string | null;
}
export interface LibraryView {
  folder: string | null;
  entries: LibEntry[];
  indexed: number;
  missing: boolean;
}
export interface LibHit {
  rel: string;
  /** page of a book, piece of a written lecture, second of a video's subtitles */
  at: number;
  snippet: string;
}
/** What has the words looked for, in everything there is («Advanced search»): each text and each file once, with its best place. */
export interface FoundEverywhere {
  docs: { doc: number; ordinal: number; times: number; score: number }[];
  /** `lib`: the record whose library it is in */
  files: { lib: number; rel: string; at: number; times: number; score: number }[];
  persons: number[];
  terms: Term[];
  /** the words as one phrase, for the extracts */
  phrase: Term[];
  also: string[];
}
/** of each text: its number, how it begins, and a piece of its middle */
export type Bookish = [number, string, string][];
/** The address the window reads a library file at (with byte ranges: a video can jump). */
export function libUrl(id: number, rel: string): string {
  const path = rel.split("/").map(encodeURIComponent).join("/");
  return navigator.userAgent.includes("Windows") ? `http://bio.localhost/lib/${id}/${path}` : `bio://localhost/lib/${id}/${path}`;
}

/** The address of the PDF on the PC a text came from (its Calibre book; with byte ranges). */
export function srcPdfUrl(docId: number): string {
  return navigator.userAgent.includes("Windows") ? `http://bio.localhost/src/${docId}` : `bio://localhost/src/${docId}`;
}

export function fileUrl(role: "cover" | "original" | "photo" | "image" | "placephoto" | "placeimage", docId: number): string {
  return navigator.userAgent.includes("Windows") ? `http://bio.localhost/${role}/${docId}` : `bio://localhost/${role}/${docId}`;
}

/** The disciples of each guru in the order shown in the trees: first those
 *  without disciples, then those whose line goes on; each group in the order
 *  given by dragging. `kids` has an entry only for records with disciples. */
export function sortDisciples(kids: Map<number | null, PersonListItem[]>) {
  for (const list of kids.values()) list.sort((a, b) => Number(kids.has(a.id)) - Number(kids.has(b.id)) || a.tree!.pos - b.tree!.pos);
}

/** Stable pastel hue per collection name. */
export function hueOf(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return (h * 137) % 360;
}

/** the texts of a folder of the library (with its subfolders: the written lectures are by year) that say these words */
export const searchIn = (query: string, dir: string, limit: number) =>
  api.search({ query, titlesOnly: false, prefix: true, sort: "relevance", collections: [], dir, docId: null, personId: null, offset: 0, limit });

export interface VerseSource {
  doc_id: number;
  ordinal: number;
  title: string;
}
/** a piece of a book: from a letter of a part to a letter of another one (`api.verseComment` gives its words) */
export interface VerseComment {
  from: VerseSource;
  at: number;
  ordinal_to: number;
  to: number;
  /** the purport of that very verse, in its own book */
  own: boolean;
}
export interface VerseStep {
  id: number;
  reference: string;
}
export interface VerseWork {
  work: string;
  verses: number;
  /** its chapters with how many verses each has; none: it is read in one go */
  chapters: [string, number][];
}
/** a book made of verses (verse_sets.rs), as its headings say */
export interface VerseSet {
  doc: number;
  title: string;
  /** each section is a song, with its author */
  songs: boolean;
  verses: number;
  parts: SetPart[];
}
export interface SetPart {
  /** «Chapter 5 – Nityānanda, Advaita…», «Śrī Gaurāṅga» */
  name: string;
  verses: number;
  sections: SetSection[];
}
export interface SetSection {
  ordinal: number;
  /** what several of them have in common («Prayers for Mercy»), or "" */
  group: string;
  /** "" in a chapter that is not divided */
  name: string;
  author: string;
  /** how a song begins; "" in the books that are not of songs */
  first: string;
  /** its first lines, that tell it from another one that begins the same */
  begins: string;
  verses: number;
}
/** the titles of a section of a book of verses, in their order, and how many verses each one has («»: those before any title) */
export interface Topics {
  doc: number;
  ordinal: number;
  titles: [string, number][];
}
export type SetItem =
  | { kind: "title"; text: string }
  | { kind: "note"; text: string }
  | {
      kind: "verse";
      /** its reference, or its number in the song */
      label: string;
      lines: string;
      /** its other references */
      refs: string | null;
      synonyms: string | null;
      translation: string | null;
      /** in the index of verses (null: it is not there) */
      id: number | null;
    };
/** a verse, once: from the book it comes from, with its translation and every text that quotes it (verse_index.rs) */
/** where a word is said: a verse of the books of verses or, with `verse_id`, one of the index of verses */
export interface WordPlace {
  doc_id: number;
  ordinal: number;
  verse_id: number;
  /** «SB 1.2.6», or its first words */
  label: string;
  book: string;
}
export interface WordEntry {
  word: string;
  /** 0: the one typed; 1: a form of it («ratiḥ»); 2: made with it («kṛṣṇa-rati») */
  rank: number;
  /** in how many verses */
  uses: number;
  senses: { meaning: string; uses: number; places: WordPlace[] }[];
  /** meanings that are not sent */
  more: number;
}
export interface WordAnswer {
  glossary: { word: string; text: string; rank: number; doc_id: number; ordinal: number; book: string }[];
  words: WordEntry[];
  /** words that are not sent */
  more: number;
}

export interface VerseHit {
  /** in the index of verses (0 = it is not there) */
  id: number;
  /** its lines */
  best: string;
  reference: string | null;
  /** its work, if it is one of those of `verseWorks` */
  work: string | null;
  /** how the work that is being read calls it, if it is not by `reference` («Brahma-saṁhitā 5.29», that in «Versos» is CC Ādi 5.22) */
  called: string | null;
  /** 2: of the books of verses · 1: of a book that names its verses · 0: as the texts that quote it say */
  sure: number;
  /** other references the books give it */
  cited: string[];
  /** its place in the books of verses */
  doc_id: number | null;
  ordinal: number | null;
  translation: string | null;
  /** the translation is of the same verse in this other book */
  translation_of: string | null;
  /** the verses that the translation is of, when the book has one for several («SB 12.1.6-8») */
  group: string | null;
  /** the text of the library it is taken from */
  translation_from: VerseSource | null;
  synonyms: string | null;
  synonyms_from: VerseSource | null;
  /** what other books say it means */
  notes: { lang: "es" | "en"; text: string; from: VerseSource }[];
  /** its purport first, and what other books say about it */
  comments: VerseComment[];
  /** the translation that the user has written for it, and where it is from */
  own: { text: string; source: string } | null;
  /** the other books of verses that have it */
  also: { reference: string; doc_id: number; ordinal: number }[];
  /** how many texts quote it (without the books of verses), and where */
  docs: number;
  places: { doc_id: number; ordinal: number; title: string; dir: string; heading: string | null }[];
}
