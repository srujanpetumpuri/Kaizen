"use client";
import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { usePages } from "@/hooks/usePages";
import { PAGES, type PageId } from "@/lib/pages";
import "./planner.css";

/** Wraps an optional page: asks to sign in, or to add the page, before showing it. */
export function OptionalPage({
  id,
  children,
}: {
  id: PageId;
  children: ReactNode;
}) {
  const { data, isPending } = authClient.useSession();
  const pathname = usePathname();
  const userId = data?.user?.id ?? null;
  const { pages, ready, toggle } = usePages(userId);
  const page = PAGES.find((p) => p.id === id)!;

  if (isPending || (userId && !ready))
    return (
      <div className="pl-panel">
        <p className="pl-empty">Loading…</p>
      </div>
    );

  if (!userId)
    return (
      <div className="pl-panel">
        <p className="pl-empty">
          Sign in with Google to use {page.label}. The timer works without it.
        </p>
        <button
          type="button"
          className="nt-btn pl-small"
          data-primary
          onClick={() =>
            authClient.signIn.social({
              provider: "google",
              callbackURL: pathname || "/",
            })
          }
        >
          Sign in with Google
        </button>
      </div>
    );

  if (!pages.includes(id))
    return (
      <div className="pl-panel">
        <p className="pl-empty">
          {page.label} isn&apos;t added yet. {page.blurb}
        </p>
        <button
          type="button"
          className="nt-btn pl-small"
          data-primary
          onClick={() => toggle(id)}
        >
          Add {page.label}
        </button>
      </div>
    );

  return <>{children}</>;
}
