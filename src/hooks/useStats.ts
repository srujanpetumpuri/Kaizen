"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { DayRow, TaskDay, UntaggedSession } from "@/lib/stats";
import type { Topic } from "./useTopics";

export type StatsResponse = {
  topics: Topic[];
  days: DayRow[];
  tasksDone: TaskDay[];
  untagged: UntaggedSession[];
  untaggedCount: number;
};

/** All-time daily totals for the signed-in user. data is null while loading (or if the request failed). */
export function useStats(enabled: boolean) {
  const [data, setData] = useState<StatsResponse | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let off = false;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    api<StatsResponse>(`/api/stats?tz=${encodeURIComponent(tz)}`).then((r) => {
      if (!off && r) setData(r);
    });
    return () => {
      off = true;
    };
  }, [enabled, tick]);

  /** Fetch again, keeping the old numbers on screen until the new ones arrive. */
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data: enabled ? data : null, reload };
}
