"use client";

import { authClient } from "@/lib/auth-client";
import { useTimer } from "@/hooks/useTimer";
import { useTopics } from "@/hooks/useTopics";
import { NewtStage, type NewtMode } from "@/components/NewtStage";
import { TimerClock, TimerPanel } from "@/components/TimerPanel";
import { SessionTrack } from "@/components/SessionProgress";

export default function Page() {
  const { data } = authClient.useSession();
  const signedIn = !!data?.user;
  const topics = useTopics(signedIn);
  const timer = useTimer(signedIn, null, topics.selectedId);

  // running focus → Newt runs; idle → idle; paused / break → collapsed
  const mode: NewtMode =
    timer.status === "running" && timer.kind === "focus"
      ? "running"
      : timer.status === "idle"
        ? "idle"
        : "collapse";

  return (
    <>
      <NewtStage
        mode={mode}
        overlay={<TimerClock timer={timer} />}
        topBar={<SessionTrack timer={timer} />}
      />
      <TimerPanel timer={timer} topics={signedIn ? topics : undefined} />
    </>
  );
}
