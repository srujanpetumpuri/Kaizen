"use client";
import { useSyncExternalStore } from "react";
import { DEFAULT_SETTINGS, isMinutes, type TimerSettings } from "@/lib/settings";

// Saved per browser. The settings modal and the timer page both read this store.
const KEY = "kaizen:timer-settings";
const listeners = new Set<() => void>();
let cache: TimerSettings | null = null;

function load(): TimerSettings {
  const next = { ...DEFAULT_SETTINGS };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    for (const k of Object.keys(next) as (keyof TimerSettings)[])
      if (isMinutes(saved?.[k])) next[k] = saved[k];
  } catch {
    // storage blocked or corrupted: use the defaults
  }
  return next;
}

const getSnapshot = () => (cache ??= load());
const getServerSnapshot = () => DEFAULT_SETTINGS;

function subscribe(listener: () => void) {
  // keeps other open tabs in step
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY && e.key !== null) return;
    cache = null;
    listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function saveSettings(patch: Partial<TimerSettings>) {
  cache = { ...getSnapshot(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    // still applies until the page is reloaded
  }
  listeners.forEach((l) => l());
}

export function useSettings() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
