"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { readCache, writeCache } from "@/lib/cache";

/**
 * Loads data from the API, stale-while-revalidate: the last copy saved in this browser shows straight away
 * (so `loading` ends at once), then the fresh copy replaces it. `loading` is true only while there is nothing to show.
 * `select` must be a stable (module-level) function.
 */
export function useRemote<R, T>(
  key: string,
  url: string,
  empty: T,
  select: (r: R) => T,
  enabled = true,
) {
  const [data, setRaw] = useState<T>(empty);
  const [loading, setLoading] = useState(enabled);
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    if (!enabled) return;
    let off = false;
    // runs before the network answers, so a cached copy never overwrites fresh data
    Promise.resolve().then(() => {
      if (off) return;
      const c = readCache<T>(key);
      if (c) {
        setRaw(c);
        setLoading(false);
      }
    });
    api<R>(url).then((r) => {
      if (off) return;
      if (r) {
        const d = select(r);
        setRaw(d);
        writeCache(key, d);
      }
      setLoading(false);
    });
    return () => {
      off = true;
    };
  }, [enabled, key, url, select, tick]);

  /** Like setState, and keeps the saved copy in step. */
  const setData = useCallback(
    (u: T | ((p: T) => T)) =>
      setRaw((p) => {
        const n = typeof u === "function" ? (u as (p: T) => T)(p) : u;
        writeCache(key, n);
        return n;
      }),
    [key],
  );

  return { data, setData, loading, reload };
}
