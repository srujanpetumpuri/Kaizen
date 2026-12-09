"use client";
import { useEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { MENU_PAGES, type PageId } from "@/lib/pages";

/** "+" next to the nav links: lets a signed-in user add or remove the optional pages. */
export function PagesMenu({
  signedIn,
  pages,
  onToggle,
}: {
  signedIn: boolean;
  pages: PageId[];
  onToggle: (id: PageId) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="pl-more" ref={ref}>
      <button
        type="button"
        className="nt-btn st-icon"
        onClick={() => setOpen((o) => !o)}
        aria-label="Add-ons"
        title="Add-ons"
        aria-expanded={open}
        aria-haspopup="true"
      >
        <Plus
          size={14}
          strokeWidth={3}
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
      </button>
      {open && (
        <div className="pl-menu">
          <div className="pl-menu-title">Add-ons</div>
          {signedIn ? (
            MENU_PAGES.map((p) => {
              const on = pages.includes(p.id);
              return (
                <div key={p.id} className="pl-menu-item">
                  <div>
                    <div className="pl-menu-name">{p.label}</div>
                    <div className="st-hint">{p.blurb}</div>
                  </div>
                  <button
                    type="button"
                    className="nt-btn pl-small"
                    data-primary={on ? undefined : true}
                    onClick={() => onToggle(p.id)}
                  >
                    {on ? "Remove" : "Add"}
                  </button>
                </div>
              );
            })
          ) : (
            <p className="st-hint">
              Sign in to use the Notes add-on. The plain timer works without it.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
