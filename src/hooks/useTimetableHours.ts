"use client";
import { useCallback, useMemo, useSyncExternalStore } from "react";

/** Which hours the timetable shows: from the start of `from` to the end of `to` (24 = midnight). */
export type Hours = { from: number; to: number };

export const DEFAULT_HOURS: Hours = { from: 7, to: 21 };

const KEY = "kaizen:timetable-hours";
const listeners = new Set<() => void>();
let memory = ""; // used when localStorage is blocked, so the choice at least lasts until reload

const read = () => {
  try {
    return localStorage.getItem(KEY) ?? memory;
  } catch {
    return memory;
  }
};

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
};

function parse(raw: string): Hours {
  try {
    const v = JSON.parse(raw) as Partial<Hours>;
    if (
      Number.isInteger(v.from) &&
      Number.isInteger(v.to) &&
      v.from! >= 0 &&
      v.from! <= 23 &&
      v.to! > v.from! &&
      v.to! <= 24
    )
      return { from: v.from!, to: v.to! };
  } catch {
    // nothing saved yet, or garbage: use the default
  }
  return DEFAULT_HOURS;
}

/** The hours range of the timetable, remembered in this browser. */
export function useTimetableHours() {
  const raw = useSyncExternalStore(subscribe, read, () => "");
  const hours = useMemo(() => parse(raw), [raw]);

  const setHours = useCallback((next: Hours) => {
    memory = JSON.stringify(next);
    try {
      localStorage.setItem(KEY, memory);
    } catch {
      // storage blocked: memory keeps it for this visit
    }
    listeners.forEach((l) => l());
  }, []);

  return { hours, setHours };
}
