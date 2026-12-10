"use client";
import { useEffect, useRef } from "react";
import { mmss } from "@/lib/clock";
import type { Kind, Status } from "@/hooks/useTimer";

/**
 * Puts the countdown in the browser tab's title, so it can be read from
 * another tab: "24:59 · Focus", "04:59 · Break", "Paused · 12:30".
 * The original title comes back when the timer is idle or the page closes.
 */
export function useTabTitle(timer: {
  status: Status;
  kind: Kind;
  remaining: number;
}) {
  const { status, kind, remaining } = timer;
  const original = useRef("Kaizen");

  useEffect(() => {
    original.current = document.title;
    return () => {
      document.title = original.current;
    };
  }, []);

  useEffect(() => {
    const time = mmss(remaining);
    document.title =
      status === "idle"
        ? original.current
        : status === "paused"
          ? `Paused · ${time}`
          : `${time} · ${kind === "focus" ? "Focus" : "Break"}`;
  }, [status, kind, remaining]);
}
