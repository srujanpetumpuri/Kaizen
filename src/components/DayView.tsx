"use client";
import type { Task, TaskActions } from "@/hooks/useTasks";
import { TaskRow } from "./TaskRow";
import { TaskSlots } from "./TaskSlots";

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
  const done = tasks.filter((t) => t.completed).length;

  return (
    <div className="pl-stack">
      {tasks.length > 0 && (
        <p className="pl-count">
          {done}/{tasks.length} done
        </p>
      )}

      {tasks.length > 0 && (
        <ul className="pl-list">
          {tasks.map((t) => (
            <TaskRow
              key={t.id}
              task={t}
              pickDate
              onToggle={() => actions.update(t.id, { completed: !t.completed })}
              onMove={(d) => actions.update(t.id, { dueDate: d })}
              onTime={(time) => actions.update(t.id, { dueTime: time })}
              onDelete={() => actions.remove(t.id)}
              onFocus={() => onFocus(t)}
            />
          ))}
        </ul>
      )}

      {/* key = date: half-typed rows don't follow you to another day */}
      <TaskSlots
        key={date}
        date={date}
        count={tasks.length}
        add={actions.add}
      />
    </div>
  );
}
