import { ReactNode, useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { open, save } from "@tauri-apps/plugin-dialog";
import { ArchiveRestore, ArrowDown, ArrowUp, CalendarDays, Database, FileDown, DatabaseBackup, FolderInput, FolderOpen, HelpCircle, Languages, RefreshCw, Replace, Settings as Gear, Sparkles, Trash2, Undo2, Palette, PanelLeft, UserRound } from "lucide-react";
import { api, BackupCopy, BackupSettings, CalendarInfo, DefaultSource, GonePerson, PersonListItem, Status, Trashed } from "../api";
import { ReviewPane } from "./Review";
import { FillPane } from "./Fill";
import { ClearVersionsSection, JoinSection, MeaningPane, ReplacePane, SlimSection } from "./Tools";
import { ConvertorPane } from "./Convertor";
import { checkUpdate, installUpdate } from "../update";
import { getVersion } from "@tauri-apps/api/app";
import { Lang, T } from "../i18n";
import { ask, collectionLabel, Kbd, Modal } from "./ui";
import type { ReaderStyle } from "./Reader";
import { STYLES } from "./reader/AaMenu";
import { Letter, LETTERS, setReading, useReading } from "../reading";
import { RAIL_DEFAULT, RAIL_ZONES, railEntries, RailLayout, RailPlace } from "./Rail";

/** the font of the record names: system, calligraphy (Great Vibes) or classic (Cormorant Garamond italic) */
export type TitleFont = "normal" | "script" | "classic";

export type Theme = "system" | "light" | "dark";
export type SettingsTab = "general" | "bar" | "calendar" | "data" | "backups" | "review" | "fill" | "replace" | "meaning" | "convertor" | "sources" | "trash" | "help";

const when = (secs: number, lang: Lang) => new Date(secs * 1000).toLocaleString(lang === "es" ? "es-ES" : "en-GB", { dateStyle: "medium", timeStyle: "short" });

/** This program's version and a check for a newer one. */
function UpdateCheck({ t, onToast }: { t: T; onToast: (msg: string) => void }) {
  const [version, setVersion] = useState("");
  const [busy, setBusy] = useState(false);
  const [pct, setPct] = useState<number | null | undefined>(undefined);
  useEffect(() => void getVersion().then(setVersion), []);
  const check = async () => {
    setBusy(true);
    try {
      const u = await checkUpdate();
      if (!u) onToast(t.updateNone);
      else if (u.installable) {
        if (
          await ask(`${t.updateAvailable(u.version)}

${t.updateInstallConfirm(u.version)}`)
        ) {
          setPct(null);
          await installUpdate(u.installable, (f) => setPct(f === null ? null : Math.round(f * 100)));
        }
      } else if (
        await ask(`${t.updateAvailable(u.version)}

${t.updateHint}

${t.updateDownload}?`)
      )
        await api.openExternal(u.url);
    } catch (e) {
      onToast(String(e));
      setPct(undefined);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="btn-row">
      <span className="muted">{t.versionLabel(version)}</span>
      <button className="btn ghost" disabled={busy} onClick={check}>
        {busy ? <span className="spinner" /> : <RefreshCw size={15} />} {pct !== undefined ? t.updateInstalling(pct) : t.checkUpdates}
      </button>
    </div>
  );
}

/** The imported Vaiṣṇava calendar (.ics). */
function CalendarSettings({ t, onToast, onChanged }: { t: T; onToast: (msg: string) => void; onChanged: () => void }) {
  const [info, setInfo] = useState<CalendarInfo | null>(null);
  const load = () => api.calendarInfo().then(setInfo, (e) => onToast(String(e)));
  useEffect(() => void load(), []); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = async () => {
    try {
      const path = await open({ multiple: false, filters: [{ name: "iCalendar", extensions: ["ics"] }] });
      if (typeof path !== "string") return;
      onToast(t.calendarDone(await api.importCalendar(path)));
      load();
      onChanged();
    } catch (e) {
      onToast(String(e));
    }
  };
  const clear = async () => {
    if (!(await ask(t.calendarClearConfirm))) return;
    await api.clearCalendar().catch((e) => onToast(String(e)));
    load();
    onChanged();
  };
  return (
    <Card title={t.calendarTitle}>
      <p className="muted small">
        {info && info.count > 0 && info.from && info.to ? t.calendarRange(info.count, info.from, info.to) : t.calendarNone} {t.calendarImportHint}
      </p>
      <div className="btn-row">
        <button className="btn ghost" onClick={pick}>
          <CalendarDays size={15} /> {t.calendarImport}
        </button>
        {info && info.count > 0 && (
          <button className="btn ghost" onClick={clear}>
            <Trash2 size={15} /> {t.calendarClear}
          </button>
        )}
      </div>
      {info && info.unmatched.length > 0 && (
        <details className="unmatched">
          <summary className="muted small">{t.calendarUnmatched(info.unmatched.length)}</summary>
          <ul>
            {info.unmatched.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </details>
      )}
    </Card>
  );
}

/** A block of settings with a title (a card in the Windows 11 style). */
function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="set-card">
      {title && <h3>{title}</h3>}
      {children}
    </section>
  );
}

/** One setting: its name and what it does on the left, the control on the right. */
function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="set-row">
      <div className="set-label">
        <b>{label}</b>
        {hint && <small>{hint}</small>}
      </div>
      <div className="set-control">{children}</div>
    </div>
  );
}

