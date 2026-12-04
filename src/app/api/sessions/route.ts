import { and, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { focusSessions, tasks, topics } from "@/db/schema";
import {
  badRequest, conflict, isUniqueViolation, isUuid, readJson, requireUser, unauthorized,
} from "@/lib/api";
import { DEFAULT_SETTINGS, MAX_MINUTES, MIN_MINUTES, isMinutes } from "@/lib/settings";
import { getActiveSession, serializeSession } from "@/lib/timer";

// GET /api/sessions?from=<ISO>&to=<ISO>
// -> { active, justFinished, serverNow, stats? }
//   active:       the running/paused session (restore the timer after a refresh)
//   justFinished: a session that ran out while the tab was closed (play Newt's
//                 collapse, offer the break)
//   stats:        completed focus sessions that ended in [from, to] - pass the
//                 start/end of the user's local day/week as ISO timestamps
export async function GET(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const q = new URL(req.url).searchParams;
  const from = q.get("from") ? new Date(q.get("from")!) : null;
  const to = q.get("to") ? new Date(q.get("to")!) : null;
  if ((from && Number.isNaN(from.getTime())) || (to && Number.isNaN(to.getTime())))
    return badRequest("from/to must be ISO timestamps");

  const now = new Date();
  const { active, justFinished } = await getActiveSession(user.id, now);

  let stats: {
    focusSessions: number;
    focusMs: number;
    byTask: { taskId: string | null; sessions: number; focusMs: number }[];
  } | undefined;

  if (from && to) {
    const rows = await db
      .select({
        taskId: focusSessions.taskId,
        sessions: sql<number>`count(*)::int`,
        focusMs: sql<number>`coalesce(sum(${focusSessions.plannedMs}), 0)::int`,
      })
      .from(focusSessions)
      .where(
        and(
          eq(focusSessions.userId, user.id),
          eq(focusSessions.kind, "focus"),
          eq(focusSessions.status, "completed"),
          gte(focusSessions.endedAt, from),
          lte(focusSessions.endedAt, to),
        ),
      )
      .groupBy(focusSessions.taskId);
    stats = {
      focusSessions: rows.reduce((n, r) => n + r.sessions, 0),
      focusMs: rows.reduce((n, r) => n + r.focusMs, 0),
      byTask: rows,
    };
  }

  return Response.json({ active, justFinished, serverNow: now.toISOString(), stats });
}

// POST { kind?: "focus" | "break", minutes?, taskId?, topicId? }
// -> starts a focus (default) or a break. Without minutes: 25 min focus, 5 min break.
export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const body = (await readJson(req)) ?? {};
  if (body.kind != null && body.kind !== "focus" && body.kind !== "break")
    return badRequest("kind must be focus or break");
  const kind = body.kind === "break" ? "break" : "focus";
  const minutes =
    body.minutes ??
    (kind === "break" ? DEFAULT_SETTINGS.shortBreak : DEFAULT_SETTINGS.focus);
  if (!isMinutes(minutes))
    return badRequest(`minutes must be a whole number from ${MIN_MINUTES} to ${MAX_MINUTES}`);

  let taskId: string | null = null;
  if (body.taskId != null) {
    if (kind === "break") return badRequest("a break cannot be linked to a task");
    if (!isUuid(body.taskId)) return badRequest("taskId must be a uuid");
    const [t] = await db
      .select({ id: tasks.id })
      .from(tasks)
      .where(and(eq(tasks.id, body.taskId), eq(tasks.userId, user.id)));
    if (!t) return badRequest("task not found");
    taskId = t.id;
  }

  let topicId: string | null = null;
  if (body.topicId != null) {
    if (kind === "break") return badRequest("a break cannot have a topic");
    if (!isUuid(body.topicId)) return badRequest("topicId must be a uuid");
    const [t] = await db
      .select({ id: topics.id })
      .from(topics)
      .where(and(eq(topics.id, body.topicId), eq(topics.userId, user.id)));
    if (!t) return badRequest("topic not found");
    topicId = t.id;
  }

  // finish a session that silently ran out, then refuse if another is still active
  const { active } = await getActiveSession(user.id);
  if (active) return conflict("A session is already active", { active });

  try {
    const [row] = await db
      .insert(focusSessions)
      .values({
        userId: user.id,
        taskId,
        topicId,
        kind,
        status: "running",
        plannedMs: minutes * 60 * 1000,
      })
      .returning();
    return Response.json({ session: serializeSession(row, []) }, { status: 201 });
  } catch (e) {
    // two tabs racing: the partial unique index lets only one win
    if (isUniqueViolation(e)) {
      const { active: other } = await getActiveSession(user.id);
      return conflict("A session is already active", { active: other });
    }
    throw e;
  }
}

// PATCH { ids: string[], topicId: string | null }
// Sets (or clears) the topic of finished focus sessions, e.g. to fix sessions
// you forgot to tag. Running sessions, breaks and other people's sessions are
// left alone. -> { updated: <how many changed> }
export async function PATCH(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const body = await readJson(req);
  if (!body) return badRequest("Invalid JSON body");
  const { ids, topicId } = body;
  if (!Array.isArray(ids) || ids.length < 1 || ids.length > 200 || !ids.every(isUuid))
    return badRequest("ids must be 1-200 session ids");
  if (topicId !== null && !isUuid(topicId))
    return badRequest("topicId must be a topic id or null");

  if (topicId) {
    const [t] = await db
      .select({ id: topics.id })
      .from(topics)
      .where(and(eq(topics.id, topicId), eq(topics.userId, user.id)));
    if (!t) return badRequest("topic not found");
  }

  const changed = await db
    .update(focusSessions)
    .set({ topicId })
    .where(
      and(
        eq(focusSessions.userId, user.id),
        eq(focusSessions.kind, "focus"),
        eq(focusSessions.status, "completed"),
        inArray(focusSessions.id, ids as string[]),
      ),
    )
    .returning({ id: focusSessions.id });
  return Response.json({ updated: changed.length });
}
