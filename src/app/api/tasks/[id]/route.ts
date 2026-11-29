import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { tasks } from "@/db/schema";
import {
  badRequest, isDate, isTime, isUuid, notFound, readJson, requireUser, unauthorized,
} from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

// PATCH any of: { title, notes, dueDate (move to another day / null), completed, sortOrder }
export async function PATCH(req: Request, { params }: Ctx) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!isUuid(id)) return notFound();

  const body = await readJson(req);
  if (!body) return badRequest("Invalid JSON body");

  const patch: Partial<typeof tasks.$inferInsert> = { updatedAt: new Date() };

  if ("title" in body) {
    const t = typeof body.title === "string" ? body.title.trim() : "";
    if (!t || t.length > 200) return badRequest("title must be 1-200 characters");
    patch.title = t;
  }
  if ("notes" in body) {
    if (body.notes !== null && (typeof body.notes !== "string" || body.notes.length > 2000))
      return badRequest("notes must be a string up to 2000 characters or null");
    patch.notes = body.notes as string | null;
  }
  if ("dueDate" in body) {
    if (body.dueDate !== null && !isDate(body.dueDate))
      return badRequest("dueDate must be YYYY-MM-DD or null");
    patch.dueDate = body.dueDate as string | null;
  }
  if ("dueTime" in body) {
    if (body.dueTime !== null && !isTime(body.dueTime))
      return badRequest("dueTime must be HH:MM (24h) or null");
    patch.dueTime = body.dueTime as string | null;
  }
  if ("completed" in body) {
    if (typeof body.completed !== "boolean") return badRequest("completed must be a boolean");
    patch.completed = body.completed;
    patch.completedAt = body.completed ? new Date() : null;
  }
  if ("sortOrder" in body) {
    if (!Number.isInteger(body.sortOrder)) return badRequest("sortOrder must be an integer");
    patch.sortOrder = body.sortOrder as number;
  }

  const [row] = await db
    .update(tasks)
    .set(patch)
    .where(and(eq(tasks.id, id), eq(tasks.userId, user.id)))
    .returning();
  return row ? Response.json({ task: row }) : notFound();
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!isUuid(id)) return notFound();

  const deleted = await db
    .delete(tasks)
    .where(and(eq(tasks.id, id), eq(tasks.userId, user.id)))
    .returning({ id: tasks.id });
  return deleted.length ? Response.json({ ok: true }) : notFound();
}
