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
  fromStr,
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

type View = "day" | "week" | "month";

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
  const [view, setView] = useState<View>("day");
  // Tasks <-> Timetable toggle; only meaningful in the day and week views
  const [showTimetable, setShowTimetable] = useState(false);
  const { data: session } = authClient.useSession();
  const { pages, ready, toggle } = usePages(session?.user?.id ?? null);
  const hasTimetable = pages.includes("timetable");
  // the month view has no timetable; neither does a user who has removed the add-on
  const ttOn = showTimetable && hasTimetable && view !== "month";
  const [date, setDate] = useState(initialDate);
  const pathname = usePathname();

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
    setView("day");
    setShowTimetable(false);
  };

  // Monday = 0, matching the timetable's weekdays
  const weekday = (fromStr(date).getDay() + 6) % 7;

  const toggleTimetable = () => {
    // the first press also switches the timetable add-on on
    if (!ttOn && !hasTimetable) void toggle("timetable");
    setShowTimetable(!ttOn);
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
          {ttOn ? "Timetable" : "Tasks"}
        </h1>
        <div className="pl-nav">
          {/* the week timetable repeats every week, so it has no date to step through */}
          {!(ttOn && view === "week") && (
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
          {view !== "month" && (
            <button
              type="button"
              className="nt-btn pl-small"
              data-primary={ttOn || undefined}
              aria-pressed={ttOn}
              disabled={!hasTimetable && !ready}
              onClick={toggleTimetable}
              title={
                ttOn
                  ? "Back to tasks"
                  : view === "day"
                    ? "Show this day's timetable"
                    : "Show the weekly timetable"
              }
            >
              {ttOn ? "Tasks" : hasTimetable ? "Timetable" : "+ Timetable"}
            </button>
          )}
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
        </div>
      </div>

      {view === "day" && ttOn && (
        <div className="pl-body">
          <TimetableView key={`day-${weekday}`} weekday={weekday} />
        </div>
      )}
      {view === "day" && !ttOn && (
        <DayView date={date} tasks={tasks} actions={actions} />
      )}
      {view === "week" && ttOn && (
        <div className="pl-body">
          <TimetableView key="week" />
        </div>
      )}
      {view === "week" && !ttOn && (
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
