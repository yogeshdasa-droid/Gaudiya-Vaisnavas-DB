// Saving what is edited in a window that has been open for a while: if a script, the AI or another window has changed
// it meanwhile, it is not written over without asking (24-12-2026).
import { ask } from "./components/ui";

/** the backend's answer when what is there is not what was being edited (store::STALE) */
export const isStale = (e: unknown) => String(e) === "stale";

/** Saves; if it has changed meanwhile, asks `question` and saves over it only if so wanted (what there was stays as an
 *  earlier version). null: not saved. */
export async function saveOver<R>(
  question: string,
  save: (over: boolean) => Promise<R>,
  confirm: (question: string) => Promise<boolean> = ask,
): Promise<{ done: R } | null> {
  try {
    return { done: await save(false) };
  } catch (e) {
    if (!isStale(e)) throw e;
    return (await confirm(question)) ? { done: await save(true) } : null;
  }
}
