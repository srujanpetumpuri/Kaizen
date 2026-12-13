"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { RememberItem } from "@/lib/reminders";

const order = (a: RememberItem, b: RememberItem) =>
  Number(b.pinned) - Number(a.pinned);

/** The things the user wrote down to remember: pinned first, then newest. Updates are optimistic. */
export function useRemember(enabled: boolean) {
  const [items, setItems] = useState<RememberItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let off = false;
    api<{ items: RememberItem[] }>("/api/remember").then((r) => {
      if (off) return;
      if (r) setItems(r.items);
      setLoaded(true);
    });
    return () => {
      off = true;
    };
  }, [enabled, tick]);

  const add = useCallback(async (text: string, date: string, pinned = false) => {
    const r = await api<{ item: RememberItem }>("/api/remember", {
      method: "POST",
      json: { text, date, pinned },
    });
    if (r) setItems((xs) => [r.item, ...xs]);
    return r !== null;
  }, []);

  const pin = useCallback(async (id: string, pinned: boolean) => {
    setItems((xs) => xs.map((x) => (x.id === id ? { ...x, pinned } : x)));
    const r = await api("/api/remember", { method: "PATCH", json: { id, pinned } });
    if (!r) setTick((n) => n + 1);
  }, []);

  const remove = useCallback(async (id: string) => {
    setItems((xs) => xs.filter((x) => x.id !== id));
    const r = await api(`/api/remember?id=${id}`, { method: "DELETE" });
    if (!r) setTick((n) => n + 1);
  }, []);

  return { items: [...items].sort(order), loaded, add, pin, remove };
}
