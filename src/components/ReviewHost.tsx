"use client";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { authClient } from "@/lib/auth-client";
import { api } from "@/lib/client";
import { today } from "@/lib/dates";
import { useReminders } from "@/hooks/useReminders";
import { minutesOf, type ReviewKind } from "@/lib/reminders";
// the two pop-ups are only needed when one is due, so they load on demand
const EveningReview = dynamic(() => import("./ReviewDialogs").then((m) => m.EveningReview), { ssr: false });
const MorningBrief = dynamic(() => import("./ReviewDialogs").then((m) => m.MorningBrief), { ssr: false });

// the local date and minute of the day, as one string ("2026-12-11|1260"); null while prerendering
const clockNow = () => {
  const d = new Date();
  return `${today()}|${d.getHours() * 60 + d.getMinutes()}`;
};
const clockSubscribe = (cb: () => void) => {
  const id = window.setInterval(cb, 20_000);
  document.addEventListener("visibilitychange", cb);
  return () => {
    window.clearInterval(id);
    document.removeEventListener("visibilitychange", cb);
  };
};

/** Event the settings dispatch to show a pop-up right away: window.dispatchEvent(new CustomEvent("kaizen:review", { detail: "evening" })). */
export const REVIEW_EVENT = "kaizen:review";

/**
 * Shows the evening review and the morning brief at the times set in the settings.
 * Each shows once a day (closing it counts); the morning brief only before the evening review's time.
 * It can only appear while the app is open: if it was closed at that time, it shows on the next visit.
 */
export function ReviewHost() {
  const { data } = authClient.useSession();
  const userId = data?.user?.id ?? null;
  const { reminders: r, ready } = useReminders(userId);
  const stamp = useSyncExternalStore(clockSubscribe, clockNow, () => null);
  const [date = "", minStr = "0"] = stamp?.split("|") ?? [];
  const now = { date, min: Number(minStr) };
  // which pop-ups were already dealt with, for the day they were fetched for
  const [done, setDone] = useState<{ date: string; kinds: string[] } | null>(null);
  const [manual, setManual] = useState<ReviewKind | null>(null);

  useEffect(() => {
    const on = (e: Event) => {
      const k = (e as CustomEvent<ReviewKind>).detail;
      if (k === "evening" || k === "morning") setManual(k);
    };
    window.addEventListener(REVIEW_EVENT, on);
    return () => window.removeEventListener(REVIEW_EVENT, on);
  }, []);

  useEffect(() => {
    if (!userId || !now.date) return;
    let off = false;
    api<{ kinds: string[] }>(`/api/reviews?date=${now.date}`).then((res) => {
      if (!off && res) setDone({ date: now.date, kinds: res.kinds });
    });
    return () => {
      off = true;
    };
  }, [userId, now.date]);

  const kinds = done?.date === now.date ? done.kinds : null;
  let due: ReviewKind | null = null;
  if (userId && stamp && ready && kinds) {
    const ev = minutesOf(r.eveningTime);
    const mo = minutesOf(r.morningTime);
    if (r.eveningOn && now.min >= ev && !kinds.includes("evening")) due = "evening";
    else if (
      r.morningOn &&
      now.min >= mo &&
      now.min < (r.eveningOn ? ev : 24 * 60) &&
      !kinds.includes("morning")
    )
      due = "morning";
  }

  const shown = manual ?? due;
  const close = useCallback(() => {
    if (!shown) return;
    const date = now.date;
    setManual(null);
    setDone((d) => ({
      date,
      kinds: [...new Set([...(d?.date === date ? d.kinds : []), shown])],
    }));
    void api("/api/reviews", { method: "POST", json: { date, kind: shown } });
  }, [shown, now.date]);

  if (!userId || !stamp || !shown) return null;
  return shown === "evening" ? (
    <EveningReview key={`e-${now.date}`} date={now.date} onClose={close} />
  ) : (
    <MorningBrief key={`m-${now.date}`} date={now.date} onClose={close} />
  );
}
