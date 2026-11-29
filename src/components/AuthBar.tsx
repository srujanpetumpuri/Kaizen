"use client";
import { authClient } from "@/lib/auth-client";
import "./planner.css";

export function AuthBar({ user, pending }: { user: { name: string } | null; pending: boolean }) {
  if (pending) return <div className="pl-auth" />;
  return (
    <div className="pl-auth">
      {user ? (
        <>
          <span>{user.name}</span>
          <button type="button" className="nt-btn pl-small" onClick={() => authClient.signOut()}>
            Sign out
          </button>
        </>
      ) : (
        <button
          type="button"
          className="nt-btn pl-small"
          data-primary
          onClick={() => authClient.signIn.social({ provider: "google", callbackURL: "/" })}
        >
          Sign in with Google
        </button>
      )}
    </div>
  );
}
