"use client";
import "./planner.css";
import { useState, useSyncExternalStore } from "react";
import { authClient } from "@/lib/auth-client";
import { useTasks } from "@/hooks/useTasks";
import {
  addDays,
  addMonths,
  dayLabel,
  monthGridStart,
  startOfMonth,
  startOfWeek,
  today,
} from "@/lib/dates";
import { DayView } from "./DayView";
import { WeekView } from "./WeekView";
import { MonthView } from "./MonthView";
import { GoalsPanel } from "./GoalsPanel";

export type FocusTask = { id: string; title: string };
type View = "day" | "week" | "month";

type PlannerProps = {
  signedIn: boolean;
  pending: boolean;
  onFocus: (t: FocusTask) => void;
};

const noSubscribe = () => () => {};

/** Reads the current date only in the browser (null during prerender). */
export function Planner(props: PlannerProps) {
  const now = useSyncExternalStore(noSubscribe, today, () => null);
  if (!now)
    return (
      <div className="pl-panel">
        <p className="pl-empty">Loading…</p>
      </div>
    );
  return <PlannerBody {...props} initialDate={now} />;
}

function PlannerBody({
  signedIn,
  pending,
  onFocus,
  initialDate,
}: PlannerProps & { initialDate: string }) {
  const [view, setView] = useState<View>("day");
  const [date, setDate] = useState(initialDate);

  const weekStart = startOfWeek(date);
  const gridStart = monthGridStart(date);
  const [from, to] =
    view === "day"
      ? [date, date]
      : view === "week"
        ? [weekStart, addDays(weekStart, 6)]
        : [gridStart, addDays(gridStart, 41)];

  const { tasks, add, update, remove } = useTasks(signedIn, from, to);
  const actions = { add, update, remove };

  if (pending)
    return (
      <div className="pl-panel">
        <p className="pl-empty">Loading…</p>
      </div>
    );
  if (!signedIn) {
    return (
      <div className="pl-panel">
        <p className="pl-empty">
          Sign in with Google to plan tasks and goals. The timer works without
          it.
        </p>
        <button
          type="button"
          className="nt-btn pl-small"
          data-primary
          onClick={() =>
            authClient.signIn.social({ provider: "google", callbackURL: "/" })
          }
        >
          Sign in with Google
        </button>
      </div>
    );
  }

  const shift = (n: number) =>
    setDate((d) =>
      view === "day"
        ? addDays(d, n)
        : view === "week"
          ? addDays(d, 7 * n)
          : addMonths(d, n),
    );
  const pickDay = (d: string) => {
    setDate(d);
    setView("day");
  };

  const title =
    view === "day"
      ? dayLabel(date, {
          weekday: "long",
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : view === "week"
        ? `${dayLabel(weekStart, { day: "numeric", month: "short" })} – ${dayLabel(addDays(weekStart, 6), { day: "numeric", month: "short" })}`
        : dayLabel(date, { month: "long", year: "numeric" });

  return (
    <div className="pl-panel">
      <div className="pl-top">
        <select
          className="pl-select"
          value={view}
          onChange={(e) => setView(e.target.value as View)}
          aria-label="View"
        >
          <option value="day">Day</option>
          <option value="week">Week</option>
          <option value="month">Month</option>
        </select>
        <button
          type="button"
          className="pl-icon"
          onClick={() => shift(-1)}
          aria-label="Previous"
        >
          ‹
        </button>
        <span className="pl-range">{title}</span>
        <button
          type="button"
          className="pl-icon"
          onClick={() => shift(1)}
          aria-label="Next"
        >
          ›
        </button>
        <button
          type="button"
          className="nt-btn pl-small"
          onClick={() => setDate(today())}
        >
          Today
        </button>
      </div>

      {view === "day" && (
        <DayView
          date={date}
          tasks={tasks}
          actions={actions}
          onFocus={(t) => onFocus({ id: t.id, title: t.title })}
        />
      )}
      {view === "week" && (
        <>
          <WeekView
            weekStart={weekStart}
            todayStr={initialDate}
            tasks={tasks}
            actions={actions}
            onPickDay={pickDay}
          />
          <GoalsPanel period="week" start={weekStart} />
        </>
      )}
      {view === "month" && (
        <>
          <MonthView
            date={date}
            todayStr={initialDate}
            tasks={tasks}
            onPickDay={pickDay}
          />
          <GoalsPanel period="month" start={startOfMonth(date)} />
        </>
      )}
    </div>
  );
}
