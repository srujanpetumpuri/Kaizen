import "./newt.css";
import type { ReactNode } from "react";
import { preload } from "react-dom";

const BACKDROP = "/Background/wide_forest.webp";

/** Forest background + glass card, shared by every page. */
export function PageShell({ children }: { children: ReactNode }) {
  preload(BACKDROP, { as: "image", fetchPriority: "high" });
  return (
    <main className="nt-page">
      {/* whole-page background */}
      <div
        className="nt-backdrop"
        aria-hidden="true"
        style={{
          backgroundImage: `url(${BACKDROP})`,
        }}
      />
      <div className="nt-card">{children}</div>
    </main>
  );
}
