// The search box of the drawings: the records whose name or other names have all the words typed, the best known first.
import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { PersonListItem } from "../api";
import { T } from "../i18n";
import { relations } from "./lineageGraph";
import { foldName } from "./Sidebar";

export function PersonSearch({ t, persons, onPick, sub }: { t: T; persons: PersonListItem[]; onPick: (id: number) => void; /** what to write after the number */ sub?: (p: PersonListItem) => string }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  // how many gurus and disciples each record has: the best known first in the list
  const degree = useMemo(() => {
    const d = new Map<number, number>();
    for (const r of relations(persons)) {
      d.set(r.from, (d.get(r.from) ?? 0) + 1);
      d.set(r.to, (d.get(r.to) ?? 0) + 1);
    }
    return d;
  }, [persons]);
  const matches = useMemo(() => {
    const words = foldName(query).split(" ").filter(Boolean);
    if (!words.length) return [];
    const scored: { p: PersonListItem; s: number }[] = [];
    for (const p of persons) {
      const name = ` ${foldName(p.name)}`;
      const all = `${name} ${foldName(p.aka)}`;
      if (!words.every((w) => all.includes(` ${w}`))) continue;
      // in the name first, in the tree first, then the ones with most relations, shorter names first
      const rel = Math.min(degree.get(p.id) ?? 0, 99);
      scored.push({ p, s: (words.every((w) => name.includes(` ${w}`)) ? 0 : 4) + (p.tree ? 0 : 2) + (99 - rel) / 100 + p.name.length / 10000 });
    }
    return scored.sort((a, b) => a.s - b.s).slice(0, 14).map((x) => x.p);
  }, [query, persons, degree]);
  const pick = (id: number) => {
    onPick(id);
    setQuery("");
    setOpen(false);
  };
  return (
    <div className="lin-search">
      <Search size={15} />
      <input
        value={query}
        placeholder={t.lineageSearch}
        spellCheck={false}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && matches[0]) pick(matches[0].id);
          if (e.key === "Escape") setQuery("");
        }}
      />
      {query && (
        <button className="icon-btn" onClick={() => setQuery("")}>
          <X size={13} />
        </button>
      )}
      {open && query && (
        <div className="lin-matches">
          {matches.length === 0 && <div className="muted small lin-none">{t.lineageNoMatch}</div>}
          {matches.map((p) => (
            <button key={p.id} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(p.id)} title={p.aka || p.name}>
              <span className="name">{p.name}</span>
              <span className="muted small">
                #{p.id}
                {sub?.(p) ?? ""}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
