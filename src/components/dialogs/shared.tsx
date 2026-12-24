// What several dialogs use: choosing a record or a collection, Ctrl+S.
import { useEffect, useMemo, useState } from "react";
import { UserPlus, UserRound, X } from "lucide-react";
import { api, EMPTY_PERSON, PersonListItem } from "../../api";
import { T } from "../../i18n";
import { askText } from "../ui";
import { foldName } from "../Sidebar";

export function useCtrlS(enabled: boolean, save: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === "s") {
        e.preventDefault();
        if (enabled) save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
}

export function filterPersons(persons: PersonListItem[], q: string, limit = 40): PersonListItem[] {
  const words = foldName(q).split(" ").filter(Boolean);
  if (!words.length) return [];
  return persons.filter((p) => words.every((w) => ` ${foldName(`${p.name} ${p.aka}`)}`.includes(` ${w}`))).slice(0, limit);
}

/** The person a text belongs to: an existing record, a new one, or none. */
export type PersonChoice = { id: number | null; newName?: string };

export function PersonPicker({ t, persons, value, onChange }: { t: T; persons: PersonListItem[]; value: PersonChoice; onChange: (v: PersonChoice) => void }) {
  const current = value.id ? persons.find((p) => p.id === value.id)?.name ?? "" : value.newName ?? "";
  const [q, setQ] = useState(current);
  const [open, setOpen] = useState(false);
  const matches = useMemo(() => filterPersons(persons, q, 12), [persons, q]);
  const exact = matches.some((m) => foldName(m.name) === foldName(q));
  return (
    <div className="picker">
      <input
        value={q}
        placeholder={t.personPlaceholder}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
          if (!e.target.value.trim()) onChange({ id: null });
        }}
      />
      {value.id || value.newName ? (
        <button
          className="icon-btn picker-clear"
          title={t.noPerson}
          onClick={() => {
            setQ("");
            onChange({ id: null });
          }}
        >
          <X size={14} />
        </button>
      ) : null}
      {open && q.trim() && (
        <div className="picker-list">
          {matches.map((m) => (
            <button
              key={m.id}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setQ(m.name);
                setOpen(false);
                onChange({ id: m.id });
              }}
            >
              <UserRound size={13} /> {m.name}
              {m.aka && <em>{m.aka}</em>}
            </button>
          ))}
          {!exact && (
            <button
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setOpen(false);
                onChange({ id: null, newName: q.trim() });
              }}
            >
              <UserPlus size={13} /> {t.personNew(q.trim())}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export async function resolveChoice(c: PersonChoice): Promise<number | null> {
  if (c.id) return c.id;
  if (c.newName) return api.newPerson({ ...EMPTY_PERSON, name: c.newName });
  return null;
}

const NEW_COLLECTION = "__new_collection__";

/** The collections there are, and a new one. */
export function CollectionPicker({ t, collections, value, onChange }: { t: T; collections: string[]; value: string; onChange: (v: string) => void }) {
  const list = collections.includes(value) || !value ? collections : [...collections, value];
  return (
    <select
      value={value}
      onChange={(e) => {
        if (e.target.value !== NEW_COLLECTION) return onChange(e.target.value);
        void askText(t.newCollectionPrompt).then((name) => name && onChange(name.split("/").join("-")));
      }}
    >
      {list.map((c) => (
        <option key={c} value={c}>
          {c}
        </option>
      ))}
      <option value={NEW_COLLECTION}>{t.newCollection}</option>
    </select>
  );
}

/** The first line of a piece, without Markdown marks, as the title of its new
 *  text (so the parts of a record do not all get the record's name). */
export function firstLine(fragment: string): string {
  const line = fragment
    .split("\n")
    .map((l) => l.replace(/^[\s#>*\-+]+|[*_`]+/g, "").trim())
    .find((l) => l) ?? "";
  if (line.length <= 80) return line.replace(/[.:,;]$/, "");
  const cut = line.slice(0, 80);
  return cut.slice(0, cut.lastIndexOf(" ") > 40 ? cut.lastIndexOf(" ") : 80) + "…";
}
