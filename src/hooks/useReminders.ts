"use client";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { api } from "@/lib/client";
import { DEFAULT_REMINDERS, type Reminders } from "@/lib/reminders";

// The times live on the account (/api/prefs). One copy is shared by the settings
// and the pop-up scheduler, so a change in settings applies at once.
type State = { uid: string | null; value: Reminders };

const EMPTY: State = { uid: null, value: DEFAULT_REMINDERS };
let state: State = EMPTY;
const listeners = new Set<() => void>();

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};
const set = (next: State) => {
  state = next;
  listeners.forEach((l) => l());
};

/** When the evening review and the morning brief appear. Pass null when signed out. */
export function useReminders(userId: string | null) {
  const s = useSyncExternalStore(subscribe, () => state, () => EMPTY);
  const ready = !!userId && s.uid === userId;

  useEffect(() => {
    if (!userId || state.uid === userId) return;
    let live = true;
    api<{ reminders?: Reminders }>("/api/prefs").then((r) => {
      if (live && r) set({ uid: userId, value: r.reminders ?? DEFAULT_REMINDERS });
    });
    return () => {
      live = false;
    };
  }, [userId]);

  /** Resolves to false when the server refused it (for example, morning not before evening). */
  const save = useCallback(
    async (patch: Partial<Reminders>) => {
      if (!userId) return false;
      const prev = state;
      set({ uid: userId, value: { ...prev.value, ...patch } });
      const r = await api<{ reminders: Reminders }>("/api/prefs", {
        method: "PUT",
        json: { reminders: patch },
      });
      if (!r) set(prev);
      return r !== null;
    },
    [userId],
  );

  return { reminders: s.value, ready, save };
}
