"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { dayEndISO, dayStartISO, today } from "@/lib/dates";

export const FOCUS_MS = 25 * 60 * 1000;
export const BREAK_MS = 5 * 60 * 1000;

export type Kind = "focus" | "break";
export type Status = "idle" | "running" | "paused";

type ApiSession = {
  id: string;
  kind: Kind;
  status: string;
  remainingMs: number;
  pauseCount: number;
};
type SessionsResponse = {
  active: ApiSession | null;
  justFinished: ApiSession | null;
  stats?: { focusSessions: number };
};

/**
 * 25 min focus -> auto 5 min break -> idle (user starts the next one).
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
  const [remaining, setRemaining] = useState(FOCUS_MS);
  const [pauses, setPauses] = useState(0);
  const [sessionsToday, setSessionsToday] = useState(0);
  const deadline = useRef(0);
  // promise of the current server session id, so quick clicks never race the POST
  const sid = useRef<Promise<string | null>>(Promise.resolve(null));

  const patch = useCallback(
    (action: string) => {
      if (!signedIn) return;
      sid.current.then(
        (id) => id && api(`/api/sessions/${id}`, { method: "PATCH", json: { action } }),
      );
    },
    [signedIn],
  );

  const begin = useCallback(
    (k: Kind) => {
      const ms = k === "focus" ? FOCUS_MS : BREAK_MS;
      setKind(k);
      setPauses(0);
      setRemaining(ms);
      setStatus("running");
      deadline.current = Date.now() + ms;
      sid.current = signedIn
        ? api<{ session: ApiSession }>("/api/sessions", {
            method: "POST",
            json: {
              kind: k,
              taskId: k === "focus" ? taskId : null,
              topicId: k === "focus" ? topicId : null,
            },
          }).then((r) => r?.session.id ?? null)
        : Promise.resolve(null);
    },
    [signedIn, taskId, topicId],
  );

  const finish = useCallback(() => {
    setRemaining(0);
    patch("complete");
    if (kind === "focus") {
      setSessionsToday((n) => n + 1);
      begin("break"); // Newt collapses, session counted, break starts
    } else {
      setKind("focus");
      setStatus("idle");
      setRemaining(FOCUS_MS);
    }
  }, [kind, patch, begin]);

  useEffect(() => {
    if (status !== "running") return;
    const t = setInterval(() => {
      const left = deadline.current - Date.now();
      if (left <= 0) {
        clearInterval(t);
        finish();
      } else {
        setRemaining(left);
      }
    }, 200);
    return () => clearInterval(t);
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
      sid.current.then((id) => id && api(`/api/sessions/${id}`, { method: "DELETE" }));
    setKind("focus");
    setStatus("idle");
    setRemaining(FOCUS_MS);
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
        setRemaining(r.active.remainingMs);
        setPauses(r.active.pauseCount);
        if (r.active.status === "running") {
          deadline.current = Date.now() + r.active.remainingMs;
          setStatus("running");
        } else {
          setStatus("paused");
        }
      } else if (r.justFinished?.kind === "focus") {
        begin("break"); // the focus ran out while the tab was closed
      }
    })();
    return () => {
      off = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn]);

  return {
    kind,
    status,
    remaining,
    pauses,
    sessionsToday,
    start: () => begin("focus"),
    pause,
    resume,
    reset,
  };
}
