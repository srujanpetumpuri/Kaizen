"use client";
import type { Task } from "@/hooks/useTasks";
import { addDays, fmtTime } from "@/lib/dates";

export function TaskRow({
  task,
  onToggle,
  onMove,
  onDelete,
}: {
  task: Task;
  onToggle: () => void;
  onMove: (date: string) => void; // move the task to another day
  onDelete: () => void;
}) {
  const d = task.dueDate ?? "";
  return (
    <li className="pl-task" data-done={task.completed || undefined}>
      <button
        type="button"
        className="pl-check"
        data-on={task.completed || undefined}
        onClick={onToggle}
        aria-pressed={task.completed}
        aria-label={task.completed ? "Mark as not done" : "Mark as done"}
      />
      <span className="pl-title">
        {task.dueTime && <b className="pl-time">{fmtTime(task.dueTime)}</b>}
        {task.title}
      </span>
      <span className="pl-actions">
        <button
          type="button"
          className="pl-icon"
          onClick={() => onMove(addDays(d, -1))}
          aria-label="Move to previous day"
        >
          ‹
        </button>
        <button
          type="button"
          className="pl-icon"
          onClick={() => onMove(addDays(d, 1))}
          aria-label="Move to next day"
        >
          ›
        </button>
        <button
          type="button"
          className="pl-icon"
          onClick={onDelete}
          aria-label="Delete task"
        >
          ✕
        </button>
      </span>
    </li>
  );
}
