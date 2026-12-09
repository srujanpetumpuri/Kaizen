"use client";
import { Flag, Trophy, type LucideIcon } from "lucide-react";
import { ROUND, type useTimer } from "@/hooks/useTimer";

type Timer = ReturnType<typeof useTimer>;

export { ROUND }; // focus sessions per round: 4 torches, 4 checkpoints

/** One icon per focus session checkpoint, left → right. Swap freely. */
const CHECKPOINTS: LucideIcon[] = [Flag, Flag, Flag, Trophy];

/**
 * Where we are in the current round of 4 sessions.
 * - done: finished sessions in this round (= lit torches)
 * - progress: 0..1 along the whole round. Only focus time fills it,
 *   so it holds still on pause and during breaks.
 * The 4th torch stays lit through the break after it; the next focus starts a fresh round.
 */
export function roundState(
  t: Pick<Timer, "kind" | "remaining" | "total" | "sessionsToday">,
) {
  const { kind, remaining, total, sessionsToday } = t;
  const roundFull =
    kind === "break" && sessionsToday > 0 && sessionsToday % ROUND === 0;
  const done = roundFull ? ROUND : sessionsToday % ROUND;
  const live =
    kind === "focus" ? Math.min(1, Math.max(0, 1 - remaining / total)) : 0;
  return { done, progress: (done + live) / ROUND };
}

/* ── pixel torch ─────────────────────────────────────────────── */

const FLAME = [
  "....R....",
  "...ROR...",
  "..ROOOR..",
  "..ROYOR..",
  ".ROOYYOR.",
  ".ROYWYOR.",
  ".ROYWYOR.",
  ".ROOYOOR.",
  "..ROOOR..",
  "...RRR...",
];
const BODY = [
  ".GGGGGGG.",
  "..GHHHG..",
  "...SLS...",
  "...SLS...",
  "...SLS...",
  "...SLS...",
  "...SLS...",
  "...SSS...",
];
const PALETTE: Record<string, string> = {
  R: "#d2411a",
  O: "#f58a2a",
  Y: "#ffd23f",
  W: "#fff4b8",
  G: "#7b8087",
  H: "#3a3d42",
  S: "#5a3a1e",
  L: "#8d5b2c",
};

const pixels = (rows: string[], y0 = 0) =>
  rows.flatMap((row, y) =>
    [...row].map((c, x) =>
      c === "." ? null : (
        <rect
          key={`${x}-${y}`}
          x={x}
          y={y + y0}
          width={1}
          height={1}
          fill={PALETTE[c]}
        />
      ),
    ),
  );

function Torch({ lit }: { lit: boolean }) {
  return (
    <svg
      className="nt-torch"
      data-lit={lit || undefined}
      viewBox={`0 0 9 ${FLAME.length + BODY.length}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <g className="nt-flame">{pixels(FLAME)}</g>
      <g>{pixels(BODY, FLAME.length)}</g>
    </svg>
  );
}

/** Full rounds (4 sessions) finished today: the number shown as "cycle:2". */
export const cyclesDone = (sessionsToday: number) =>
  Math.floor(sessionsToday / ROUND);

/** Cycle count, shown above the mode buttons as "cycle:2". */
export function CycleCount({ timer }: { timer: Timer }) {
  const cycles = cyclesDone(timer.sessionsToday);
  return (
    <span
      className="nt-cycle"
      role="status"
      title={`Sessions today: ${timer.sessionsToday}`}
      aria-label={`${cycles} full ${cycles === 1 ? "cycle" : "cycles"} completed today`}
    >
      cycle:{cycles}
    </span>
  );
}

/** 4 torches, each turns from grey to a lit, flickering colour when a focus session is finished. */
export function SessionTorches({ timer }: { timer: Timer }) {
  const { done } = roundState(timer);
  return (
    <div className="nt-rounds" title={`Sessions today: ${timer.sessionsToday}`}>
      <div
        className="nt-torches"
        role="img"
        aria-label={`${done} of ${ROUND} focus sessions done`}
      >
        {Array.from({ length: ROUND }, (_, i) => (
          <Torch key={i} lit={i < done} />
        ))}
      </div>
    </div>
  );
}

/** Loading line for the whole round: fills as you focus, with a checkpoint icon per session. */
export function SessionTrack({ timer }: { timer: Timer }) {
  const { done, progress } = roundState(timer);
  return (
    <div
      className="nt-quest"
      role="progressbar"
      aria-label="Focus round progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress * 100)}
    >
      <div className="nt-quest-track">
        <div
          className="nt-quest-fill"
          style={{ transform: `scaleX(${progress})` }}
        />
        {CHECKPOINTS.map((Icon, i) => (
          <span
            key={i}
            className="nt-quest-stop"
            data-reached={i < done || undefined}
            style={{ left: `${((i + 1) / ROUND) * 100}%` }}
          >
            <Icon
              size={16}
              strokeWidth={3}
              strokeLinecap="square"
              strokeLinejoin="miter"
            />
          </span>
        ))}
      </div>
    </div>
  );
}
