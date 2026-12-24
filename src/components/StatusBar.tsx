import { useState } from "react";
import { Download, X } from "lucide-react";
import { api, ImportProgress, Status } from "../api";
import type { Lang, T } from "../i18n";
import { installUpdate, Update } from "../update";
import { ask } from "./ui";

/** The line at the bottom: how much there is, the work in progress and the new versions. */
export function StatusBar({
  t,
  lang,
  status,
  progress,
  semProgress,
  update,
  onUpdate: setUpdate,
  onError: fail,
}: {
  t: T;
  lang: Lang;
  status: Status | null;
  progress: ImportProgress | null;
  /** the search by meaning being prepared: done, total */
  semProgress: [number, number] | null;
  update: Update | null;
  onUpdate: (u: Update | null) => void;
  onError: (e: unknown) => void;
}) {
  const [updatePct, setUpdatePct] = useState<number | null | undefined>(undefined);
  const pct = progress && progress.total ? Math.round((progress.done / progress.total) * 100) : null;
  return (
  <footer className="statusbar">
    {status && (
      <span>
        {t.personsCount(status.persons)} · {t.documents(status.docs)}
      </span>
    )}
    {progress && (
      <span className="progress">
        <span className="spinner" />
        {progress.phase === "scan"
          ? t.scanning
          : progress.phase === "backup"
            ? t.backingUp
            : `${
                progress.phase === "fts"
                  ? t.rebuilding
                  : progress.phase === "export"
                    ? t.exporting
                    : progress.phase === "replace"
                      ? t.replacing
                      : progress.phase === "slim"
                        ? t.slimming
                        : progress.phase === "join"
                          ? t.joining
                          : t.importing
              } ${progress.done.toLocaleString(lang)} / ${progress.total.toLocaleString(lang)}`}
        {pct !== null && (
          <span className="bar">
            <span style={{ width: `${pct}%` }} />
          </span>
        )}
      </span>
    )}
    {!progress && status?.busy && (
      <span className="progress">
        <span className="spinner" />
        {t.busy}
      </span>
    )}
    {semProgress && (
      <span className="progress" title={t.meaningTitle}>
        <span className="spinner" />
        {t.meaningPreparing} {semProgress[0].toLocaleString(lang)} / {semProgress[1].toLocaleString(lang)}
      </span>
    )}
    <span className="spacer" />
    {update && (
      <span className="update-note" title={update.installable ? undefined : t.updateHint}>
        <Download size={13} /> {t.updateAvailable(update.version)} ·{" "}
        {update.installable ? (
          updatePct !== undefined ? (
            <span>{t.updateInstalling(updatePct)}</span>
          ) : (
            <button
              className="link-btn"
              onClick={async () => {
                const u = update.installable!;
                if (!(await ask(t.updateInstallConfirm(update.version)))) return;
                setUpdatePct(null);
                installUpdate(u, (f) => setUpdatePct(f === null ? null : Math.round(f * 100))).catch((e) => {
                  setUpdatePct(undefined);
                  fail(e);
                });
              }}
            >
              {t.updateInstall}
            </button>
          )
        ) : (
          <button className="link-btn" onClick={() => api.openExternal(update.url).catch(fail)}>
            {t.updateDownload}
          </button>
        )}{" "}
        ·{" "}
        <button className="link-btn" onClick={() => api.openExternal(update.page).catch(fail)}>
          {t.updateNotes}
        </button>
        <button className="icon-btn" onClick={() => setUpdate(null)}>
          <X size={12} />
        </button>
      </span>
    )}
    <span className="muted">{status ? `${Math.round(status.dbSize / 1048576)} MB` : ""}</span>
  </footer>
  );
}
