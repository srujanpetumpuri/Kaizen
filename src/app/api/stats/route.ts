import { and, eq, getTableColumns, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import { focusSessions, sessionPauses, tasks, topics } from "@/db/schema";
import { requireUser, unauthorized } from "@/lib/api";
import { elapsedMs, type Pause } from "@/lib/timer";

// GET /api/stats?tz=Asia/Kolkata
// -> { topics, days, tasksDone, untagged, untaggedCount }
//   days:      one row per (local day, topic) of completed focus sessions
//   tasksDone: tasks ticked off per local day
//   untagged:  the latest sessions without a topic, so they can be tagged later
// Only completed focus sessions count, and the time is the real focused time
// (start to end minus pauses), the same maths the timer itself uses. Days are
// cut in the caller's time zone, by the moment the session ended.
const UNTAGGED_LIMIT = 300;

export async function GET(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const tz = pickTimeZone(new URL(req.url).searchParams.get("tz"));
  const dayOf = dayFormatter(tz);

  const doneFocus = and(
    eq(focusSessions.userId, user.id),
    eq(focusSessions.kind, "focus"),
    eq(focusSessions.status, "completed"),
  );

  const [sessions, pauseRows, topicRows, doneTasks] = await Promise.all([
    db.select().from(focusSessions).where(doneFocus),
    db
      .select(getTableColumns(sessionPauses))
      .from(sessionPauses)
      .innerJoin(focusSessions, eq(sessionPauses.sessionId, focusSessions.id))
      .where(doneFocus),
    db
      .select({ id: topics.id, name: topics.name, color: topics.color })
      .from(topics)
      .where(eq(topics.userId, user.id)),
    db
      .select({ completedAt: tasks.completedAt })
      .from(tasks)
      .where(and(eq(tasks.userId, user.id), eq(tasks.completed, true), isNotNull(tasks.completedAt))),
  ]);

  const pausesBySession = new Map<string, Pause[]>();
  for (const p of pauseRows) {
    const list = pausesBySession.get(p.sessionId);
    if (list) list.push(p);
    else pausesBySession.set(p.sessionId, [p]);
  }

  const buckets = new Map<
    string,
    { day: string; topicId: string | null; sessions: number; focusMs: number; }
  >();
  for (const s of sessions) {
    if (!s.endedAt) continue;
    const pauses = pausesBySession.get(s.id) ?? [];
    const day = dayOf(s.endedAt);
    const key = `${day}|${s.topicId ?? ""}`;
    const b = buckets.get(key) ?? {
      day, topicId: s.topicId, sessions: 0, focusMs: 0,
    };
    b.sessions += 1;
    b.focusMs += elapsedMs(s, pauses);
    buckets.set(key, b);
  }

  const taskDays = new Map<string, number>();
  for (const t of doneTasks) {
    const day = dayOf(t.completedAt!);
    taskDays.set(day, (taskDays.get(day) ?? 0) + 1);
  }

  const untaggedAll = sessions
    .filter((s) => !s.topicId && s.endedAt)
    .sort((a, b) => b.endedAt!.getTime() - a.endedAt!.getTime());
  const untagged = untaggedAll.slice(0, UNTAGGED_LIMIT).map((s) => ({
    id: s.id,
    day: dayOf(s.endedAt!),
    endedAt: s.endedAt!.toISOString(),
    focusMs: elapsedMs(s, pausesBySession.get(s.id) ?? []),
  }));

  return Response.json({
    untagged,
    untaggedCount: untaggedAll.length,
    topics: topicRows,
    days: [...buckets.values()].sort((a, b) => a.day.localeCompare(b.day)),
    tasksDone: [...taskDays].map(([day, count]) => ({ day, count })),
  });
}

function pickTimeZone(tz: string | null) {
  if (!tz) return "UTC";
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: tz });
    return tz;
  } catch {
    return "UTC";
  }
}

/** Date -> "YYYY-MM-DD" in the given zone (en-CA prints dates that way). */
function dayFormatter(timeZone: string) {
  const f = new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
  });
  return (d: Date) => f.format(d);
}
