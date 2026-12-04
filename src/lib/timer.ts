import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { focusSessions, sessionPauses } from "@/db/schema";

export const FOCUS_MS = 25 * 60 * 1000;
export const BREAK_MS = 5 * 60 * 1000;
const TOLERANCE_MS = 1500; // network / rounding slack when the client says "done"

export type Session = typeof focusSessions.$inferSelect;
export type Pause = typeof sessionPauses.$inferSelect;

/** Active time = (end or now) - start - time spent paused. Frozen while paused. */
export function elapsedMs(s: Session, pauses: Pause[], now = new Date()) {
  const end = s.endedAt ?? now;
  let paused = 0;
  for (const p of pauses) {
    const resumed = p.resumedAt ?? end;
    paused += Math.max(0, resumed.getTime() - p.pausedAt.getTime());
  }
  return Math.max(0, end.getTime() - s.startedAt.getTime() - paused);
}

export async function loadPauses(sessionId: string) {
  return db
    .select()
    .from(sessionPauses)
    .where(eq(sessionPauses.sessionId, sessionId))
    .orderBy(asc(sessionPauses.pausedAt));
}

export function serializeSession(s: Session, pauses: Pause[], now = new Date()) {
  const elapsed = Math.min(elapsedMs(s, pauses, now), s.plannedMs);
  const pausedMs = pauses.reduce((sum, p) => {
    const end = p.resumedAt ?? s.endedAt ?? now;
    return sum + Math.max(0, end.getTime() - p.pausedAt.getTime());
  }, 0);
  return {
    id: s.id,
    kind: s.kind,
    status: s.status,
    taskId: s.taskId,
    topicId: s.topicId,
    plannedMs: s.plannedMs,
    startedAt: s.startedAt,
    endedAt: s.endedAt,
    elapsedMs: elapsed,
    remainingMs: Math.max(0, s.plannedMs - elapsed),
    wasPaused: pauses.length > 0,
    pauseCount: pauses.length,
    pausedMs,
  };
}

/**
 * If a running session has reached its planned time, mark it completed.
 * endedAt is the moment it really finished, even if the client (or a closed
 * tab) reports in late.
 */
export async function completeIfDone(
  s: Session,
  pauses: Pause[],
  now = new Date(),
): Promise<{ finished: boolean; session: Session; remainingMs: number }> {
  const elapsed = elapsedMs(s, pauses, now);
  const remainingMs = Math.max(0, s.plannedMs - elapsed);
  if (s.status !== "running" || elapsed < s.plannedMs - TOLERANCE_MS) {
    return { finished: false, session: s, remainingMs };
  }
  const endedAt = new Date(now.getTime() - Math.max(0, elapsed - s.plannedMs));
  const [updated] = await db
    .update(focusSessions)
    .set({ status: "completed", endedAt })
    .where(and(eq(focusSessions.id, s.id), eq(focusSessions.status, "running")))
    .returning();
  return updated
    ? { finished: true, session: updated, remainingMs: 0 }
    : { finished: false, session: s, remainingMs };
}

/** The user's running/paused session (if any). Lazily finishes one that ran out while the tab was closed. */
export async function getActiveSession(userId: string, now = new Date()) {
  const [s] = await db
    .select()
    .from(focusSessions)
    .where(
      and(
        eq(focusSessions.userId, userId),
        inArray(focusSessions.status, ["running", "paused"]),
      ),
    )
    .limit(1);
  if (!s) return { active: null, justFinished: null };

  const pauses = await loadPauses(s.id);
  const r = await completeIfDone(s, pauses, now);
  if (r.finished) {
    return { active: null, justFinished: serializeSession(r.session, pauses, now) };
  }
  return { active: serializeSession(s, pauses, now), justFinished: null };
}
