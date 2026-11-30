"use client";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import "./planner.css";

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
  user: { name: string } | null;
  pending: boolean;
}) {
  return (
    <div className="pl-auth">
      <Logo />
      <div className="pl-auth-user">
        {pending ? null : user ? (
          <>
            <span>{user.name}</span>
            <button
              type="button"
              className="nt-btn pl-small"
              onClick={() => authClient.signOut()}
            >
              Sign out
            </button>
          </>
        ) : (
          <button
            type="button"
            className="nt-btn pl-small"
            data-primary
            onClick={() =>
              authClient.signIn.social({ provider: "google", callbackURL: "/" })
            }
          >
            Sign in with Google
          </button>
        )}
      </div>
    </div>
  );
}
