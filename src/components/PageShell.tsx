import "./newt.css";
import type { ReactNode } from "react";

/** Forest background + glass card, shared by every page. */
export function PageShell({ children }: { children: ReactNode }) {
  return (
    <main className="nt-page">
      {/* whole-page background; the second path is a fallback if the file sits in /public directly */}
      <div
        className="nt-backdrop"
        aria-hidden="true"
        style={{
          backgroundImage:
            "url(/Background/wide_forest.png), url(/wide_forest.png)",
        }}
      />
      <div className="nt-card">{children}</div>
    </main>
  );
}
