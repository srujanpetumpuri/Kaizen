"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/client";
import type { Note } from "@/lib/notes";

/**
 * The user's daily notes, between two local dates (inclusive), or the latest ones when no range is given.
 * save resolves to false when the request failed; saving empty text deletes the note.
 */
export function useNotes(enabled: boolean, from?: string, to?: string) {
  const [raw, setRaw] = useState<Note[]>([]);

  useEffect(() => {
    if (!enabled) return;
    let off = false;
    const qs = from && to ? `?from=${from}&to=${to}` : "";
    api<{ notes: Note[] }>(`/api/notes${qs}`).then((r) => {
      if (!off && r) setRaw(r.notes);
    });
    return () => {
      off = true;
    };
  }, [enabled, from, to]);

  // newest day first; a note outside the visible range simply drops out
  const notes = useMemo(
    () =>
      raw
        .filter((n) => (!from || n.date >= from) && (!to || n.date <= to))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [raw, from, to],
  );

  const byDate = useMemo(
    () => Object.fromEntries(notes.map((n) => [n.date, n.content])),
    [notes],
  );

  const save = useCallback(async (date: string, content: string) => {
    const r = await api<{ note: Note | null }>("/api/notes", {
      method: "PUT",
      json: { date, content },
    });
    if (!r) return false;
    setRaw((ns) => {
      const rest = ns.filter((n) => n.date !== date);
      return r.note ? [...rest, r.note] : rest;
    });
    return true;
  }, []);

  return { notes, byDate, save };
}
