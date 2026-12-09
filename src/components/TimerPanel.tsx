"use client";
import { Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import type { ReactNode } from "react";
import type { useTimer } from "@/hooks/useTimer";
import type { TopicsState } from "@/hooks/useTopics";
import { playSound } from "@/lib/sound";
import { CycleCount, SessionTorches } from "./SessionProgress";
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

const MODES = [
  { key: "focus", label: "Pomodoro" },
  { key: "shortBreak", label: "Short break" },
  { key: "longBreak", label: "Long break" },
] as const;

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
      data-kind={timer.mode === "focus" ? "focus" : "break"}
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
  const { kind, status, pauses, mode, select, start, pause, resume, reset } =
    timer;

  const label =
    kind === "break"
      ? status === "paused"
        ? "Break paused"
        : "Break time, rest up"
      : status === "running"
        ? "Newt is running"
        : status === "paused"
          ? `Paused${pauses > 1 ? ` (${pauses}×)` : ""}`
          : "";

  return (
    <div className="nt-panel">
      <div className="nt-side nt-side-left">
        <div className="nt-cycle-row">
          <CycleCount timer={timer} />
          <SessionTorches timer={timer} />
        </div>

        <div className="nt-modes" role="group" aria-label="Timer mode">
          {MODES.map((m) => {
            const active = mode === m.key;
            return (
              <button
                key={m.key}
                type="button"
                className="nt-btn nt-mode"
                data-active={active || undefined}
                aria-pressed={active}
                disabled={status !== "idle" && !active}
                onClick={() => select(m.key)}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="nt-side nt-side-right">
        {label && (
          <span className="nt-state" aria-live="polite">
            {label}
          </span>
        )}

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
              onClick={() => {
                playSound("start");
                if (status === "paused") resume();
                else start();
              }}
            >
              <Play {...ICON} />
            </IconButton>
          )}
          <IconButton
            label={kind === "break" ? "Skip break" : "Reset"}
            onClick={() => {
              playSound("reset");
              reset();
            }}
            disabled={status === "idle"}
          >
            {kind === "break" ? (
              <SkipForward {...ICON} />
            ) : (
              <RotateCcw {...ICON} />
            )}
          </IconButton>
        </div>
      </div>
    </div>
  );
}
