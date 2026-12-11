"use client";
import { Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import type { ReactNode } from "react";
import type { useTimer } from "@/hooks/useTimer";
import type { TopicsState } from "@/hooks/useTopics";
import { mmss } from "@/lib/clock";
import { playSound } from "@/lib/sound";
import { CycleCount, SessionTorches } from "./SessionProgress";
import { TopicPicker } from "./TopicPicker";

type Timer = ReturnType<typeof useTimer>;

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

/**
 * The big countdown. Rendered inside the animation stage (NewtStage overlay).
 * While `count` is a number (3, 2, 1) the get-ready countdown is shown instead of the time.
 */
export function TimerClock({
  timer,
  count = null,
}: {
  timer: Timer;
  count?: number | null;
}) {
  if (count !== null)
    return (
      <div
        key={count}
        className="nt-clock nt-count"
        data-kind="focus"
        role="timer"
        aria-label={`Starting in ${count}`}
      >
        {count}
      </div>
    );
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

/** Slim strip under the stage: controls and topic on the left, mode buttons and sessions today on the right. */
export function TimerPanel({
  timer,
  topics,
  countdown = null,
}: {
  timer: Timer;
  /** only passed when signed in; the picker is hidden without it */
  topics?: TopicsState;
  /** 3, 2, 1 while the timer is about to start; null otherwise */
  countdown?: number | null;
}) {
  const { kind, status, pauses, mode, select, start, pause, resume, reset } =
    timer;
  const counting = countdown !== null;

  const label = counting
    ? "Get ready…"
    : kind === "break"
      ? status === "paused"
        ? "Break paused"
        : "Break time, rest up"
      : status === "running"
        ? "Newt is running"
        : status === "paused"
          ? `Paused${pauses > 1 ? ` (${pauses}×)` : ""}`
          : "Newt is idle"; // before Start, and after Reset

  return (
    <div className="nt-panel">
      <div className="nt-side nt-side-left">
        {/* always one line of text, so the buttons below never move */}
        <span className="nt-state" aria-live="polite">
          {label}
        </span>

        <div className="nt-controls">
          {topics && (
            <TopicPicker
              state={topics}
              locked={status !== "idle" || kind === "break" || counting}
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
              disabled={counting}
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
            label={
              counting
                ? "Cancel"
                : kind === "break"
                  ? "Skip break"
                  : "Reset"
            }
            onClick={() => {
              playSound("reset");
              reset();
            }}
            disabled={status === "idle" && !counting}
          >
            {kind === "break" && !counting ? (
              <SkipForward {...ICON} />
            ) : (
              <RotateCcw {...ICON} />
            )}
          </IconButton>
        </div>
      </div>

      <div className="nt-side nt-side-right">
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
                disabled={(status !== "idle" && !active) || counting}
                onClick={() => select(m.key)}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
