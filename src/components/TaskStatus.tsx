"use client";
import type { Task } from "@/hooks/useTasks";

/**
 * The two boxes next to a task: green-outlined "done", red-outlined "failed".
 * Clicking a box switches it on (and the other off); clicking it again clears it.
 * The task's title is then crossed out in the same colour.
 */
export function TaskStatus({
  task,
  onSet,
}: {
  task: Pick<Task, "title" | "completed" | "failed">;
  onSet: (patch: { completed: boolean } | { failed: boolean }) => void;
}) {
  return (
    <span className="pl-checks" role="group" aria-label={`Status of ${task.title}`}>
      <button
        type="button"
        className="pl-check"
        data-on={task.completed || undefined}
        onClick={() => onSet({ completed: !task.completed })}
        aria-pressed={task.completed}
        aria-label={task.completed ? "Clear done" : "Mark as done"}
        title={task.completed ? "Done (click to clear)" : "Mark as done"}
      />
      <button
        type="button"
        className="pl-check"
        data-kind="fail"
        data-on={task.failed || undefined}
        onClick={() => onSet({ failed: !task.failed })}
        aria-pressed={task.failed}
        aria-label={task.failed ? "Clear failed" : "Mark as failed"}
        title={task.failed ? "Failed (click to clear)" : "Mark as failed"}
      />
    </span>
  );
}
