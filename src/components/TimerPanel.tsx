"use client";
import type { useTimer } from "@/hooks/useTimer";
import type { FocusTask } from "./Planner";

type Timer = ReturnType<typeof useTimer>;

const mmss = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

export function TimerPanel({
  timer,
  focusTask,
  onClearFocus,
}: {
  timer: Timer;
  focusTask: FocusTask | null;
  onClearFocus: () => void;
}) {
  const { kind, status, remaining, pauses, sessionsToday, start, pause, resume, reset } = timer;

  const label =
    kind === "break"
      ? status === "paused" ? "Break paused" : "Break time, rest up"
      : status === "running" ? "Newt is running"
      : status === "paused" ? `Paused${pauses > 1 ? ` (${pauses}×)` : ""}`
      : "Ready for a 25 min focus";

  return (
    <div className="nt-panel">
      <div className="nt-clock" role="timer" aria-live="off">{mmss(remaining)}</div>
      <div className="nt-state" aria-live="polite">{label}</div>

      {focusTask && kind === "focus" && status === "idle" && (
        <div className="pl-focus">
          Focusing on: {focusTask.title}
          <button type="button" className="pl-icon" onClick={onClearFocus} aria-label="Clear focus task">✕</button>
        </div>
      )}

      <div className="nt-controls">
        {status === "running" ? (
          <button type="button" className="nt-btn" data-primary onClick={pause}>Pause</button>
        ) : status === "paused" ? (
          <button type="button" className="nt-btn" data-primary onClick={resume}>Resume</button>
        ) : (
          <button type="button" className="nt-btn" data-primary onClick={start}>Start</button>
        )}
        <button type="button" className="nt-btn" onClick={reset} disabled={status === "idle"}>
          {kind === "break" ? "Skip break" : "Reset"}
        </button>
      </div>
      <div className="nt-state">Sessions today: {sessionsToday}</div>
    </div>
  );
}
