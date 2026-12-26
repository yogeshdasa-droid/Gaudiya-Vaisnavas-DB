/** Screens that are one button of the bar (25-12-2026: 18 buttons were too many): Linaje · Árbol · Vaṁśa, and Audios · Vídeos · Canciones.
 *  They go in the heading, in place of the name of the screen: the tab in use is the name. */
export function ScreenTabs<K extends string>({ tabs, on, onTab }: { tabs: [K, string, string?][]; on: K; onTab: (k: K) => void }) {
  return (
    <span className="seg screen-tabs" role="tablist">
      {tabs.map(([k, name, hint]) => (
        <button key={k} role="tab" aria-selected={on === k} className={on === k ? "on" : ""} title={hint} onClick={() => on !== k && onTab(k)}>
          {name}
        </button>
      ))}
    </span>
  );
}
