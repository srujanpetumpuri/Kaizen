"use client";
import type { Task } from "@/hooks/useTasks";
import { addDays, fmtTime } from "@/lib/dates";

export function TaskRow({
  task,
  onToggle,
  onMove,
  onTime,
  onDelete,
  onFocus,
  pickDate,
}: {
  task: Task;
  onToggle: () => void;
  onMove: (date: string) => void; // move the task to another day
  onTime?: (time: string | null) => void; // optional: edit the time inline
  onDelete: () => void;
  onFocus?: () => void; // optional: link the timer to this task
  pickDate?: boolean; // show a date picker for moving to any day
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
        {!onTime && task.dueTime && (
          <b className="pl-time">{fmtTime(task.dueTime)}</b>
        )}
        {task.title}
      </span>
      <span className="pl-actions">
        {onTime && (
          <input
            type="time"
            className="pl-date"
            value={task.dueTime ?? ""}
            onChange={(e) => onTime(e.target.value || null)}
            aria-label={`Time for ${task.title}`}
          />
        )}
        <button
          type="button"
          className="pl-icon"
          onClick={() => onMove(addDays(d, -1))}
          aria-label="Move to previous day"
        >
          ‹
        </button>
        {pickDate && (
          <input
            type="date"
            className="pl-date"
            value={d}
            onChange={(e) => e.target.value && onMove(e.target.value)}
            aria-label="Move to date"
          />
        )}
        <button
          type="button"
          className="pl-icon"
          onClick={() => onMove(addDays(d, 1))}
          aria-label="Move to next day"
        >
          ›
        </button>
        {onFocus && (
          <button
            type="button"
            className="pl-icon"
            onClick={onFocus}
            title="Focus on this task"
            aria-label="Focus on this task"
          >
            ▶
          </button>
        )}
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
