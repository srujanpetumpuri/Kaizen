"use client";

import { authClient } from "@/lib/auth-client";
import { StatsView } from "@/components/StatsView";

export default function StatsPage() {
  const { data, isPending } = authClient.useSession();
  return <StatsView signedIn={!!data?.user} pending={isPending} />;
}
