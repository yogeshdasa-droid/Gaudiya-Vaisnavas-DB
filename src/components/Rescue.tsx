import { useEffect, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { relaunch } from "@tauri-apps/plugin-process";
import { DatabaseBackup, Download, FolderOpen, RefreshCw } from "lucide-react";
import { api, BackupCopy, StartupProblem } from "../api";
import type { Lang, T } from "../i18n";
import { checkUpdate, installUpdate, Update } from "../update";
import { APP_NAME, LogoMark } from "./Logo";
import { ask } from "./ui";

/** Instead of the library when it cannot be opened (24-12-2026; before, the program just closed by itself): what has
 *  happened and how to go on. */
export function Rescue({ t, lang, problem }: { t: T; lang: Lang; problem: StartupProblem }) {
  const R = t.rescue;
  const [copies, setCopies] = useState<{ dir: string; copies: BackupCopy[] } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [update, setUpdate] = useState<Update | "none" | null>(null);
  const canRestore = problem.kind !== "newer" && problem.kind !== "copy";
  useEffect(() => {
    if (canRestore) api.listCopies().then(setCopies, (e) => setError(String(e)));
  }, [canRestore]);

  const run = async (saying: string, job: () => Promise<unknown>) => {
    setBusy(saying);
    setError(null);
    try {
      await job();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };
  const date = (seconds: number) => new Date(seconds * 1000).toLocaleString(lang, { dateStyle: "long", timeStyle: "short" });
  const bringBack = async (path: string, name: string, when: string | null) => {
    if (!(await ask(R.confirm(name, when)))) return;
    await run(R.working, async () => {
      const aside = await api.rescueWithCopy(path);
      await Promise.resolve(window.alert(R.done(aside)));
      await relaunch();
    });
  };
  const fromFile = async () => {
    const path = await open({ multiple: false, filters: [{ name: APP_NAME, extensions: ["db"] }] });
    if (typeof path === "string") await bringBack(path, path.split(/[\\/]/).pop() ?? path, null);
  };
  const lookForUpdate = () => run(t.working, async () => setUpdate((await checkUpdate()) ?? "none"));

  return (
    <div className="rescue">
      <div className="rescue-card">
        <header>
          <LogoMark />
          <h1>{R.title}</h1>
        </header>
        <p>{R[problem.kind]}</p>
        <div className="btn-row">
          {problem.kind === "newer" ? (
            update && update !== "none" ? (
              <button
                className="btn"
                disabled={!!busy}
                onClick={() => (update.installable ? run(R.installing, () => installUpdate(update.installable!, () => {})) : run(t.working, () => api.openExternal(update.url)))}
              >
                <Download size={15} /> {R.download(update.version)}
              </button>
            ) : (
              <button className="btn" disabled={!!busy} onClick={lookForUpdate}>
                <Download size={15} /> {R.update}
              </button>
            )
          ) : (
            <button className={`btn ${problem.kind === "damaged" ? "ghost" : ""}`} disabled={!!busy} onClick={() => run(t.working, relaunch)}>
              <RefreshCw size={15} /> {R.retry}
            </button>
          )}
        </div>
        {update === "none" && <p className="muted">{R.noUpdate}</p>}
        {busy && (
          <p className="rescue-busy">
            <span className="spinner" /> {busy}
          </p>
        )}
        {error && <div className="error-box">{error}</div>}
        {canRestore && (
          <>
            <h2>{R.copies}</h2>
            {copies && !copies.copies.length && <p className="muted">{R.none}</p>}
            <div className="lib-list">
              {copies?.copies.map((c) => (
                <div key={c.path} className="lib-item">
                  <DatabaseBackup size={18} />
                  <div className="lib-info">
                    <strong>{date(c.modified)}</strong>
                    <span className="muted small">
                      {c.name} · {Math.round(c.size / 1048576).toLocaleString(lang)} MB
                    </span>
                  </div>
                  <button className="btn" disabled={!!busy} onClick={() => bringBack(c.path, c.name, date(c.modified))}>
                    {R.use}
                  </button>
                </div>
              ))}
            </div>
            <button className="btn ghost" disabled={!!busy} onClick={fromFile}>
              <FolderOpen size={15} /> {R.fromFile}
            </button>
          </>
        )}
        <details>
          <summary className="muted small">{R.detail}</summary>
          <pre>{problem.message}</pre>
        </details>
      </div>
    </div>
  );
}
