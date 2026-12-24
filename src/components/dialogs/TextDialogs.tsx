// The dialogs of the texts: edit, move a part, link a name, delete, import.
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, FilePen, FileText, FolderInput, Link2, Scissors, Trash2, Upload, UserPlus, UserRound } from "lucide-react";
import { api, DocInfo, EMPTY_PERSON, PersonFields, PersonListItem, SectionText } from "../../api";
import { T } from "../../i18n";
import { ask, Modal } from "../ui";
import { saveOver } from "../../edit";
import { foldName } from "../Sidebar";
import { useCtrlS, filterPersons, PersonChoice, PersonPicker, CollectionPicker, resolveChoice, firstLine } from "./shared";

export function EditDialog({
  t,
  doc,
  section,
  persons,
  collections,
  onClose,
  onSaved,
}: {
  t: T;
  doc: DocInfo;
  section: SectionText;
  persons: PersonListItem[];
  collections: string[];
  onClose: () => void;
  onSaved: (docId: number, ordinal: number) => void;
}) {
  const [title, setTitle] = useState(doc.title);
  const [collection, setCollection] = useState(doc.collection);
  const [person, setPerson] = useState<PersonChoice>({ id: doc.personId });
  const [text, setText] = useState(section.text);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const metaDirty = title !== doc.title || collection !== doc.collection || person.id !== doc.personId || !!person.newName;
  const dirty = metaDirty || text !== section.text;

  const close = async () => {
    if (!dirty || (await ask(t.unsaved))) onClose();
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      let meta = null;
      if (metaDirty) {
        const personId = await resolveChoice(person);
        // (a new record is made only once, even if what follows fails and it is saved again)
        if (person.newName) setPerson({ id: personId });
        meta = { title, date: doc.date ?? "", collection, personId };
      }
      const part = text !== section.text ? { ordinal: section.ordinal, text, base: section.text } : null;
      if (await saveOver(t.staleAsk, (over) => api.saveText(doc.id, part, meta, over))) return onSaved(doc.id, section.ordinal);
      setError(t.staleKept);
      setBusy(false);
    } catch (e) {
      setError(String(e));
      setBusy(false);
    }
  };
  useCtrlS(dirty && !busy, save);

  return (
    <Modal
      wide
      title={t.editTitle}
      icon={<FilePen size={18} />}
      onClose={close}
      footer={
        <>
          <span className="muted small grow">
            <AlertTriangle size={13} /> {t.editWarning}
          </span>
          <button className="btn ghost" onClick={close}>
            {t.cancel}
          </button>
          <button className="btn" disabled={!dirty || busy} onClick={save}>
            {busy ? <span className="spinner light" /> : null} {t.save} <kbd className="kbd on-accent">Ctrl S</kbd>
          </button>
        </>
      }
    >
      <div className="form-grid three">
        <label>
          <span>{t.titleLabel}</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label>
          <span>{t.personLabel}</span>
          <PersonPicker t={t} persons={persons} value={person} onChange={setPerson} />
        </label>
        <label>
          <span>{t.collectionLabel}</span>
          <CollectionPicker t={t} collections={collections} value={collection} onChange={setCollection} />
        </label>
      </div>
      <label className="text-label">
        <span>
          {t.text}
          {doc.sections > 1 && <em> · {t.editSection(section.ordinal + 1, doc.sections)}</em>}
        </span>
        <textarea className="editor" value={text} spellCheck={false} onChange={(e) => setText(e.target.value)} autoFocus={!doc.size} />
      </label>
      {error && <div className="error-box">{error}</div>}
    </Modal>
  );
}

/** A piece of a text that tells of someone else (another Haridāsa…) taken
 *  to that person's record, existing or new. */
