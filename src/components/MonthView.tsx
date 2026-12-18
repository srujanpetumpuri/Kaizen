"use client";
import { useState } from "react";
import type { Task } from "@/hooks/useTasks";
import { addDays, fromStr, monthGridStart } from "@/lib/dates";
import { TaskDialog } from "./TaskDialog";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function MonthView({
  date,
  todayStr,
  tasks,
  onPickDay,
  onAdd,
}: {
  date: string;
  todayStr: string;
  tasks: Task[];
  onPickDay: (date: string) => void;
  onAdd: (title: string, date: string, time: string | null) => Promise<boolean>;
}) {
  const first = monthGridStart(date);
  const month = date.slice(0, 7);
  const t0 = todayStr;
  const cells = Array.from({ length: 42 }, (_, i) => addDays(first, i));
  const [adding, setAdding] = useState<string | null>(null);

  return (
    <div className="pl-month">
      {WEEKDAYS.map((w) => (
        <div key={w} className="pl-wd">
          {w}
        </div>
      ))}
      {cells.map((d) => {
        const list = tasks.filter((t) => t.dueDate === d);
        const done = list.filter((t) => t.completed).length;
        return (
          // click anywhere on a day to open it in the day view; the + button adds a task (pop-up)
          <div
            key={d}
            className="pl-cell"
            role="group"
            data-dim={!d.startsWith(month) || undefined}
            data-today={d === t0 || undefined}
            aria-label={`${d}, ${list.length} tasks`}
            onClick={(e) => {
              // the day number, "+" and "+N more" buttons do their own thing
              if ((e.target as HTMLElement).closest("button, input")) return;
              onPickDay(d);
            }}
          >
            <div className="pl-cellhead">
              <button
                type="button"
                className="pl-daynum"
                onClick={() => onPickDay(d)}
                title="Open this day"
                aria-label={`Open ${d}`}
              >
                {fromStr(d).getDate()}
              </button>
              <button
                type="button"
                className="pl-cellplus"
                onClick={() => setAdding(d)}
                title="Add a task"
                aria-label={`Add a task on ${d}`}
              >
                +
              </button>
            </div>
            {list.slice(0, 2).map((t) => (
              <span
                key={t.id}
                className="pl-chip"
                data-done={t.completed || undefined}
                data-failed={t.failed || undefined}
              >
                {t.title}
              </span>
            ))}
            {list.length > 2 && (
              <button
                type="button"
                className="pl-more pl-morebtn"
                onClick={() => onPickDay(d)}
              >
                +{list.length - 2} more
              </button>
            )}
            {list.length > 0 && (
              <span className="pl-badge">
                {done}/{list.length}
              </span>
            )}
          </div>
        );
      })}
      {adding && (
        <TaskDialog
          key={adding}
          date={adding}
          onSave={onAdd}
          onClose={() => setAdding(null)}
        />
      )}
    </div>
  );
}
