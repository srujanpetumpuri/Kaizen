"use client";

import { authClient } from "@/lib/auth-client";
import { Planner } from "@/components/Planner";

export default function TasksPage() {
  const { data, isPending } = authClient.useSession();
  return <Planner signedIn={!!data?.user} pending={isPending} />;
}
