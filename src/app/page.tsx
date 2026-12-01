"use client";

import "@/components/newt.css";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { useTimer } from "@/hooks/useTimer";
import { NewtStage, type NewtMode } from "@/components/NewtStage";
import { TimerClock, TimerPanel } from "@/components/TimerPanel";
import { SessionTrack } from "@/components/SessionProgress";
import { AuthBar } from "@/components/AuthBar";
import { Planner, type FocusTask } from "@/components/Planner";

export default function Page() {
  const { data, isPending } = authClient.useSession();
  const signedIn = !!data?.user;

  // optional: link the next focus session to a task (▶ button on a task)
  const [focusTask, setFocusTask] = useState<FocusTask | null>(null);
  const timer = useTimer(signedIn, focusTask?.id ?? null);

  // running focus → Newt runs; idle → idle; paused / break → collapsed
  const mode: NewtMode =
    timer.status === "running" && timer.kind === "focus"
      ? "running"
      : timer.status === "idle"
        ? "idle"
        : "collapse";

  return (
    <main className="nt-page">
      {/* whole-page background; the second path is a fallback if the file sits in /public directly */}
      <div
        className="nt-backdrop"
        aria-hidden="true"
        style={{
          backgroundImage:
            "url(/Background/wide_forest.png), url(/wide_forest.png)",
        }}
      />
      <div className="nt-card">
        <AuthBar user={data?.user ?? null} pending={isPending} />
        <NewtStage
          mode={mode}
          overlay={<TimerClock timer={timer} />}
          topBar={<SessionTrack timer={timer} />}
        />
        <TimerPanel
          timer={timer}
          focusTask={focusTask}
          onClearFocus={() => setFocusTask(null)}
        />
        <Planner
          signedIn={signedIn}
          pending={isPending}
          onFocus={setFocusTask}
        />
      </div>
    </main>
  );
}