/** Ajustes › «Botones de la barra» (Whisper, 17-11-2026; zones 21-11-2026): in which zone each button of the bar goes
 *  (or hidden), and in what order. The rows are shown zone by zone; the arrows move a button among its neighbours. */
function RailButtons({ t, layout, onLayout }: { t: T; layout: RailLayout; onLayout: (l: RailLayout) => void }) {
  const E = railEntries(t);
  const sibs = (k: string) => layout.order.filter((x) => layout.place[x] === layout.place[k]);
  const move = (k: string, d: -1 | 1) => {
    const sb = sibs(k);
    const other = sb[sb.indexOf(k) + d];
    if (!other) return;
    const order = [...layout.order];
    const a = order.indexOf(k), b = order.indexOf(other);
    [order[a], order[b]] = [order[b], order[a]];
    onLayout({ ...layout, order });
  };
  const setPlace = (k: string, p: RailPlace) => {
    // to the end of its new place
    const order = layout.order.filter((x) => x !== k);
    const last = order.map((x, i) => [x, i] as const).filter(([x]) => layout.place[x] === p).pop();
    order.splice(last ? last[1] + 1 : order.length, 0, k);
    onLayout({ order, place: { ...layout.place, [k]: p } });
  };
  const places: RailPlace[] = [...RAIL_ZONES, "hidden"];
  const row = (k: string) => {
    const e = E[k];
    const sb = sibs(k);
    return (
      <div key={k} className={"rail-set-row" + (layout.place[k] === "hidden" ? " off" : "")} style={{ paddingLeft: 32 }}>
        <e.icon size={17} />
        <span className="rail-set-name">{e.label}</span>
        <button className="icon-btn" disabled={sb[0] === k} onClick={() => move(k, -1)} title={t.railUp}>
          <ArrowUp size={15} />
        </button>
        <button className="icon-btn" disabled={sb[sb.length - 1] === k} onClick={() => move(k, 1)} title={t.railDown}>
          <ArrowDown size={15} />
        </button>
        <select value={layout.place[k]} onChange={(ev) => setPlace(k, ev.target.value as RailPlace)}>
          {places.map((p) => (
            <option key={p} value={p}>
              {p === "hidden" ? t.railHidden : t.railZone[p]}
            </option>
          ))}
        </select>
      </div>
    );
  };
  return (
    <Card title={t.railButtons}>
      <p className="muted small">{t.railButtonsHint}</p>
      <div className="rail-set">
        {places.map((p) => {
          const keys = layout.order.filter((k) => layout.place[k] === p);
          if (!keys.length) return null;
          return [
            <div key={"h:" + p} className="rail-set-head">
              {p === "hidden" ? t.railHidden : t.railZone[p]}
            </div>,
            ...keys.map(row),
          ];
        })}
      </div>
      <div className="btn-row">
        <button className="btn ghost" onClick={() => onLayout(RAIL_DEFAULT)}>
          <Undo2 size={15} /> {t.railReset}
        </button>
      </div>
    </Card>
  );
}