export function MoveTextDialog({
  t,
  docId,
  fragment,
  from,
  persons,
  onClose,
  onDone,
}: {
  t: T;
  docId: number;
  fragment: string;
  from: string;
  persons: PersonListItem[];
  onClose: () => void;
  onDone: (personId: number, name: string) => void;
}) {
  const [mode, setMode] = useState<"existing" | "new">("existing");
  const [q, setQ] = useState(from);
  const [chosen, setChosen] = useState<PersonListItem | null>(null);
  const [name, setName] = useState(from);
  const [title, setTitle] = useState(() => firstLine(fragment));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const matches = useMemo(() => filterPersons(persons, q, 12), [persons, q]);
  const target = mode === "new" ? name.trim() : chosen?.name ?? "";

  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      const id = mode === "new" ? await api.newPerson({ ...EMPTY_PERSON, name: name.trim() }) : chosen!.id;
      await api.moveText(docId, fragment, id, title.trim() || target);
      onDone(id, target);
    } catch (e) {
      setError(String(e));
      setBusy(false);
    }
  };

  return (
    <Modal
      title={t.moveTextTitle}
      icon={<Scissors size={18} />}
      onClose={onClose}
      footer={
        <>
          <span className="grow" />
          <button className="btn ghost" onClick={onClose}>
            {t.cancel}
          </button>
          <button className="btn" disabled={busy || !target} onClick={go}>
            {busy ? <span className="spinner light" /> : null} {t.moveTextGo}
          </button>
        </>
      }
    >
      <blockquote className="move-preview">{fragment.length > 600 ? fragment.slice(0, 600) + "…" : fragment}</blockquote>
      <div className="relate-kinds">
        <label className="check">
          <input type="radio" name="move-mode" checked={mode === "existing"} onChange={() => setMode("existing")} /> {t.moveTextExisting}
        </label>
        <label className="check">
          <input type="radio" name="move-mode" checked={mode === "new"} onChange={() => setMode("new")} /> {t.moveTextNew}
        </label>
      </div>
      {mode === "existing" ? (
        <div className="picker">
          <input value={q} placeholder={t.moveTextSearch} autoFocus onChange={(e) => (setQ(e.target.value), setChosen(null))} />
          {!chosen && matches.length > 0 && (
            <div className="picker-list static">
              {matches.map((m) => (
                <button key={m.id} onClick={() => (setChosen(m), setQ(m.name))}>
                  <UserRound size={13} /> {m.name}
                  {m.aka && <em>{m.aka}</em>}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <label className="stack">
          <span>{t.moveTextName}</span>
          <input value={name} autoFocus onChange={(e) => setName(e.target.value)} />
        </label>
      )}
      <label className="stack">
        <span>{t.moveTextDocTitle}</span>
        <input value={title} placeholder={target} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <p className="muted small">{t.moveTextHint}</p>
      {error && <div className="error-box">{error}</div>}
    </Modal>
  );
}

/** Where a name chosen in the text is: its part, and the text around it as seen. */
export interface NameSpot {
  docId: number;
  ord: number;
  name: string;
  before: string;
  after: string;
}

/**
 * The place of the chosen name in the part as written (with its Markdown): of
 * all the times the name is there (not already inside a link), the one whose
 * text around it is most like what was seen around the selection. -1: not there.
 */
export function findSpot(md: string, spot: NameSpot): { at: number; len: number } {
  const plain = (s: string) => s.replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g, "$1").replace(/[*_#>`[\]]/g, "").replace(/\s+/g, " ");
  const pattern = new RegExp(spot.name.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+"), "g");
  const seenBefore = plain(spot.before);
  const seenAfter = plain(spot.after);
  let best = { at: -1, len: 0, score: -1 };
  for (const m of md.matchAll(pattern)) {
    const at = m.index!;
    const head = md.slice(0, at);
    if (head.lastIndexOf("[[") > head.lastIndexOf("]]")) continue; // already a link
    const b = plain(md.slice(Math.max(0, at - 160), at));
    const a = plain(md.slice(at + m[0].length, at + m[0].length + 160));
    let score = 0;
    while (score < Math.min(b.length, seenBefore.length) && b[b.length - 1 - score] === seenBefore[seenBefore.length - 1 - score]) score++;
    let s2 = 0;
    while (s2 < Math.min(a.length, seenAfter.length) && a[s2] === seenAfter[s2]) s2++;
    if (score + s2 > best.score) best = { at, len: m[0].length, score: score + s2 };
  }
  return { at: best.at, len: best.len };
}

/** «Enlazar con una ficha» / «Crear ficha»: the name chosen in a text becomes
 *  a link to a record, there ([[Name#ficha-12|name]]) and, if asked, in every
 *  text (the name joins the record's other names). */
export function LinkNameDialog({
  t,
  spot,
  persons,
  create,
  onClose,
  onDone,
}: {
  t: T;
  spot: NameSpot;
  persons: PersonListItem[];
  /** begin with «a new record» */
  create: boolean;
  onClose: () => void;
  onDone: (personId: number, msg: string) => void;
}) {
  const [mode, setMode] = useState<"existing" | "new">(create ? "new" : "existing");
  const [q, setQ] = useState(spot.name);
  const [chosen, setChosen] = useState<PersonListItem | null>(null);
  const [name, setName] = useState(spot.name);
  const [everywhere, setEverywhere] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const matches = useMemo(() => filterPersons(persons, q, 12), [persons, q]);
  const target = mode === "new" ? name.trim() : chosen?.name ?? "";

  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      const [part] = await api.getSections(spot.docId, spot.ord, spot.ord);
      const { at, len } = part ? findSpot(part.text, spot) : { at: -1, len: 0 };
      if (at < 0) throw new Error(t.linkNameNotFound(spot.name));
      const id = mode === "new" ? await api.newPerson({ ...EMPTY_PERSON, name: name.trim() }) : chosen!.id;
      const label = part.text.slice(at, at + len);
      const safe = target.replace(/[[\]|#]/g, "");
      await api.saveSection(spot.docId, spot.ord, `${part.text.slice(0, at)}[[${safe}#ficha-${id}|${label}]]${part.text.slice(at + len)}`);
      // everywhere: the name as one of the record's other names
      if (mode === "existing" && everywhere) {
        const p = await api.getPerson(id);
        const aka = p.aka.split(",").map((s) => s.trim()).filter(Boolean);
        const fold = foldName(spot.name);
        if (foldName(p.name) !== fold && !aka.some((a) => foldName(a) === fold)) {
          const fields = Object.fromEntries((Object.keys(EMPTY_PERSON) as (keyof PersonFields)[]).map((k) => [k, (p as unknown as PersonFields)[k] ?? ""])) as unknown as PersonFields;
          await api.updatePerson(id, { ...fields, aka: [...aka, spot.name.trim()].join(", ") });
        }
      }
      onDone(id, mode === "new" ? t.linkNameCreated(target) : everywhere ? t.linkNameEverywhere(spot.name, target) : t.linkNameDone(target));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <Modal
      title={t.linkNameTitle}
      icon={<Link2 size={18} />}
      onClose={onClose}
      footer={
        <>
          <span className="grow" />
          <button className="btn ghost" onClick={onClose}>
            {t.cancel}
          </button>
          <button className="btn" disabled={busy || !target} onClick={go}>
            {busy ? <span className="spinner light" /> : null} {mode === "new" ? t.linkNameCreateGo : t.linkNameGo}
          </button>
        </>
      }
    >
      <blockquote className="move-preview">
        …{spot.before.slice(-60)}
        <mark>{spot.name}</mark>
        {spot.after.slice(0, 60)}…
      </blockquote>
      <div className="relate-kinds">
        <label className="check">
          <input type="radio" name="link-mode" checked={mode === "existing"} onChange={() => setMode("existing")} /> {t.moveTextExisting}
        </label>
        <label className="check">
          <input type="radio" name="link-mode" checked={mode === "new"} onChange={() => setMode("new")} /> {t.moveTextNew}
        </label>
      </div>
      {mode === "existing" ? (
        <>
          <div className="picker">
            <input value={q} placeholder={t.moveTextSearch} autoFocus onChange={(e) => (setQ(e.target.value), setChosen(null))} />
            {!chosen && matches.length > 0 && (
              <div className="picker-list static">
                {matches.map((m) => (
                  <button key={m.id} onClick={() => (setChosen(m), setQ(m.name))}>
                    <UserRound size={13} /> {m.name}
                    {m.aka && <em>{m.aka}</em>}
                  </button>
                ))}
              </div>
            )}
          </div>
          <label className="check">
            <input type="checkbox" checked={everywhere} onChange={(e) => setEverywhere(e.target.checked)} /> {t.linkNameAll}
          </label>
          <p className="muted small">{t.linkNameAllHint(spot.name)}</p>
        </>
      ) : (
        <label className="stack">
          <span>{t.moveTextName}</span>
          <input value={name} autoFocus onChange={(e) => setName(e.target.value)} />
        </label>
      )}
      <p className="muted small">{t.linkNameHint}</p>
      {error && <div className="error-box">{error}</div>}
    </Modal>
  );
}

export function TrashDialog({ t, doc, onClose, onDone }: { t: T; doc: DocInfo; onClose: () => void; onDone: () => void }) {
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal
      title={t.moveToTrash}
      icon={<Trash2 size={18} />}
      onClose={onClose}
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>
            {t.cancel}
          </button>
          <button
            className="btn"
            autoFocus
            onClick={() =>
              api
                .trashDoc(doc.id)
                .then(onDone)
                .catch((e) => setError(String(e)))
            }
          >
            <Trash2 size={15} /> {t.moveToTrash}
          </button>
        </>
      }
    >
      <p>{t.trashQuestion(doc.title)}</p>
      <p className="muted small">{t.trashDesc}</p>
      {error && <div className="error-box">{error}</div>}
    </Modal>
  );
}

export function ImportDialog({
  t,
  paths,
  person,
  onClose,
  onStarted,
}: {
  t: T;
  paths: string[];
  /** add everything to this record */
  person?: { id: number; name: string };
  onClose: () => void;
  onStarted: () => void;
}) {
  const [kinds, setKinds] = useState<("dir" | "text" | "other")[] | null>(null);
  const [collection, setCollection] = useState("");
  const [perFile, setPerFile] = useState(false);
  const [textOnly, setTextOnly] = useState(true);
  const [toPerson, setToPerson] = useState(!!person);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.pathKinds(paths).then(setKinds).catch((e) => setError(String(e)));
  }, [paths]);

  const counts = useMemo(() => {
    const k = kinds ?? [];
    return { files: k.filter((x) => x === "text").length, dirs: k.filter((x) => x === "dir").length };
  }, [kinds]);
  const usable = paths.filter((_, i) => kinds && kinds[i] !== "other");

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.importSources({
        sources: usable.map((path) => ({ path, collection })),
        personPerFile: perFile && !toPerson,
        textOnly,
        personId: toPerson && person ? person.id : null,
      });
      onStarted();
    } catch (e) {
      setError(String(e));
      setBusy(false);
    }
  };

  const nothing = kinds !== null && usable.length === 0;
  return (
    <Modal
      title={t.importTitle}
      icon={<Upload size={18} />}
      onClose={onClose}
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>
            {t.cancel}
          </button>
          <button className="btn" disabled={busy || nothing || kinds === null} onClick={run}>
            {busy && <span className="spinner light" />} {t.importButton}
          </button>
        </>
      }
    >
      <div className="import-summary">
        <FolderInput size={28} />
        <div>
          <strong>{t.importSummary(counts.files, counts.dirs) || "…"}</strong>
          <div className="paths">
            {paths.slice(0, 6).map((p) => (
              <div key={p} title={p}>
                {p}
              </div>
            ))}
            {paths.length > 6 && <div>… +{paths.length - 6}</div>}
          </div>
        </div>
      </div>
      {nothing ? (
        <div className="error-box">{t.nothingToImport}</div>
      ) : (
        <>
          <div className="form-grid">
            <label>
              <span>{t.collectionName}</span>
              <input value={collection} placeholder={t.collectionHint} onChange={(e) => setCollection(e.target.value)} />
            </label>
          </div>
          {person && (
            <label className="check block">
              <input type="checkbox" checked={toPerson} onChange={(e) => setToPerson(e.target.checked)} />
              <span>
                <UserRound size={14} /> {t.importIntoPerson(person.name)}
              </span>
            </label>
          )}
          <label className="check block">
            <input type="checkbox" checked={textOnly} onChange={(e) => setTextOnly(e.target.checked)} />
            <span>
              <FileText size={14} /> {t.textOnly}
              <em className="muted small">{t.textOnlyHint}</em>
            </span>
          </label>
          {!toPerson && (
            <label className="check block">
              <input type="checkbox" checked={perFile} onChange={(e) => setPerFile(e.target.checked)} />
              <span>
                <UserPlus size={14} /> {t.personPerFile}
                <em className="muted small">{t.personPerFileHint}</em>
              </span>
            </label>
          )}
        </>
      )}
      {error && <div className="error-box">{error}</div>}
    </Modal>
  );
}
