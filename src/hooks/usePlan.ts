"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { PlanInput, PlanItem, PlanKind } from "@/lib/plan";

/** One repeating weekly plan (workouts or food). save resolves to false when the save failed. */
export function usePlan(kind: PlanKind) {
  const [items, setItems] = useState<PlanItem[]>([]);
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    let off = false;
    api<{ items: PlanItem[] }>(`/api/plan?kind=${kind}`).then((r) => {
      if (!off && r) setItems(r.items);
    });
    return () => {
      off = true;
    };
  }, [kind, tick]);

  const save = useCallback(async (input: PlanInput) => {
    const r = await api<{ item: PlanItem }>("/api/plan", {
      method: "PUT",
      json: input,
    });
    if (r)
      setItems((all) => [
        ...all.filter(
          (i) => !(i.weekday === input.weekday && i.slot === input.slot),
        ),
        r.item,
      ]);
    return r !== null;
  }, []);

  const remove = useCallback(
    async (id: string) => {
      setItems((all) => all.filter((i) => i.id !== id));
      const r = await api<{ ok: boolean }>(`/api/plan/${id}`, {
        method: "DELETE",
      });
      if (!r) reload();
    },
    [reload],
  );

  return { items, save, remove, reload };
}
