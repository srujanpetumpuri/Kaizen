"use client";

import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { useTimer } from "@/hooks/useTimer";
import { useTabTitle } from "@/hooks/useTabTitle";
import { useTopics } from "@/hooks/useTopics";
import { NewtStage, type NewtMode } from "@/components/NewtStage";
import { TimerClock, TimerPanel } from "@/components/TimerPanel";
import { SessionTrack } from "@/components/SessionProgress";

export default function Page() {
  const { data } = authClient.useSession();
  const signedIn = !!data?.user;
  const topics = useTopics(signedIn);
  const raw = useTimer(signedIn, null, topics.selectedId);
  useTabTitle(raw);

  // Focus mode: starting or resuming the timer dims the rest of the page.
  // Clicking the dimmed area (or pressing Esc) leaves it; clicking the timer
  // again, while it runs, brings it back. Only a running timer is ever in focus.
  const [wantFocus, setWantFocus] = useState(false);
  const focused = wantFocus && raw.status === "running";
  const timer = {
    ...raw,
    start: () => {
      raw.start();
      setWantFocus(true);
    },
    resume: () => {
      raw.resume();
      setWantFocus(true);
    },
  };

  useEffect(() => {
    if (!focused) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setWantFocus(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focused]);

  // running focus → Newt runs; idle → idle; paused / break → collapsed
  const mode: NewtMode =
    timer.status === "running" && timer.kind === "focus"
      ? "running"
      : timer.status === "idle"
        ? "idle"
        : "collapse";

  return (
    <>
      <div
        className="nt-dim"
        data-on={focused || undefined}
        aria-hidden="true"
        onClick={() => setWantFocus(false)}
      />
      <div
        className="nt-timer"
        data-focus={focused || undefined}
        onClick={() => timer.status === "running" && setWantFocus(true)}
      >
        <NewtStage
          mode={mode}
          overlay={<TimerClock timer={timer} />}
          topBar={<SessionTrack timer={timer} />}
        />
        <TimerPanel timer={timer} topics={signedIn ? topics : undefined} />
      </div>
    </>
  );
}
