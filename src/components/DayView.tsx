"use client";
import type { Task, TaskActions } from "@/hooks/useTasks";
import { TaskSlots } from "./TaskSlots";

function DayRow({ task, actions }: { task: Task; actions: TaskActions }) {
  return (
    <tr className="pl-row" data-done={task.completed || undefined}>
      <td>
        <span className="pl-title">{task.title}</span>
      </td>
      <td>
        <input
          type="time"
          className="pl-date"
          value={task.dueTime ?? ""}
          onChange={(e) =>
            actions.update(task.id, { dueTime: e.target.value || null })
          }
          aria-label={`Time for ${task.title}`}
        />
      </td>
      <td className="pl-td-done">
        <button
          type="button"
          className="pl-check"
          data-on={task.completed || undefined}
          onClick={() =>
            actions.update(task.id, { completed: !task.completed })
          }
          aria-pressed={task.completed}
          aria-label={task.completed ? "Mark as not done" : "Mark as done"}
        />
      </td>
    </tr>
  );
}

export function DayView({
  date,
  tasks,
  actions,
}: {
  date: string;
  tasks: Task[];
  actions: TaskActions;
}) {
  const done = tasks.filter((t) => t.completed).length;

  return (
    <table className="pl-table">
      <colgroup>
        <col />
        <col className="pl-col-time" />
        <col className="pl-col-done" />
      </colgroup>
      <thead>
        <tr>
          <th scope="col">Task</th>
          <th scope="col">Time</th>
          <th scope="col" className="pl-td-done">
            Done
            {tasks.length > 0 && (
              <span className="pl-count">
                {done}/{tasks.length}
              </span>
            )}
          </th>
        </tr>
      </thead>
      <tbody>
        {tasks.map((t) => (
          <DayRow key={t.id} task={t} actions={actions} />
        ))}
        {/* key = date: half-typed rows don't follow you to another day */}
        <TaskSlots
          key={date}
          date={date}
          count={tasks.length}
          add={actions.add}
        />
      </tbody>
    </table>
  );
}
