"use client";
import { useCallback } from "react";
import { useRemote } from "./useRemote";
import { api } from "@/lib/client";
import type { PlanInput, PlanItem, PlanKind } from "@/lib/plan";

const pickItems = (r: { items: PlanItem[] }) => r.items;

/** One repeating weekly plan (workouts or food). save resolves to false when the save failed. */
export function usePlan(kind: PlanKind) {
  const {
    data: items,
    setData: setItems,
    loading,
    reload,
  } = useRemote<{ items: PlanItem[] }, PlanItem[]>(
    `plan-${kind}`,
    `/api/plan?kind=${kind}`,
    [],
    pickItems,
  );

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
  }, [setItems]);

  const remove = useCallback(
    async (id: string) => {
      setItems((all) => all.filter((i) => i.id !== id));
      const r = await api<{ ok: boolean }>(`/api/plan/${id}`, {
        method: "DELETE",
      });
      if (!r) reload();
    },
    [reload, setItems],
  );

  return { items, loading, save, remove, reload };
}
