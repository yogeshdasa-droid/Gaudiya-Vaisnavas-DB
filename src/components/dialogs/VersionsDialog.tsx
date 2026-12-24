// The earlier versions of a text, a record or a tīrtha.
import { useEffect, useMemo, useState } from "react";
import { History, Undo2 } from "lucide-react";
import { api, PersonFields, Version, PlaceFields } from "../../api";
import { T } from "../../i18n";
import { ask, Modal } from "../ui";
import { placeText } from "./PlaceDialog";

/** Readable text of a version: the text itself, or the record's fields. */
function versionText(t: T, kind: "doc" | "person" | "place", data: string): string {
  try {
    if (kind === "place") return placeText(t, JSON.parse(data) as PlaceFields);
    if (kind === "doc") return (JSON.parse(data) as { text: string }[]).map((s) => s.text.trimEnd()).join("\n\n");
    const f = JSON.parse(data) as PersonFields;
    const rows: [string, string][] = [
      [t.name, f.name],
      [t.aka, f.aka],
      [t.appearance, f.appearance],
      [t.disappearance, f.disappearance],
      [t.place, f.place],
      [t.guru, f.guru],
      [t.disciples, f.disciples],
      [t.works, f.works],
      [t.tags, f.tags],
      [t.notes, f.notes],
    ];
    return rows
      .filter(([, v]) => v?.trim())
      .map(([k, v]) => `${k}: ${v}`)
      .join("\n\n");
  } catch {
    return data;
  }
}

export function VersionsDialog({
  t,
  kind,
  target,
  label,
  onClose,
  onRestored,
}: {
  t: T;
  kind: "doc" | "person" | "place";
  target: number;
  label: string;
  onClose: () => void;
  onRestored: () => void;
}) {
  const [list, setList] = useState<Version[] | null>(null);
  const [sel, setSel] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api.listVersions(kind, target).then(setList, (e) => setError(String(e)));
  }, [kind, target]);
  const cur = list?.[sel];
  const text = useMemo(() => (cur ? versionText(t, kind, cur.data) : ""), [cur, kind, t]);

  const restore = async () => {
    if (!cur || !(await ask(t.restoreVersionConfirm))) return;
    setBusy(true);
    try {
      await api.restoreVersion(cur.id);
      onRestored();
    } catch (e) {
      setError(String(e));
      setBusy(false);
    }
  };

  return (
    <Modal
      wide
      title={t.versionsTitle(label)}
      icon={<History size={18} />}
      onClose={onClose}
      footer={
        <>
          <span className="muted small grow">{t.versionsHint}</span>
          <button className="btn ghost" onClick={onClose}>
            {t.close}
          </button>
          <button className="btn" disabled={!cur || busy} onClick={restore}>
            {busy ? <span className="spinner light" /> : <Undo2 size={15} />} {t.restoreVersion}
          </button>
        </>
      }
    >
      {list && list.length === 0 ? (
        <p className="muted">{t.noVersions}</p>
      ) : (
        <div className="versions">
          <div className="version-list">
            {list?.map((v, i) => (
              <button key={v.id} className={i === sel ? "on" : ""} onClick={() => setSel(i)}>
                <strong>{v.saved}</strong>
                {v.label !== label && <em>{v.label}</em>}
              </button>
            ))}
          </div>
          <pre className="version-text">{text}</pre>
        </div>
      )}
      {error && <div className="error-box">{error}</div>}
    </Modal>
  );
}
