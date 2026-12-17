"use client";
import { playSound } from "@/lib/sound";
import { notifyDone } from "@/lib/notify";
import { tick } from "@/lib/ticker";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { dayEndISO, dayStartISO, today } from "@/lib/dates";
import { useSettings } from "@/hooks/useSettings";

/** Every 4th focus session earns the long break. */
export const ROUND = 4;
const MINUTE_MS = 60 * 1000;

export type Kind = "focus" | "break";
export type Status = "idle" | "running" | "paused";
export type Mode = "focus" | "shortBreak" | "longBreak";

type ApiSession = {
  id: string;
  kind: Kind;
  status: string;
  plannedMs: number;
  remainingMs: number;
  pauseCount: number;
};
type SessionsResponse = {
  active: ApiSession | null;
  justFinished: ApiSession | null;
  stats?: { focusSessions: number };
};

/**
 * Focus -> idle with the break picked (long after every 4th); the user starts it, and the next focus.
 * Durations come from the settings; a session keeps the length it started with.
 * Signed out: runs locally. Signed in: every step is mirrored to /api/sessions,
 * and the server decides whether a session really counts.
 */
export function useTimer(
  signedIn: boolean,
  taskId: string | null = null,
  topicId: string | null = null,
) {
  const [kind, setKind] = useState<Kind>("focus");
  const [status, setStatus] = useState<Status>("idle");
  const settings = useSettings();
  const focusMs = settings.focus * MINUTE_MS;
  // length and time left of the current session; while idle, the settings decide
  const [total, setTotal] = useState(focusMs);
  const [remaining, setRemaining] = useState(focusMs);
  const [pauses, setPauses] = useState(0);
  const [longBreak, setLongBreak] = useState(false);
  // which mode the buttons have selected while idle; Start begins this one
  const [picked, setPicked] = useState<Mode>("focus");
  const [sessionsToday, setSessionsToday] = useState(0);
  const deadline = useRef(0);
  // promise of the current server session id, so quick clicks never race the POST
  const sid = useRef<Promise<string | null>>(Promise.resolve(null));

  const patch = useCallback(
    (action: string) => {
      if (!signedIn) return;
      sid.current.then(
        (id) =>
          id &&
          api(`/api/sessions/${id}`, { method: "PATCH", json: { action } }),
      );
    },
    [signedIn],
  );

  const begin = useCallback(
    (k: Kind, longBreak = false) => {
      const minutes =
        k === "focus"
          ? settings.focus
          : longBreak
            ? settings.longBreak
            : settings.shortBreak;
      const ms = minutes * MINUTE_MS;
      setKind(k);
      setLongBreak(k === "break" && longBreak);
      setTotal(ms);
      setPauses(0);
      setRemaining(ms);
      setStatus("running");
      deadline.current = Date.now() + ms;
      sid.current = signedIn
        ? api<{ session: ApiSession }>("/api/sessions", {
            method: "POST",
            json: {
              kind: k,
              minutes,
              taskId: k === "focus" ? taskId : null,
              topicId: k === "focus" ? topicId : null,
            },
          }).then((r) => r?.session.id ?? null)
        : Promise.resolve(null);
    },
    [signedIn, taskId, topicId, settings],
  );

  const finish = useCallback(() => {
    setRemaining(0);
    playSound("complete");
    notifyDone(kind);
    patch("complete");
    if (kind === "focus") {
      setSessionsToday((n) => n + 1);
      // session counted; the break does not start by itself: it is picked
      // (long after every 4th session) and waits for Start
      setPicked((sessionsToday + 1) % ROUND === 0 ? "longBreak" : "shortBreak");
      setPauses(0);
      setStatus("idle");
    } else {
      setKind("focus");
      setPicked("focus");
      setStatus("idle");
    }
  }, [kind, sessionsToday, patch]);

  useEffect(() => {
    if (status !== "running") return;
    // worker-driven, so the countdown (and the tab title) keeps moving in a background tab
    const stop = tick(() => {
      const left = deadline.current - Date.now();
      if (left <= 0) {
        stop();
        finish();
      } else {
        setRemaining(left);
      }
    }, 200);
    return stop;
  }, [status, finish]);

  const pause = useCallback(() => {
    setRemaining(Math.max(0, deadline.current - Date.now()));
    setStatus("paused");
    setPauses((n) => n + 1);
    patch("pause");
  }, [patch]);

  const resume = useCallback(() => {
    deadline.current = Date.now() + remaining;
    setStatus("running");
    patch("resume");
  }, [remaining, patch]);

  // Reset deletes a focus run completely; for a break it means "skip".
  const reset = useCallback(() => {
    if (kind === "break") patch("skip");
    else if (signedIn)
      sid.current.then(
        (id) => id && api(`/api/sessions/${id}`, { method: "DELETE" }),
      );
    setKind("focus");
    setPicked("focus");
    setStatus("idle");
    setPauses(0);
  }, [kind, signedIn, patch]);

  // After sign-in / refresh: restore a running session and today's count.
  useEffect(() => {
    if (!signedIn) return;
    let off = false;
    (async () => {
      const d = today();
      const r = await api<SessionsResponse>(
        `/api/sessions?from=${encodeURIComponent(dayStartISO(d))}&to=${encodeURIComponent(dayEndISO(d))}`,
      );
      if (off || !r) return;
      if (r.stats) setSessionsToday(r.stats.focusSessions);
      if (r.active) {
        sid.current = Promise.resolve(r.active.id);
        setKind(r.active.kind);
        setTotal(r.active.plannedMs);
        setRemaining(r.active.remainingMs);
        setPauses(r.active.pauseCount);
        if (r.active.status === "running") {
          deadline.current = Date.now() + r.active.remainingMs;
          setStatus("running");
        } else {
          setStatus("paused");
        }
      } else if (r.justFinished?.kind === "focus") {
        // the focus ran out while the tab was closed: the break waits for Start
        const done = r.stats?.focusSessions ?? 0;
        setPicked(done > 0 && done % ROUND === 0 ? "longBreak" : "shortBreak");
      }
    })();
    return () => {
      off = true;
    };
  }, [signedIn]);

  // while idle the length follows the selected mode
  const idleMs =
    (picked === "focus"
      ? settings.focus
      : picked === "longBreak"
        ? settings.longBreak
        : settings.shortBreak) * MINUTE_MS;
  const mode: Mode =
    status === "idle"
      ? picked
      : kind === "focus"
        ? "focus"
        : longBreak
          ? "longBreak"
          : "shortBreak";

  return {
    kind,
    status,
    mode,
    total: status === "idle" ? idleMs : total,
    remaining: status === "idle" ? idleMs : remaining,
    pauses,
    longBreak,
    sessionsToday,
    select: (m: Mode) => {
      if (status === "idle") setPicked(m);
    },
    start: () =>
      begin(picked === "focus" ? "focus" : "break", picked === "longBreak"),
    pause,
    resume,
    reset,
  };
}
