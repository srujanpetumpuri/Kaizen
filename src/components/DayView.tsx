"use client";
import { useState } from "react";
import type { Task, TaskActions } from "@/hooks/useTasks";
import { AddTask } from "./AddTask";
import { TaskRow } from "./TaskRow";

export function DayView({
  date,
  tasks,
  actions,
  onFocus,
}: {
  date: string;
  tasks: Task[];
  actions: TaskActions;
  onFocus: (t: Task) => void;
}) {
  const [tab, setTab] = useState<"tasks" | "time">("tasks");
  const done = tasks.filter((t) => t.completed).length;

  return (
    <div className="pl-stack">
      <div className="pl-tabs" role="tablist">
        {(["tasks", "time"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            className="pl-tab"
            data-on={tab === t || undefined}
            onClick={() => setTab(t)}
          >
            {t === "tasks" ? "Tasks" : "Time"}
          </button>
        ))}
        <span className="pl-count">{done}/{tasks.length} done</span>
      </div>

      {tab === "tasks" ? (
        <>
          <AddTask onAdd={(title) => actions.add(title, date)} />
          {tasks.length ? (
            <ul className="pl-list">
              {tasks.map((t) => (
                <TaskRow
                  key={t.id}
                  task={t}
                  pickDate
                  onToggle={() => actions.update(t.id, { completed: !t.completed })}
                  onMove={(d) => actions.update(t.id, { dueDate: d })}
                  onDelete={() => actions.remove(t.id)}
                  onFocus={() => onFocus(t)}
                />
              ))}
            </ul>
          ) : (
            <p className="pl-empty">Nothing planned for this day yet.</p>
          )}
        </>
      ) : tasks.length ? (
        <ul className="pl-list">
          {tasks.map((t) => (
            <li key={t.id} className="pl-task">
              <span className="pl-title">{t.title}</span>
              <span className="pl-actions">
                <input
                  type="time"
                  className="pl-date"
                  value={t.dueTime ?? ""}
                  onChange={(e) => actions.update(t.id, { dueTime: e.target.value || null })}
                  aria-label={`Time for ${t.title}`}
                />
                {t.dueTime && (
                  <button type="button" className="pl-icon" onClick={() => actions.update(t.id, { dueTime: null })} aria-label="Clear time">✕</button>
                )}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="pl-empty">Add a task first, then set its time here.</p>
      )}
    </div>
  );
}
