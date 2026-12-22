"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Settings } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import "./planner.css";
// the settings pop-up is only needed once opened, so it is not part of every page's first download
const SettingsModal = dynamic(
  () => import("./SettingsModal").then((m) => m.SettingsModal),
  { ssr: false },
);

// public/logo.<ext>: tries each extension until one loads (webp first: the png is 1 MB)
const LOGO_EXTS = ["webp", "png", "svg", "jpg"];

function Logo() {
  const [i, setI] = useState(0);
  if (i >= LOGO_EXTS.length) return <span />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className="pl-logo"
      width={192}
      height={64}
      fetchPriority="high"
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
  const links = [
    { href: "/", label: "Timer", muted: false },
    { href: "/tasks", label: "Tasks", muted: false },
    { href: "/stats", label: "Stats", muted: false },
    { href: "/about", label: "About", muted: true },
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
              data-muted={l.muted || undefined}
              aria-current={pathname === l.href ? "page" : undefined}
            >
              {l.label}
            </Link>
          ))}
        </nav>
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
