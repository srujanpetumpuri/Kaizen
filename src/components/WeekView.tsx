"use client";
import type { Task, TaskActions } from "@/hooks/useTasks";
import { addDays, dayLabel, fromStr } from "@/lib/dates";
import { AddTask } from "./AddTask";
import { TaskRow } from "./TaskRow";

export function WeekView({
  weekStart,
  todayStr,
  tasks,
  actions,
  onPickDay,
}: {
  weekStart: string;
  todayStr: string;
  tasks: Task[];
  actions: TaskActions;
  onPickDay: (date: string) => void;
}) {
  const t0 = todayStr;
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  return (
    <div className="pl-week">
      {days.map((d) => (
        <section
          key={d}
          className="pl-daycol"
          data-today={d === t0 || undefined}
        >
          <button
            type="button"
            className="pl-dayhead"
            onClick={() => onPickDay(d)}
          >
            {dayLabel(d, { weekday: "short" })} <b>{fromStr(d).getDate()}</b>
          </button>
          <ul className="pl-list">
            {tasks
              .filter((t) => t.dueDate === d)
              .map((t) => (
                <TaskRow
                  key={t.id}
                  task={t}
                  onToggle={() =>
                    actions.update(t.id, { completed: !t.completed })
                  }
                  onMove={(nd) => actions.update(t.id, { dueDate: nd })}
                  onDelete={() => actions.remove(t.id)}
                />
              ))}
          </ul>
          <AddTask
            placeholder="+ task"
            onAdd={(title) => actions.add(title, d)}
          />
        </section>
      ))}
    </div>
  );
}
