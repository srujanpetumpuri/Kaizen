"use client";
import type { Task } from "@/hooks/useTasks";
import { addDays, fromStr, monthGridStart } from "@/lib/dates";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function MonthView({
  date,
  todayStr,
  tasks,
  onPickDay,
}: {
  date: string;
  todayStr: string;
  tasks: Task[];
  onPickDay: (date: string) => void;
}) {
  const first = monthGridStart(date);
  const month = date.slice(0, 7);
  const t0 = todayStr;
  const cells = Array.from({ length: 42 }, (_, i) => addDays(first, i));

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
          <button
            key={d}
            type="button"
            className="pl-cell"
            data-dim={!d.startsWith(month) || undefined}
            data-today={d === t0 || undefined}
            onClick={() => onPickDay(d)}
            aria-label={`${d}, ${list.length} tasks`}
          >
            <b>{fromStr(d).getDate()}</b>
            {list.slice(0, 2).map((t) => (
              <span
                key={t.id}
                className="pl-chip"
                data-done={t.completed || undefined}
              >
                {t.title}
              </span>
            ))}
            {list.length > 2 && (
              <span className="pl-more">+{list.length - 2} more</span>
            )}
            {list.length > 0 && (
              <span className="pl-badge">
                {done}/{list.length}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
