import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import type { T } from "../i18n";
import { HelpDot } from "./HelpDot";

/** The heading of every screen, always the same (25-12-2026, Whisper: «everything goes its own way»): the icon, the name and
 *  a short fact on one line, with the buttons on the right; below it, one row with the tabs and filters. What the screen is
 *  for goes in the «?», as in Linaje. (Linaje, the Tree and Vaṁśa have their search box in the first line: `.lin-head`,
 *  with the same measures.) */
export function PageHead({ t, icon: Icon, title, sub, help, actions, children, hidden }: { t: T; icon: LucideIcon; /** or the tabs of the screens that share a button of the bar (ScreenTabs) */ title: ReactNode; sub?: ReactNode; help?: string[]; actions?: ReactNode; children?: ReactNode; hidden?: boolean }) {
  return (
    <header className="page-head" hidden={hidden}>
      <div className="page-head-line">
        <h1>
          <Icon size={20} /> {title}
        </h1>
        {sub && <span className="page-head-sub">{sub}</span>}
        {(actions || help) && (
          <div className="page-head-end">
            {actions}
            {help && <HelpDot title={t.pageHelp} lines={help} />}
          </div>
        )}
      </div>
      {children && <div className="page-head-tools">{children}</div>}
    </header>
  );
}
