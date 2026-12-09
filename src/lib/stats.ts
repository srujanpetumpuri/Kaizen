import { addDays, addMonths, fromStr, startOfMonth, startOfWeek } from "./dates";

/** One row per (local day, topic) of completed focus sessions, from /api/stats. */
export type DayRow = {
  day: string;
  topicId: string | null;
  sessions: number;
  focusMs: number;
};
export type TaskDay = { day: string; count: number };
/** A finished focus session that has no topic yet. */
export type UntaggedSession = {
  id: string;
  day: string;
  endedAt: string; // ISO
  focusMs: number;
};

export type Range = "week" | "month" | "all";
export const RANGE_LABEL: Record<Range, string> = {
  week: "This week",
  month: "This month",
  all: "All time",
};

/** Inclusive [from, to] local dates. "all" is open-ended. */
export function rangeBounds(range: Range, todayStr: string): [string, string] {
  if (range === "week") {
    const s = startOfWeek(todayStr);
    return [s, addDays(s, 6)];
  }
  if (range === "month") {
    const s = startOfMonth(todayStr);
    return [s, addDays(addMonths(s, 1), -1)];
  }
  return ["0000-01-01", "9999-12-31"];
}

export const inRange = (day: string, [from, to]: [string, string]) =>
  day >= from && day <= to;

/** "2h 05m", "45m", "0m" */
export function fmtDuration(ms: number) {
  const mins = Math.round(ms / 60000);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
}

export function focusByDay(rows: DayRow[]) {
  const m = new Map<string, number>();
  for (const r of rows) m.set(r.day, (m.get(r.day) ?? 0) + r.focusMs);
  return m;
}

/** Consecutive days with at least one finished session. Today may still be empty without breaking the streak. */
export function streaks(byDay: Map<string, number>, todayStr: string) {
  const days = [...byDay.keys()].filter((d) => (byDay.get(d) ?? 0) > 0).sort();

  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of days) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }

  let current = 0;
  let d = byDay.get(todayStr) ? todayStr : addDays(todayStr, -1);
  while (byDay.get(d)) {
    current += 1;
    d = addDays(d, -1);
  }
  return { current, best };
}

export type TopicTotal = {
  topicId: string | null;
  focusMs: number;
  sessions: number;
};

/** Time per topic inside the range, biggest first. */
export function totalsByTopic(rows: DayRow[]): TopicTotal[] {
  const m = new Map<string | null, TopicTotal>();
  for (const r of rows) {
    const t = m.get(r.topicId) ?? { topicId: r.topicId, focusMs: 0, sessions: 0 };
    t.focusMs += r.focusMs;
    t.sessions += r.sessions;
    m.set(r.topicId, t);
  }
  return [...m.values()].sort((a, b) => b.focusMs - a.focusMs);
}

/** Dates the per-day chart shows: the week / month itself, or the last 30 days for "all time". */
export function chartDays(range: Range, todayStr: string) {
  if (range === "all") {
    return Array.from({ length: 30 }, (_, i) => addDays(todayStr, i - 29));
  }
  const [from, to] = rangeBounds(range, todayStr);
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

/** Heatmap grid: `weeks` Monday-first columns ending with the current week. Days after today are null. */
export function heatmapCells(todayStr: string, weeks = 26) {
  const start = addDays(startOfWeek(todayStr), -7 * (weeks - 1));
  return Array.from({ length: weeks * 7 }, (_, i) => {
    const day = addDays(start, i);
    return day > todayStr ? null : day;
  });
}

/** 0 = nothing, 1..4 = share of your busiest day. */
export const heatLevel = (ms: number, max: number) =>
  ms <= 0 || max <= 0 ? 0 : Math.min(4, Math.max(1, Math.ceil((ms / max) * 4)));

export const weekdayShort = (s: string) =>
  fromStr(s).toLocaleDateString("en-US", { weekday: "short" });
