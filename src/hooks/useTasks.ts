"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/client";

export type Task = {
  id: string;
  title: string;
  notes: string | null;
  dueDate: string | null;
  dueTime: string | null; // "HH:MM"
  completed: boolean;
  failed: boolean; // not done in the end; excludes completed
  carryNote?: string | null; // left in the evening review, shown again next morning
  sortOrder: number;
};
type Patch = Partial<
  Pick<Task, "title" | "dueDate" | "dueTime" | "completed" | "failed" | "carryNote">
>;

const cmp = (a: Task, b: Task) =>
  (a.dueDate ?? "").localeCompare(b.dueDate ?? "") ||
  (a.dueTime ?? "99:99").localeCompare(b.dueTime ?? "99:99") ||
  a.sortOrder - b.sortOrder;

/** Tasks between two local dates (inclusive). Updates are optimistic. */
export function useTasks(enabled: boolean, from: string, to: string) {
  const [raw, setRaw] = useState<Task[]>([]);
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    if (!enabled) return;
    let off = false;
    api<{ tasks: Task[] }>(`/api/tasks?from=${from}&to=${to}`).then((r) => {
      if (!off && r) setRaw(r.tasks);
    });
    return () => {
      off = true;
    };
  }, [enabled, from, to, tick]);

  // a task moved outside the visible range simply drops out of the list
  const tasks = useMemo(
    () =>
      raw
        .filter((t) => t.dueDate && t.dueDate >= from && t.dueDate <= to)
        .sort(cmp),
    [raw, from, to],
  );

  const add = useCallback(
    async (title: string, dueDate: string, dueTime: string | null = null) => {
      const r = await api<{ task: Task }>("/api/tasks", {
        method: "POST",
        json: { title, dueDate, dueTime },
      });
      if (r) setRaw((ts) => [...ts, r.task]);
      return r !== null; // false = the save failed
    },
    [],
  );

  const update = useCallback(
    async (id: string, p: Patch) => {
      // same rule as the server: switching one of done / failed on switches the other off
      const q: Patch = { ...p };
      if (p.completed === true && p.failed === undefined) q.failed = false;
      if (p.failed === true && p.completed === undefined) q.completed = false;
      setRaw((ts) => ts.map((t) => (t.id === id ? { ...t, ...q } : t)));
      const r = await api<{ task: Task }>(`/api/tasks/${id}`, {
        method: "PATCH",
        json: p,
      });
      if (r) setRaw((ts) => ts.map((t) => (t.id === id ? r.task : t)));
      else reload();
    },
    [reload],
  );

  const remove = useCallback(
    async (id: string) => {
      setRaw((ts) => ts.filter((t) => t.id !== id));
      const r = await api<{ ok: boolean }>(`/api/tasks/${id}`, { method: "DELETE" });
      if (!r) reload();
    },
    [reload],
  );

  return { tasks, add, update, remove };
}

export type TaskActions = Pick<ReturnType<typeof useTasks>, "add" | "update" | "remove">;
