"use client";
import { useState } from "react";
import type { TaskActions } from "@/hooks/useTasks";

/** The day always shows at least this many rows (tasks + blank rows). */
export const MIN_ROWS = 3;

type Draft = { title: string; time: string };
const EMPTY: Draft = { title: "", time: "" };

const focusTitle = (row: Element | null) =>
  row?.querySelector<HTMLInputElement>("input[name=title]")?.focus();

/**
 * Blank table rows to type a task straight into: title + optional time, Enter (or +) saves it.
 * Shows enough rows to make MIN_ROWS together with the existing tasks, and always at least one.
 * Drafts live here (not in each row) so a half-typed row survives when another row is saved.
 */
export function TaskSlots({
  date,
  count,
  add,
}: {
  date: string;
  count: number; // tasks already on this day
  add: TaskActions["add"];
}) {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const rows = Math.max(1, MIN_ROWS - count);

  const edit = (i: number, patch: Partial<Draft>) =>
    setDrafts((ds) => {
      const next = [...ds];
      while (next.length <= i) next.push(EMPTY);
      next[i] = { ...next[i], ...patch };
      return next;
    });

  const submit = (i: number) => {
    const d = drafts[i] ?? EMPTY;
    const title = d.title.trim();
    if (!title) return;
    setDrafts((ds) => ds.filter((_, k) => k !== i));
    add(title, date, d.time || null).then((ok) => {
      // the save failed: put the text back instead of losing it
      if (!ok)
        setDrafts((ds) => {
          const next = [...ds];
          next.splice(i, 0, d);
          return next;
        });
    });
  };

  return (
    <>
      {Array.from({ length: rows }, (_, i) => {
        const d = drafts[i] ?? EMPTY;
        return (
          <tr
            key={i}
            className="pl-slot"
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
              if (!(e.target instanceof HTMLInputElement)) return;
              e.preventDefault();
              submit(i);
              focusTitle(e.currentTarget); // keep typing in this row
            }}
          >
            <td>
              <input
                name="title"
                className="pl-input"
                value={d.title}
                onChange={(e) => edit(i, { title: e.target.value })}
                placeholder="New task…"
                maxLength={200}
                aria-label={`New task ${i + 1}`}
              />
            </td>
            <td>
              <input
                name="time"
                type="time"
                className="pl-date"
                value={d.time}
                onChange={(e) => edit(i, { time: e.target.value })}
                aria-label={`Time for new task ${i + 1} (optional)`}
              />
            </td>
            <td className="pl-td-done">
              <button
                type="button"
                className="nt-btn pl-small"
                aria-label="Add task"
                onClick={(e) => {
                  submit(i);
                  focusTitle(e.currentTarget.closest("tr"));
                }}
              >
                +
              </button>
            </td>
          </tr>
        );
      })}
    </>
  );
}
