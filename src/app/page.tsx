"use client";

import { useEffect, useRef, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { useTimer } from "@/hooks/useTimer";
import { useTabTitle } from "@/hooks/useTabTitle";
import { useTopics } from "@/hooks/useTopics";
import { NewtStage, type NewtMode } from "@/components/NewtStage";
import { TimerClock, TimerPanel } from "@/components/TimerPanel";
import { SessionTrack } from "@/components/SessionProgress";
import { playSound } from "@/lib/sound";
import { askNotifyPermission, isNotifyOn } from "@/lib/notify";

/** Seconds counted down (3, 2, 1) before a timer that was idle really starts. */
const COUNTDOWN_FROM = 3;
/** A running timer goes into focus mode after the mouse (or keyboard) has been still this long. */
const IDLE_FOCUS_MS = 5000;

export default function Page() {
  const { data } = authClient.useSession();
  const signedIn = !!data?.user;
  const topics = useTopics(signedIn);
  const raw = useTimer(signedIn, null, topics.selectedId);
  useTabTitle(raw);

  // 3, 2, 1 before Start: null = not counting. The timer itself starts when it ends.
  const [countdown, setCountdown] = useState<number | null>(null);
  // always the newest start(), so the countdown never starts with stale settings
  const startNow = useRef(raw.start);
  useEffect(() => {
    startNow.current = raw.start;
  });

  useEffect(() => {
    if (countdown === null) return;
    playSound("tick");
    const t = setTimeout(() => {
      if (countdown > 1) {
        setCountdown(countdown - 1);
      } else {
        setCountdown(null);
        playSound("go");
        startNow.current();
      }
    }, 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  // Focus mode: starting or resuming the timer dims the rest of the page.
  // Clicking the dimmed area (or pressing Esc) leaves it; clicking the timer
  // again, while it runs, brings it back. Only a running timer (or the
  // countdown before it) is ever in focus.
  const [wantFocus, setWantFocus] = useState(false);
  const focused = wantFocus && (raw.status === "running" || countdown !== null);
  const timer = {
    ...raw,
    start: () => {
      if (countdown !== null || raw.status !== "idle") return;
      // browsers only show the permission prompt after a click, and Start is one
      if (isNotifyOn()) void askNotifyPermission();
      setCountdown(COUNTDOWN_FROM);
      setWantFocus(true);
    },
    resume: () => {
      raw.resume();
      setWantFocus(true);
    },
    // while counting down, Reset means "cancel"
    reset: () => {
      if (countdown !== null) {
        setCountdown(null);
        setWantFocus(false);
      } else raw.reset();
    },
  };

  // leave the mouse alone for a few seconds and a running timer goes into focus on its own;
  // any movement, click, key press or touch starts the wait over
  const running = raw.status === "running";
  useEffect(() => {
    if (!running || focused) return;
    let t = setTimeout(() => setWantFocus(true), IDLE_FOCUS_MS);
    const wake = () => {
      clearTimeout(t);
      t = setTimeout(() => setWantFocus(true), IDLE_FOCUS_MS);
    };
    const events = ["pointermove", "pointerdown", "keydown", "wheel"] as const;
    for (const e of events) window.addEventListener(e, wake, { passive: true });
    return () => {
      clearTimeout(t);
      for (const e of events) window.removeEventListener(e, wake);
    };
  }, [running, focused]);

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

  const canStart = raw.status === "idle" && countdown === null;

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
        data-clickable={countdown === null || undefined}
        onClick={(e) => {
          // clicking the animation: start an idle timer, resume a paused one,
          // pause a running one that is in focus. A running timer that is not
          // in focus (you clicked outside) first returns to focus.
          const inStage = !!(e.target as HTMLElement).closest(".nt-stage");
          if (inStage && canStart) {
            playSound("start");
            timer.start();
          } else if (inStage && raw.status === "paused") {
            playSound("start");
            timer.resume();
          } else if (inStage && raw.status === "running" && focused) {
            raw.pause();
          } else if (raw.status === "running") setWantFocus(true);
        }}
      >
        <NewtStage
          mode={mode}
          overlay={<TimerClock timer={timer} count={countdown} />}
          topBar={<SessionTrack timer={timer} />}
        />
        <TimerPanel
          timer={timer}
          topics={signedIn ? topics : undefined}
          countdown={countdown}
        />
      </div>
    </>
  );
}