/** Automatic copies, the list of saved copies, and going back to one. */
function Backups({ t, lang, onToast }: { t: T; lang: Lang; onToast: (msg: string) => void }) {
  const [settings, setSettings] = useState<BackupSettings | null>(null);
  const [copies, setCopies] = useState<{ dir: string; copies: BackupCopy[] } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    api
      .backupSettings()
      .then(setSettings)
      .catch((e) => onToast(String(e)));
    api
      .listCopies()
      .then(setCopies)
      .catch((e) => onToast(String(e)));
  };
  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps
  // the ones left over go a while after a new one is made
  useEffect(() => {
    const un = listen("copies-tidied", load);
    return () => void un.then((f) => f());
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const run = (f: () => Promise<unknown>) => async () => {
    setBusy(true);
    try {
      await f();
    } catch (e) {
      onToast(String(e));
    } finally {
      setBusy(false);
      load();
    }
  };
  const change = (days: number, keep: number) =>
    api.setBackupSettings(days, keep).then(
      () => setSettings((s) => s && { ...s, days, keep }),
      (e) => onToast(String(e)),
    );

  const restore = async (path: string, name: string) => {
    if (!(await ask(t.restoreConfirm(name)))) return;
    await api.restoreCopy(path);
    // everything on screen belongs to the old data: start again
    window.alert(t.restoredCopy);
    window.location.reload();
  };
  const saveAs = async () => {
    const day = new Date().toISOString().slice(0, 10);
    const path = await save({ defaultPath: `Gaudiya Vaisnavas DB ${day}.db`, filters: [{ name: "Gaudiya Vaisnavas DB", extensions: ["db"] }] });
    if (!path) return;
    await api.backup(path);
    onToast(t.backupDone);
  };
  const fromFile = async () => {
    const path = await open({ multiple: false, filters: [{ name: "Gaudiya Vaisnavas DB", extensions: ["db"] }] });
    if (typeof path === "string") await restore(path, path.split(/[\\/]/).pop() ?? path);
  };

  return (
    <>
      <h3>{t.autoBackup}</h3>
      {settings && (
        <>
          <div className="seg">
            {t.backupEvery.map(([d, label]) => (
              <button key={d} className={settings.days === d ? "on" : ""} onClick={() => change(d, settings.keep)}>
                {label}
              </button>
            ))}
          </div>
          <p className="muted small">
            {settings.last ? t.backupLast(when(settings.last, lang)) : t.backupNone} {t.backupAutoHint}
          </p>
          <label className="inline-field">
            {t.backupKeep}
            <select value={settings.keep} onChange={(e) => change(settings.days, Number(e.target.value))}>
              {[2, 3].map((n) => (
                <option key={n} value={n}>
                  {t.backupKeepN(n)}
                </option>
              ))}
            </select>
          </label>
          <p className="muted small">{t.backupKeepHint}</p>
        </>
      )}
      <div className="btn-row">
        <button className="btn" disabled={busy} onClick={run(async () => (await api.backupNow(), onToast(t.backupDone)))}>
          {busy ? <span className="spinner light" /> : <DatabaseBackup size={15} />} {t.backupNow}
        </button>
        <button className="btn ghost" disabled={busy} onClick={run(saveAs)}>
          <DatabaseBackup size={15} /> {t.backupSaveAs}
        </button>
        {copies && (
          <button className="btn ghost" onClick={() => api.openExternal(copies.dir).catch(() => onToast(t.noCopies))}>
            <FolderOpen size={15} /> {t.openCopiesFolder}
          </button>
        )}
      </div>

      <h3>{t.copiesTitle}</h3>
      {copies && copies.copies.length === 0 && <p className="muted">{t.noCopies}</p>}
      <div className="lib-list">
        {copies?.copies.map((c) => (
          <div key={c.path} className="lib-item">
            <Database size={18} />
            <div className="lib-info">
              <strong>{c.name}</strong>
              <code title={c.path}>
                {when(c.modified, lang)} · {(c.size / 1048576).toFixed(0)} MB{c.auto ? ` · ${t.copyAuto}` : ""}
              </code>
            </div>
            <button className="btn ghost" disabled={busy} onClick={run(() => restore(c.path, c.name))}>
              <ArchiveRestore size={15} /> {t.restoreCopy}
            </button>
            <button
              className="icon-btn danger"
              title={t.delete}
              disabled={busy}
              onClick={run(async () => {
                if (await ask(t.deleteCopyConfirm(c.name))) await api.deleteCopy(c.path);
              })}
            >
              <Trash2 size={15} />
            </button>
          </div>
        ))}
      </div>
      <button className="btn ghost" disabled={busy} onClick={run(fromFile)}>
        <ArchiveRestore size={15} /> {t.restoreFromFile}
      </button>
      {busy && <p className="muted small">{t.working}</p>}
      <JoinSection t={t} onToast={onToast} />
      <SlimSection t={t} onToast={onToast} />
      <ClearVersionsSection t={t} onToast={onToast} />
    </>
  );
}

interface Props {
  t: T;
  lang: Lang;
  status: Status | null;
  theme: Theme;
  readerStyle: ReaderStyle;
  initialTab: SettingsTab;
  onLang: (l: Lang) => void;
  onTheme: (t: Theme) => void;
  onReaderStyle: (s: ReaderStyle) => void;
  lotus: boolean;
  onLotus: (on: boolean) => void;
  titleFont: TitleFont;
  onTitleFont: (f: TitleFont) => void;
  lotusPortrait: boolean;
  onLotusPortrait: (v: boolean) => void;
  barTop: boolean;
  onBarTop: (on: boolean) => void;
  railLayout: RailLayout;
  onRailLayout: (l: RailLayout) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
  onChanged: () => void;
  onImportStarted: () => void;
  persons: PersonListItem[];
  onDuplicates: () => void;
  /** `from`: the tab it was opened from, to come back to it */
  onOpenDoc: (id: number, from: SettingsTab) => void;
  onOpenPerson: (id: number, from: SettingsTab) => void;
}

export function Settings(p: Props) {
  const { t, lang, status } = p;
  const reading = useReading();
  const [tab, setTab] = useState<SettingsTab>(p.initialTab === "review" || p.initialTab === "fill" ? "general" : p.initialTab);
  const [trash, setTrash] = useState<Trashed[]>([]);
  const [gone, setGone] = useState<GonePerson[]>([]);
  const [sources, setSources] = useState<DefaultSource[]>([]);

  useEffect(() => {
    if (tab === "trash")
      Promise.all([api.listTrash().then(setTrash), api.listGone().then(setGone)]).catch((e) => p.onToast(String(e)));
    if (tab === "sources")
      api
        .defaultSources()
        .then(setSources)
        .catch((e) => p.onToast(String(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const guard = (f: () => Promise<unknown>) => () => f().catch((e) => p.onToast(String(e)));

  const reimport = (list: DefaultSource[]) =>
    guard(async () => {
      await api.importSources({ sources: list.filter((s) => s.exists), personPerFile: false, personId: null });
      p.onImportStarted();
    });

  // in three blocks with a title (21-11-2026): what is personal, the data, the tools; the help at the end
  const tabs: ([SettingsTab, typeof Gear, string] | string)[] = [
    t.settingsBlock.personal,
    ["general", Palette, t.looksTitle],
    ["bar", PanelLeft, t.barTab],
    ["calendar", CalendarDays, t.calendarTitle],
    t.settingsBlock.data,
    ["data", Database, t.database],
    ["backups", DatabaseBackup, t.backups],
    // «Revisar» (Comprobar los datos, repetidas…) and «Rellenar fichas» hidden (12-11-2026, Whisper: «más lío que
    // ayuda»); their panes and commands stay (Claude's scripts use check_data etc.): to show them again, put back
    // ["review", ClipboardCheck, t.review] and ["fill", UserCheck, t.fillTab] here (and their lucide-react imports).
    ["sources", FolderInput, t.sourcesTitle],
    ["trash", Trash2, `${t.trash}${status?.trash ? ` (${status.trash})` : ""}`],
    t.settingsBlock.tools,
    ["replace", Replace, t.replaceTab],
    ["meaning", Sparkles, t.meaningTab],
    ["convertor", Languages, t.convertorTab],
    "",
    ["help", HelpCircle, t.help],
  ];

  return (
    <Modal wide className="settings-modal" title={t.settings} icon={<Gear size={18} />} onClose={p.onClose}>
      <div className="settings">
        <nav className="settings-nav">
          {tabs.map((x, i) =>
            typeof x === "string" ? (
              <div key={"b" + i} className="settings-block">
                {x}
              </div>
            ) : (
              <button key={x[0]} className={tab === x[0] ? "active" : ""} onClick={() => setTab(x[0])}>
                <span className="nav-ic">
                  {(() => {
                    const I = x[1];
                    return <I size={16} />;
                  })()}
                </span>
                <span className="nav-txt">
                  <b>{x[2]}</b>
                  <small>{t.settingsHints[x[0]]}</small>
                </span>
              </button>
            ),
          )}
        </nav>

        <div className="settings-pane fade-in" key={tab}>
          {tab === "general" && (
            <>
              <Card title={t.looksTitle}>
                <Row label={t.language} hint={t.languageHint}>
                  <div className="seg">
                    <button className={lang === "es" ? "on" : ""} onClick={() => p.onLang("es")}>
                      Español
                    </button>
                    <button className={lang === "en" ? "on" : ""} onClick={() => p.onLang("en")}>
                      English
                    </button>
                  </div>
                </Row>
                <Row label={t.theme} hint={t.themeHint}>
                  <div className="seg">
                    {(["system", "light", "dark"] as Theme[]).map((th) => (
                      <button key={th} className={p.theme === th ? "on" : ""} onClick={() => p.onTheme(th)}>
                        {th === "system" ? t.themeSystem : th === "light" ? t.themeLight : t.themeDark}
                      </button>
                    ))}
                  </div>
                </Row>
                <Row label={t.readerFont} hint={t.readerFontHint}>
                  <div className="seg">
                    {STYLES.map((st) => (
                      <button key={st} className={p.readerStyle === st ? "on" : ""} onClick={() => p.onReaderStyle(st)}>
                        {t.rd.frames[st]}
                      </button>
                    ))}
                  </div>
                </Row>
                <Row label={t.rd.letter} hint={t.rd.letterHint}>
                  <div className="seg">
                    {(["mono", "serif", "sans"] as Letter[]).map((l) => (
                      <button key={l} className={reading.letter === l ? "on" : ""} style={{ fontFamily: LETTERS[l] }} onClick={() => setReading({ letter: l })}>
                        {t.rd.letters[l]} · Kṛṣṇa uvāca
                      </button>
                    ))}
                  </div>
                </Row>
                <Row label={t.lotusDeco} hint={t.lotusDecoHint}>
                  <div className="seg">
                    <button className={p.lotus ? "on" : ""} onClick={() => p.onLotus(true)}>
                      {t.lotusOn}
                    </button>
                    <button className={!p.lotus ? "on" : ""} onClick={() => p.onLotus(false)}>
                      {t.lotusOff}
                    </button>
                  </div>
                </Row>
                <Row label={t.titleFont} hint={t.titleFontHint}>
                  <div className="seg">
                    {(["normal", "script", "classic"] as TitleFont[]).map((f) => (
                      <button key={f} className={`title-font-opt ${f}` + (p.titleFont === f ? " on" : "")} onClick={() => p.onTitleFont(f)}>
                        {f === "normal" ? t.titleFontNormal : f === "script" ? t.titleFontScript : t.titleFontClassic}
                      </button>
                    ))}
                  </div>
                </Row>
                <Row label={t.portrait} hint={t.portraitHint}>
                  <div className="seg">
                    <button className={p.lotusPortrait ? "on" : ""} onClick={() => p.onLotusPortrait(true)}>
                      {t.portraitLotus}
                    </button>
                    <button className={!p.lotusPortrait ? "on" : ""} onClick={() => p.onLotusPortrait(false)}>
                      {t.portraitPlain}
                    </button>
                  </div>
                </Row>
              </Card>
            </>
          )}
          {tab === "bar" && (
            <>
              <Card title={t.barTab}>
                <Row label={t.barPlace} hint={t.barPlaceHint}>
                  <div className="seg">
                    <button className={!p.barTop ? "on" : ""} onClick={() => p.onBarTop(false)}>
                      {t.barLeft}
                    </button>
                    <button className={p.barTop ? "on" : ""} onClick={() => p.onBarTop(true)}>
                      {t.barTop}
                    </button>
                  </div>
                </Row>
              </Card>
              <RailButtons t={t} layout={p.railLayout} onLayout={p.onRailLayout} />
            </>
          )}
          {tab === "calendar" && <CalendarSettings t={t} onToast={p.onToast} onChanged={p.onChanged} />}
          {tab === "data" && (
            <>
              <Card title={t.database}>
                {status && (
                  <p className="muted small">
                    {t.dbInfo(status.docs, status.persons, status.filesMb)}
                    <br />
                    <code>{status.dbPath}</code> · {(status.dbSize / 1048576).toFixed(0)} MB
                  </p>
                )}
                <div className="btn-row">
                  <button className="btn" onClick={() => setTab("backups")}>
                    <DatabaseBackup size={15} /> {t.backups}
                  </button>
                  <button
                    className="btn ghost"
                    disabled={status?.busy}
                    onClick={guard(async () => (await api.rebuildSearch(), p.onImportStarted()))}
                    title={t.rebuildHint}
                  >
                    <RefreshCw size={15} /> {t.rebuild}
                  </button>
                </div>
                <p className="muted small">{t.backupHint}</p>
                <div className="btn-row">
                  <button
                    className="btn ghost"
                    disabled={status?.busy}
                    title={t.exportAllHint}
                    onClick={guard(async () => {
                      const dir = await open({ directory: true });
                      if (typeof dir !== "string") return;
                      await api.exportMarkdown(dir);
                      p.onImportStarted();
                    })}
                  >
                    <FileDown size={15} /> {t.exportAll}
                  </button>
                </div>
                <p className="muted small">{t.exportAllHint}</p>
              </Card>
              <CalibreCard t={t} onToast={p.onToast} />
            </>
          )}

          {!["general", "bar", "calendar", "data"].includes(tab) && (
            <Card>
              {tab === "backups" && <Backups t={t} lang={lang} onToast={p.onToast} />}

              {tab === "review" && (
                <ReviewPane
                  t={t}
                  lang={lang}
                  persons={p.persons}
                  onDuplicates={p.onDuplicates}
                  onOpenDoc={(id) => p.onOpenDoc(id, tab)}
                  onChanged={p.onChanged}
                  onToast={p.onToast}
                  onOpenPerson={(id) => p.onOpenPerson(id, tab)}
                />
              )}

              {tab === "fill" && <FillPane t={t} onToast={p.onToast} onChanged={p.onChanged} onOpenPerson={(id) => p.onOpenPerson(id, tab)} />}

              {tab === "replace" && <ReplacePane t={t} onToast={p.onToast} onOpenDoc={(id) => p.onOpenDoc(id, tab)} />}

              {tab === "meaning" && <MeaningPane t={t} onToast={p.onToast} />}

              {tab === "convertor" && <ConvertorPane t={t} onToast={p.onToast} onOpenDoc={(id) => p.onOpenDoc(id, tab)} onChanged={p.onChanged} />}

              {tab === "sources" && (
                <>
                  <p className="muted small">{t.sourcesHint}</p>
                  <div className="lib-list">
                    {sources.map((s) => (
                      <div key={s.path} className={`lib-item ${s.exists ? "" : "stale"}`}>
                        <FolderInput size={20} />
                        <div className="lib-info">
                          <strong>{collectionLabel(s.collection)}</strong>
                          <code title={s.path}>{s.path}</code>
                          {!s.exists && <span className="muted small">{t.missing}</span>}
                        </div>
                        <button className="btn ghost" disabled={!s.exists || status?.busy} onClick={reimport([s])}>
                          <RefreshCw size={15} /> {t.reimport}
                        </button>
                      </div>
                    ))}
                  </div>
                  <button className="btn" disabled={status?.busy || !sources.some((s) => s.exists)} onClick={reimport(sources)}>
                    <RefreshCw size={15} /> {t.reimport}
                  </button>
                </>
              )}

              {tab === "trash" &&
                (trash.length + gone.length === 0 ? (
                  <p className="muted">{t.noTrash}</p>
                ) : (
                  <>
                    {gone.length > 0 && <h3>{t.trashPersons}</h3>}
                    <div className="lib-list">
                      {gone.map((x) => (
                        <div key={x.id} className="lib-item">
                          <UserRound size={18} />
                          <div className="lib-info">
                            <strong>{x.name}</strong>
                            <code>#{x.id}</code>
                            <span className="muted small">{x.deleted}</span>
                          </div>
                          <button
                            className="btn ghost"
                            onClick={guard(async () => {
                              await api.restorePerson(x.id);
                              setGone((list) => list.filter((y) => y !== x));
                              p.onToast(t.restored);
                              p.onChanged();
                            })}
                          >
                            <Undo2 size={15} /> {t.restore}
                          </button>
                          <button
                            className="icon-btn danger"
                            title={t.purge}
                            onClick={guard(async () => {
                              if (!(await ask(t.purgeConfirm(x.name)))) return;
                              await api.purgePersons([x.id]);
                              setGone((list) => list.filter((y) => y !== x));
                              p.onChanged();
                            })}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      ))}
                    </div>
                    {gone.length > 0 && trash.length > 0 && <h3>{t.trashTexts}</h3>}
                    <div className="lib-list">
                      {trash.map((x) => (
                        <div key={x.id} className="lib-item">
                          <Trash2 size={18} />
                          <div className="lib-info">
                            <strong>{x.title}</strong>
                            <code>
                              {collectionLabel(x.collection)}
                              {x.person ? ` · ${x.person}` : ""}
                            </code>
                            <span className="muted small">{x.deleted}</span>
                          </div>
                          <button
                            className="btn ghost"
                            onClick={guard(async () => {
                              await api.restoreDoc(x.id);
                              setTrash((list) => list.filter((y) => y !== x));
                              p.onToast(t.restored);
                              p.onChanged();
                            })}
                          >
                            <Undo2 size={15} /> {t.restore}
                          </button>
                          <button
                            className="icon-btn danger"
                            title={t.purge}
                            onClick={guard(async () => {
                              if (!(await ask(t.purgeConfirm(x.title)))) return;
                              await api.purgeDocs([x.id]);
                              setTrash((list) => list.filter((y) => y !== x));
                              p.onChanged();
                            })}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      ))}
                    </div>
                    <button
                      className="btn ghost"
                      onClick={guard(async () => {
                        if (!(await ask(t.emptyTrashConfirm(trash.length + gone.length)))) return;
                        await api.purgeDocs(trash.map((x) => x.id));
                        await api.purgePersons(gone.map((x) => x.id));
                        setTrash([]);
                        setGone([]);
                        p.onChanged();
                      })}
                    >
                      <Trash2 size={15} /> {t.emptyTrash}
                    </button>
                  </>
                ))}

              {tab === "help" && (
                <>
                  <UpdateCheck t={t} onToast={p.onToast} />
                  <h3>{t.syntax}</h3>
                  <table className="syntax">
                    <tbody>
                      {t.syntaxRows.map(([q, d]) => (
                        <tr key={q}>
                          <td>
                            <code>{q}</code>
                          </td>
                          <td>{d}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <h3>{t.shortcutsTitle}</h3>
                  <table className="syntax">
                    <tbody>
                      {t.shortcuts.map(([k, d]) => (
                        <tr key={k}>
                          <td>
                            <Kbd>{k}</Kbd>
                          </td>
                          <td>{d}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </Card>
          )}
        </div>
      </div>
    </Modal>
  );
}

/** Where the Whisper Library of Calibre is (07-12-2026: moved from E: into the Biblioteca). */
function CalibreCard({ t, onToast }: { t: T; onToast: (msg: string) => void }) {
  const [lib, setLib] = useState<{ path: string; ok: boolean; isDefault: boolean } | null>(null);
  const load = () => api.getCalibreLibrary().then(setLib, (e) => onToast(String(e)));
  useEffect(() => void load(), []); // eslint-disable-line react-hooks/exhaustive-deps
  const save = (path: string | null) =>
    api.setCalibreLibrary(path).then(
      () => (onToast(t.calibreSaved), load()),
      (e) => onToast(String(e)),
    );
  return (
    <Card title={t.calibreTitle}>
      <p className="muted small">{t.calibreHint}</p>
      {lib && (
        <p className="mono small" style={{ overflowWrap: "anywhere" }}>
          {lib.path}
        </p>
      )}
      {lib && !lib.ok && <p className="small" style={{ color: "#e5484d" }}>{t.calibreMissing}</p>}
      <div className="btn-row">
        <button
          className="btn"
          onClick={async () => {
            const dir = await open({ directory: true, title: t.calibreTitle, defaultPath: lib?.path });
            if (typeof dir === "string") save(dir);
          }}
        >
          <FolderInput size={15} /> {t.calibreChange}
        </button>
        {lib?.ok && (
          <button className="btn ghost" onClick={() => api.openExternal(lib.path).catch((e) => onToast(String(e)))}>
            <FolderOpen size={15} /> {t.calibreOpen}
          </button>
        )}
        {lib && !lib.isDefault && (
          <button className="btn ghost" onClick={() => save(null)}>
            <RefreshCw size={15} /> {t.calibreReset}
          </button>
        )}
      </div>
    </Card>
  );
}
