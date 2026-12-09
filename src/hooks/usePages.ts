"use client";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { api } from "@/lib/client";
import { isPageId, type PageId } from "@/lib/pages";

// The list lives on the account (/api/prefs). This copy in localStorage only
// stops the header links from popping in late on every page load.
type State = { uid: string | null; pages: PageId[] };

const KEY = "kaizen:pages";
const EMPTY: State = { uid: null, pages: [] };
const NONE: PageId[] = [];
const listeners = new Set<() => void>();
let cache: State | null = null;

function load(): State {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (s && typeof s.uid === "string" && Array.isArray(s.pages))
      return { uid: s.uid, pages: s.pages.filter(isPageId) };
  } catch {
    // storage blocked or corrupted: start empty
  }
  return EMPTY;
}

const getSnapshot = () => (cache ??= load());
const getServerSnapshot = () => EMPTY;

function subscribe(listener: () => void) {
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

function save(next: State) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // still applies until the page is reloaded
  }
  listeners.forEach((l) => l());
}

/** The optional pages this user added. Pass null when signed out. */
export function usePages(userId: string | null) {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [failed, setFailed] = useState(false);
  const mine = !!userId && state.uid === userId;
  const pages = mine ? state.pages : NONE;

  useEffect(() => {
    if (!userId) return;
    let live = true;
    api<{ pages: PageId[] }>("/api/prefs").then((r) => {
      if (!live) return;
      if (r) save({ uid: userId, pages: r.pages.filter(isPageId) });
      else setFailed(true);
    });
    return () => {
      live = false;
    };
  }, [userId]);

  const toggle = useCallback(
    async (id: PageId) => {
      if (!userId) return;
      const prev = pages;
      const next = prev.includes(id)
        ? prev.filter((p) => p !== id)
        : [...prev, id];
      save({ uid: userId, pages: next });
      const ok = await api("/api/prefs", {
        method: "PUT",
        json: { pages: next },
      });
      if (!ok) save({ uid: userId, pages: prev });
    },
    [userId, pages],
  );

  // ready: we know this user's list (from the cache or the server), or gave up asking
  return { pages, ready: mine || failed, toggle };
}
