// «Sus líneas en el Árbol…»: what is said on the lines of a person, and its group (Whisper, 27-12-2026: until then the notes of the
// tree could not be changed on the screen). From «Linaje» — a line, or the pencil of a note — and from the menu of a person.
import { useMemo, useState } from "react";
import { GitFork } from "lucide-react";
import { api, PersonListItem } from "../../api";
import type { Lang, T } from "../../i18n";
import { groupName, keptGroup } from "../../treeGroups";
import { changed, groupsOf, linesOf, TreeLine } from "../treeLines";
import { ask, Modal } from "../ui";
import { useCtrlS } from "./shared";

export function LinesDialog({ t, lang, id, guru, persons, onClose, onDone }: { t: T; lang: Lang; id: number; /** the line it was opened from */ guru?: number; persons: PersonListItem[]; onClose: () => void; onDone: (msg: string) => void }) {
  const me = persons.find((x) => x.id === id);
  // (as it was when it was opened)
  const [was] = useState(() => (me ? linesOf(me) : []));
  const [groupWas] = useState(groupName(me?.tree?.group ?? "", lang));
  const [lines, setLines] = useState(was);
  const [group, setGroup] = useState(groupWas);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const groups = useMemo(() => groupsOf(persons).map((g) => groupName(g, lang)), [persons, lang]);
  const news = changed(was, lines);
  const dirty = news.length > 0 || group.trim() !== groupWas;
  const set = (i: number, l: Partial<TreeLine>) => setLines(lines.map((x, j) => (j === i ? { ...x, ...l } : x)));
  const close = async () => {
    if (!dirty || (await ask(t.unsaved))) onClose();
  };
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      for (const l of news) if (!(await api.setLineInfo(id, l.own ? null : l.guru, l.note, l.disputed))) throw new Error(t.lines.gone);
      if (group.trim() !== groupWas) await api.setTreeGroup([id], keptGroup(group));
      onDone(t.lines.done(me!.name));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };
  useCtrlS(dirty && !busy, save);
  if (!me) return null;
  const first = Math.max(0, lines.findIndex((l) => l.guru === guru));
  return (
    <Modal
      title={me.name}
      icon={<GitFork size={18} />}
      onClose={close}
      footer={
        <>
          <span className="grow" />
          <button className="btn ghost" onClick={close}>
            {t.cancel}
          </button>
          <button className="btn" disabled={!dirty || busy} onClick={save}>
            {busy ? <span className="spinner light" /> : null} {t.save} <kbd className="kbd on-accent">Ctrl S</kbd>
          </button>
        </>
      }
    >
      <div className="line-edits">
        {lines.map((l, i) => (
          <div key={`${l.guru}${l.kind}`} className={`line-edit${guru !== undefined && i === first ? " on" : ""}`}>
            <div className="line-edit-of">
              <strong>{persons.find((x) => x.id === l.guru)?.name ?? "?"}</strong>
              <span className="muted small">{l.kind === "family" ? t.lineageFamily : t.treeKinds[l.kind]}</span>
            </div>
            <textarea rows={2} autoFocus={i === first} value={l.note} aria-label={t.lines.note} placeholder={l.kind === "family" ? t.lines.noteFamily : t.lines.noteHint} onChange={(e) => set(i, { note: e.target.value })} />
            <label className="check">
              <input type="checkbox" checked={l.disputed} onChange={(e) => set(i, { disputed: e.target.checked })} /> {t.treeDisputed}
            </label>
          </div>
        ))}
        {me.tree && (
          <label className="line-edit-group">
            <span>{t.lines.group}</span>
            <input value={group} list="tree-groups" placeholder={t.lines.noGroup} spellCheck={false} onChange={(e) => setGroup(e.target.value)} />
            <datalist id="tree-groups">
              {groups.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
            <em className="lunar-hint">{t.lines.groupHint}</em>
          </label>
        )}
      </div>
      {error && <div className="error-box">{error}</div>}
    </Modal>
  );
}
