"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Settings } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import "./planner.css";
import { SettingsModal } from "./SettingsModal";
import { PagesMenu } from "./PagesMenu";
import { usePages } from "@/hooks/usePages";
import { PAGES } from "@/lib/pages";

// public/logo.<ext>: tries each extension until one loads
const LOGO_EXTS = ["png", "svg", "webp", "jpg"];

function Logo() {
  const [i, setI] = useState(0);
  if (i >= LOGO_EXTS.length) return <span />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className="pl-logo"
      src={`/logo.${LOGO_EXTS[i]}`}
      alt="Kaizen"
      ref={(el) => {
        // catches a load error that happened before hydration
        if (el && el.complete && el.naturalWidth === 0) setI((n) => n + 1);
      }}
      onError={() => setI((n) => n + 1)}
    />
  );
}

export function AuthBar({
  user,
  pending,
}: {
  user: { id: string; name: string } | null;
  pending: boolean;
}) {
  const pathname = usePathname();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { pages, toggle } = usePages(user ? user.id : null);
  const links = [
    { href: "/", label: "Timer" },
    { href: "/tasks", label: "Tasks" },
    { href: "/stats", label: "Stats" },
    // add-ons that are their own page get a nav link
    ...PAGES.flatMap((p) =>
      "href" in p && pages.includes(p.id)
        ? [{ href: p.href, label: p.label }]
        : [],
    ),
  ];
  return (
    <div className="pl-auth">
      <div className="pl-brand">
        <Link href="/" aria-label="Kaizen home">
          <Logo />
        </Link>
        <nav className="pl-links" aria-label="Main">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="pl-link"
              aria-current={pathname === l.href ? "page" : undefined}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        {!pending && (
          <PagesMenu signedIn={!!user} pages={pages} onToggle={toggle} />
        )}
      </div>
      <div className="pl-auth-user">
        <button
          type="button"
          className="nt-btn st-icon"
          onClick={() => setSettingsOpen(true)}
          aria-label="Settings"
          title="Settings"
        >
          <Settings
            size={18}
            strokeWidth={3}
            strokeLinecap="square"
            strokeLinejoin="miter"
          />
        </button>
        {pending ? null : user ? (
          <span>{user.name}</span>
        ) : (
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
        )}
      </div>
      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
    </div>
  );
}
