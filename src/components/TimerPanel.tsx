"use client";
import { Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import type { ReactNode } from "react";
import type { useTimer } from "@/hooks/useTimer";
import type { TopicsState } from "@/hooks/useTopics";
import { SessionTorches } from "./SessionProgress";
import { TopicPicker } from "./TopicPicker";

type Timer = ReturnType<typeof useTimer>;

const mmss = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

const ICON = {
  size: 22,
  strokeWidth: 3,
  strokeLinecap: "square",
  strokeLinejoin: "miter",
} as const;

function IconButton({
  label,
  primary,
  disabled,
  onClick,
  children,
}: {
  label: string;
  primary?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className="nt-btn nt-icon"
      data-primary={primary || undefined}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
    >
      {children}
    </button>
  );
}

/** The big countdown. Rendered inside the animation stage (NewtStage overlay). */
export function TimerClock({ timer }: { timer: Timer }) {
  return (
    <div
      className="nt-clock"
      data-kind={timer.kind}
      role="timer"
      aria-live="off"
    >
      {mmss(timer.remaining)}
    </div>
  );
}

/** Slim strip under the stage: status, controls, sessions today. */
export function TimerPanel({
  timer,
  topics,
}: {
  timer: Timer;
  /** only passed when signed in; the picker is hidden without it */
  topics?: TopicsState;
}) {
  const { kind, status, total, pauses, start, pause, resume, reset } = timer;

  const label =
    kind === "break"
      ? status === "paused"
        ? "Break paused"
        : "Break time, rest up"
      : status === "running"
        ? "Newt is running"
        : status === "paused"
          ? `Paused${pauses > 1 ? ` (${pauses}×)` : ""}`
          : `Ready for a ${total / 60000} min focus`;

  return (
    <div className="nt-panel">
      <span className="nt-state" aria-live="polite">
        {label}
      </span>

      <div className="nt-controls">
        {topics && (
          <TopicPicker
            state={topics}
            locked={status !== "idle" || kind === "break"}
          />
        )}
        {status === "running" ? (
          <IconButton label="Pause" primary onClick={pause}>
            <Pause {...ICON} />
          </IconButton>
        ) : (
          <IconButton
            label={status === "paused" ? "Resume" : "Start"}
            primary
            onClick={status === "paused" ? resume : start}
          >
            <Play {...ICON} />
          </IconButton>
        )}
        <IconButton
          label={kind === "break" ? "Skip break" : "Reset"}
          onClick={reset}
          disabled={status === "idle"}
        >
          {kind === "break" ? (
            <SkipForward {...ICON} />
          ) : (
            <RotateCcw {...ICON} />
          )}
        </IconButton>
      </div>

      <SessionTorches timer={timer} />
    </div>
  );
}
