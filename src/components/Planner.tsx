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
import { PlanView } from "./PlanView";
import { NotesView } from "./NotesView";
import { RememberView } from "./RememberView";

type View = "day" | "week" | "month";
// what the day and week views show: the tasks, the repeating timetable, or the day's notes
type Mode = "tasks" | "timetable" | "notes";

// the timetables behind the Timetable tab: the usual one, and the workout and food plans.
// The dots under the tab pick one; pressing the tab again steps to the next.
type TT = "time" | "workout" | "food";
const TT_VIEWS: { id: TT; label: string }[] = [
  { id: "time", label: "Timetable" },
  { id: "workout", label: "Workouts" },
  { id: "food", label: "Food" },
];
const TT_KEY = "kaizen:timetable-kind";
const readTT = (): TT => {
  try {
    const v = localStorage.getItem(TT_KEY);
    return TT_VIEWS.some((t) => t.id === v) ? (v as TT) : "time";
  } catch {
    return "time";
  }
};

const MODES: { id: Mode; label: string }[] = [
  { id: "tasks", label: "Tasks" },
  { id: "timetable", label: "Timetable" },
  { id: "notes", label: "Notes" },
];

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
  // Tasks <-> Timetable <-> Notes toggle; only meaningful in the day and week views
  const [mode, setMode] = useState<Mode>("tasks");
  // inside Notes: the day notes, or the list of things to remember
  const [notesTab, setNotesTab] = useState<"notes" | "remember">("notes");
  // which timetable the Timetable tab shows (remembered on this browser)
  const [ttKind, setTTKind] = useState<TT>(readTT);
  const pickTT = (next: TT) => {
    setTTKind(next);
    try {
      localStorage.setItem(TT_KEY, next);
    } catch {
      // storage blocked: the choice only lasts until reload
    }
  };
  const { data: session } = authClient.useSession();
  const { pages, ready, toggle } = usePages(session?.user?.id ?? null);
  const hasTimetable = pages.includes("timetable");
  const hasNotes = pages.includes("notes");
  // the month view has neither; nor does a user who has removed the add-on
  const ttOn = mode === "timetable" && hasTimetable && view !== "month";
  const notesOn = mode === "notes" && hasNotes && view !== "month";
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
    setMode("tasks");
  };

  // Monday = 0, matching the timetable's weekdays
  const weekday = (fromStr(date).getDay() + 6) % 7;

  const pickMode = (next: Mode) => {
    // the first press on Timetable or Notes also switches that add-on on
    if (next === "timetable" && !hasTimetable) void toggle("timetable");
    if (next === "notes" && !hasNotes) void toggle("notes");
    setMode(next);
  };
  const shownMode: Mode = ttOn ? "timetable" : notesOn ? "notes" : "tasks";
  const modeHint: Record<Mode, string> =
    view === "day"
      ? {
          tasks: "This day's tasks",
          timetable: "This day's timetable",
          notes: "This day's note",
        }
      : {
          tasks: "This week's tasks",
          timetable: "The weekly timetable",
          notes: "This week's notes",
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
        {view === "month" ? (
          <h1 className="pl-heading">Tasks</h1>
        ) : (
          <div className="pl-modewrap">
            <div className="pl-mode" role="group" aria-label="What to show">
              {MODES.map((m) => {
                const btn = (
                  <button
                    key={m.id}
                    type="button"
                    className="pl-mode-btn"
                    aria-pressed={
                      shownMode === m.id && !(m.id === "notes" && notesTab === "remember")
                    }
                    disabled={
                      !ready &&
                      ((m.id === "timetable" && !hasTimetable) ||
                        (m.id === "notes" && !hasNotes))
                    }
                    title={
                      m.id === "timetable" && shownMode === "timetable"
                        ? `${modeHint[m.id]}. Press again for the next timetable`
                        : modeHint[m.id]
                    }
                    onClick={() => {
                      if (m.id === "notes") setNotesTab("notes");
                      // pressing Timetable while it is open steps to the next timetable
                      if (m.id === "timetable" && shownMode === "timetable")
                        pickTT(
                          TT_VIEWS[
                            (TT_VIEWS.findIndex((t) => t.id === ttKind) + 1) %
                              TT_VIEWS.length
                          ].id,
                        );
                      pickMode(m.id);
                    }}
                  >
                    {m.label}
                  </button>
                );
                if (m.id !== "timetable") return btn;
                return (
                  <span
                    key={m.id}
                    className="pl-mode-tt"
                    data-on={shownMode === "timetable" || undefined}
                  >
                    {btn}
                    {/* three small dots under the label: timetable, workouts, food */}
                    <span className="pl-dots" role="group" aria-label="Which timetable">
                      {TT_VIEWS.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          className="pl-dot"
                          aria-pressed={ttKind === v.id}
                          aria-label={v.label}
                          title={v.label}
                          onClick={() => {
                            pickTT(v.id);
                            pickMode("timetable");
                          }}
                        />
                      ))}
                    </span>
                  </span>
                );
              })}
            </div>
            {/* the star appears next to the toggle once Notes is open (it shows the things to
                remember). It sits outside the toggle so the toggle never changes size. */}
            {notesOn && (
              <button
                type="button"
                className="pl-mode-btn pl-mode-star"
                aria-pressed={notesTab === "remember"}
                aria-label="Remember"
                title="Things to remember"
                onClick={() => setNotesTab("remember")}
              >
                ★
              </button>
            )}
          </div>
        )}
        <div className="pl-nav">
          {/* the week timetable repeats every week, so it has no date to step through */}
          {/* hidden, not removed, so the header keeps its size when it has no date to step through */}
          {(() => {
            const noDates = (ttOn && view === "week") || (notesOn && notesTab === "remember");
            return (
            <span className="pl-datenav" data-off={noDates || undefined} inert={noDates || undefined}>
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
            </span>
            );
          })()}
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
          {ttKind === "time" ? (
            <TimetableView key={`day-${weekday}`} weekday={weekday} />
          ) : (
            <PlanView key={`${ttKind}-${weekday}`} kind={ttKind} weekday={weekday} />
          )}
        </div>
      )}
      {notesOn && notesTab === "remember" && (
        <div className="pl-body">
          <RememberView />
        </div>
      )}
      {view === "day" && notesOn && notesTab === "notes" && (
        <div className="pl-body">
          <NotesView
            view="day"
            date={date}
            weekStart={weekStart}
            todayStr={initialDate}
          />
        </div>
      )}
      {view === "day" && !ttOn && !notesOn && (
        <DayView date={date} tasks={tasks} actions={actions} />
      )}
      {view === "week" && ttOn && (
        <div className="pl-body">
          {ttKind === "time" ? (
            <TimetableView key="week" />
          ) : (
            <PlanView key={ttKind} kind={ttKind} />
          )}
        </div>
      )}
      {view === "week" && notesOn && notesTab === "notes" && (
        <div className="pl-body">
          <NotesView
            view="week"
            date={date}
            weekStart={weekStart}
            todayStr={initialDate}
          />
        </div>
      )}
      {view === "week" && !ttOn && !notesOn && (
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
