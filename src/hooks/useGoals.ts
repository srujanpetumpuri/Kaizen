"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/client";

export type Goal = {
  id: string;
  title: string;
  period: "week" | "month";
  periodStart: string;
  target: number; // 1 = simple goal, >1 = count goal
  progress: number;
  unit: string | null;
  completedAt: string | null;
};

/** Goals for one week (start = Monday) or one month (start = the 1st). */
export function useGoals(enabled: boolean, period: "week" | "month", start: string) {
  const [raw, setRaw] = useState<Goal[]>([]);

  useEffect(() => {
    if (!enabled) return;
    let off = false;
    api<{ goals: Goal[] }>(`/api/goals?period=${period}&from=${start}&to=${start}`).then(
      (r) => {
        if (!off && r) setRaw(r.goals);
      },
    );
    return () => {
      off = true;
    };
  }, [enabled, period, start]);

  const goals = useMemo(
    () => raw.filter((g) => g.period === period && g.periodStart === start),
    [raw, period, start],
  );

  const add = useCallback(
    async (title: string, target: number, unit: string) => {
      const r = await api<{ goal: Goal }>("/api/goals", {
        method: "POST",
        json: { title, period, periodStart: start, target, unit: unit || null },
      });
      if (r) setRaw((g) => [...g, r.goal]);
    },
    [period, start],
  );

  const bump = useCallback(async (id: string, delta: number) => {
    setRaw((gs) =>
      gs.map((g) =>
        g.id === id
          ? { ...g, progress: Math.min(Math.max(g.progress + delta, 0), g.target) }
          : g,
      ),
    );
    const r = await api<{ goal: Goal }>(`/api/goals/${id}`, {
      method: "PATCH",
      json: { increment: delta },
    });
    if (r) setRaw((gs) => gs.map((g) => (g.id === id ? r.goal : g)));
  }, []);

  const remove = useCallback(async (id: string) => {
    setRaw((gs) => gs.filter((g) => g.id !== id));
    await api(`/api/goals/${id}`, { method: "DELETE" });
  }, []);

  return { goals, add, bump, remove };
}
