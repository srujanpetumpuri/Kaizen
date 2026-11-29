import { and, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import { focusSessions, sessionPauses } from "@/db/schema";
import {
  badRequest, conflict, isUuid, notFound, readJson, requireUser, unauthorized,
} from "@/lib/api";
import { completeIfDone, loadPauses, serializeSession } from "@/lib/timer";

type Ctx = { params: Promise<{ id: string }> };

// PATCH { action: "pause" | "resume" | "complete" | "skip" }
//   pause    frontend pressed Pause  -> backend records the pause
//   resume   frontend pressed Resume -> backend closes the open pause
//   complete frontend timer hit 00:00 -> backend verifies the full time passed
//   skip     skip a break (focus sessions are reset with DELETE instead)
export async function PATCH(req: Request, { params }: Ctx) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!isUuid(id)) return notFound();

  const body = await readJson(req);
  const action = body?.action;
  if (action !== "pause" && action !== "resume" && action !== "complete" && action !== "skip")
    return badRequest("action must be pause, resume, complete or skip");

  const [s] = await db
    .select()
    .from(focusSessions)
    .where(and(eq(focusSessions.id, id), eq(focusSessions.userId, user.id)));
  if (!s) return notFound();

  const now = new Date();
  const pauses = await loadPauses(id);

  if (action === "complete") {
    if (s.status === "paused") return conflict("Resume the session first");
    if (s.status !== "running") return conflict(`Session is already ${s.status}`);
    const r = await completeIfDone(s, pauses, now);
    if (!r.finished)
      return conflict("Session is not finished yet", { remainingMs: r.remainingMs });
    return Response.json({ session: serializeSession(r.session, pauses, now) });
  }

  if (action === "pause") {
    if (s.status !== "running") return conflict("Session is not running");
    // if the time already ran out, complete it instead of pausing
    const r = await completeIfDone(s, pauses, now);
    if (r.finished)
      return conflict("Session already finished", {
        session: serializeSession(r.session, pauses, now),
      });
    const [updated] = await db
      .update(focusSessions)
      .set({ status: "paused" })
      .where(and(eq(focusSessions.id, id), eq(focusSessions.status, "running")))
      .returning();
    if (!updated) return conflict("Session is not running");
    await db.insert(sessionPauses).values({ sessionId: id, pausedAt: now });
    const fresh = await loadPauses(id);
    return Response.json({ session: serializeSession(updated, fresh, now) });
  }

  if (action === "resume") {
    if (s.status !== "paused") return conflict("Session is not paused");
    const [updated] = await db
      .update(focusSessions)
      .set({ status: "running" })
      .where(and(eq(focusSessions.id, id), eq(focusSessions.status, "paused")))
      .returning();
    if (!updated) return conflict("Session is not paused");
    await db
      .update(sessionPauses)
      .set({ resumedAt: now })
      .where(and(eq(sessionPauses.sessionId, id), isNull(sessionPauses.resumedAt)));
    const fresh = await loadPauses(id);
    return Response.json({ session: serializeSession(updated, fresh, now) });
  }

  // skip
  if (s.kind !== "break")
    return badRequest("Only breaks can be skipped; use DELETE to reset a focus session");
  if (s.status !== "running" && s.status !== "paused")
    return conflict(`Session is already ${s.status}`);
  await db
    .update(sessionPauses)
    .set({ resumedAt: now })
    .where(and(eq(sessionPauses.sessionId, id), isNull(sessionPauses.resumedAt)));
  const [updated] = await db
    .update(focusSessions)
    .set({ status: "skipped", endedAt: now })
    .where(and(eq(focusSessions.id, id), inArray(focusSessions.status, ["running", "paused"])))
    .returning();
  if (!updated) return conflict("Session is no longer active");
  const fresh = await loadPauses(id);
  return Response.json({ session: serializeSession(updated, fresh, now) });
}

// DELETE = Reset. The active run disappears completely (pauses cascade).
// Finished sessions cannot be deleted this way, so history is safe.
export async function DELETE(_req: Request, { params }: Ctx) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!isUuid(id)) return notFound();

  const deleted = await db
    .delete(focusSessions)
    .where(
      and(
        eq(focusSessions.id, id),
        eq(focusSessions.userId, user.id),
        inArray(focusSessions.status, ["running", "paused"]),
      ),
    )
    .returning({ id: focusSessions.id });
  return deleted.length ? Response.json({ ok: true }) : notFound();
}
