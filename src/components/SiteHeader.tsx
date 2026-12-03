"use client";
import { authClient } from "@/lib/auth-client";
import { AuthBar } from "./AuthBar";

/** Logo, nav links and sign-in. Rendered once in app/layout.tsx so it stays put between pages. */
export function SiteHeader() {
  const { data, isPending } = authClient.useSession();
  return <AuthBar user={data?.user ?? null} pending={isPending} />;
}
