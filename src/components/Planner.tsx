"use client";
import "./planner.css";
import { useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { useTasks } from "@/hooks/useTasks";
import { usePages } from "@/hooks/usePages";
import {
  addDays,
  addMonths,
  dayLabel,
  monthGridStart,
  shortDayTitle,
  startOfMonth,
  startOfWeek,
  today,
} from "@/lib/dates";
import { DayView } from "./DayView";
import { WeekView } from "./WeekView";
import { MonthView } from "./MonthView";
import { GoalsPanel } from "./GoalsPanel";
import { TimetableView } from "./TimetableView";

type View = "day" | "week" | "month" | "timetable";

type PlannerProps = {
  signedIn: boolean;
  pending: boolean;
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
  initialDate,
}: PlannerProps & { initialDate: string }) {
  const [picked, setPicked] = useState<View>("day");
  const { data: session } = authClient.useSession();
  const { pages, ready, toggle } = usePages(session?.user?.id ?? null);
  const hasTimetable = pages.includes("timetable");
  // removing the add-on from the "+" menu drops you back to the week view
  const view: View = picked === "timetable" && !hasTimetable ? "week" : picked;
  const [date, setDate] = useState(initialDate);
  const pathname = usePathname();

  const weekStart = startOfWeek(date);
  const gridStart = monthGridStart(date);
  const [from, to] =
    view === "day"
      ? [date, date]
      : view === "week" || view === "timetable"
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
            authClient.signIn.social({
              provider: "google",
              callbackURL: pathname || "/",
            })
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
    setPicked("day");
  };

  const title =
    view === "day"
      ? shortDayTitle(date)
      : view === "week"
        ? `${dayLabel(weekStart, { day: "numeric", month: "short" })} – ${dayLabel(addDays(weekStart, 6), { day: "numeric", month: "short" })}`
        : dayLabel(date, { month: "long", year: "numeric" });

  return (
    <div className="pl-panel pl-flush">
      <div className="pl-top">
        <h1 className="pl-heading">
          {view === "timetable" ? "Timetable" : "Tasks"}
        </h1>
        <div className="pl-nav">
          {view !== "timetable" && (
            <>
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
            </>
          )}
          <select
            className="pl-select"
            value={view}
            onChange={(e) => {
              const v = e.target.value as View;
              // choosing "+ Add timetable" switches the add-on on, then opens it
              if (v === "timetable" && !hasTimetable) void toggle("timetable");
              setPicked(v);
            }}
            aria-label="View"
          >
            <option value="day">Day</option>
            <option value="week">Week</option>
            <option value="month">Month</option>
            <option value="timetable" disabled={!hasTimetable && !ready}>
              {hasTimetable ? "Timetable" : "+ Add timetable"}
            </option>
          </select>
        </div>
      </div>

      {view === "day" && (
        <DayView date={date} tasks={tasks} actions={actions} />
      )}
      {view === "week" && (
        <div className="pl-body">
          <WeekView
            weekStart={weekStart}
            todayStr={initialDate}
            tasks={tasks}
            actions={actions}
            onPickDay={pickDay}
          />
          <GoalsPanel period="week" start={weekStart} />
        </div>
      )}
      {view === "timetable" && (
        <div className="pl-body">
          <TimetableView />
        </div>
      )}
      {view === "month" && (
        <div className="pl-body">
          <MonthView
            date={date}
            todayStr={initialDate}
            tasks={tasks}
            onPickDay={pickDay}
            onAdd={add}
          />
          <GoalsPanel period="month" start={startOfMonth(date)} />
        </div>
      )}
    </div>
  );
}
