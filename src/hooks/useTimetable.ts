"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { Block, BlockInput } from "@/lib/timetable";

const sorted = (bs: Block[]) =>
  [...bs].sort(
    (a, b) => a.weekday - b.weekday || a.startTime.localeCompare(b.startTime),
  );

/** The user's repeating weekly timetable. add/update resolve to false when the save failed. */
export function useTimetable(enabled: boolean) {
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    if (!enabled) return;
    let off = false;
    api<{ blocks: Block[] }>("/api/timetable").then((r) => {
      if (!off && r) setBlocks(sorted(r.blocks));
    });
    return () => {
      off = true;
    };
  }, [enabled, tick]);

  const add = useCallback(async (input: BlockInput) => {
    const r = await api<{ block: Block }>("/api/timetable", {
      method: "POST",
      json: input,
    });
    if (r) setBlocks((bs) => sorted([...bs, r.block]));
    return r !== null;
  }, []);

  // optimistic, so a dragged block stays where it was dropped; a failed save reloads the truth
  const update = useCallback(
    async (id: string, input: BlockInput) => {
      setBlocks((bs) =>
        sorted(bs.map((b) => (b.id === id ? { ...b, ...input } : b))),
      );
      const r = await api<{ block: Block }>(`/api/timetable/${id}`, {
        method: "PATCH",
        json: input,
      });
      if (r)
        setBlocks((bs) => sorted(bs.map((b) => (b.id === id ? r.block : b))));
      else reload();
      return r !== null;
    },
    [reload],
  );

  const remove = useCallback(
    async (id: string) => {
      setBlocks((bs) => bs.filter((b) => b.id !== id));
      const r = await api<{ ok: boolean }>(`/api/timetable/${id}`, {
        method: "DELETE",
      });
      if (!r) reload();
    },
    [reload],
  );

  return { blocks, add, update, remove };
}
