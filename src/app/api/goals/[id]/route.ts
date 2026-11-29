import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { goals } from "@/db/schema";
import {
  badRequest, isUuid, notFound, readJson, requireUser, unauthorized,
} from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

// PATCH any of: { title, target, unit, progress (absolute), increment (+1 / -1) }
export async function PATCH(req: Request, { params }: Ctx) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!isUuid(id)) return notFound();

  const body = await readJson(req);
  if (!body) return badRequest("Invalid JSON body");

  const [row] = await db
    .select()
    .from(goals)
    .where(and(eq(goals.id, id), eq(goals.userId, user.id)));
  if (!row) return notFound();

  const patch: Partial<typeof goals.$inferInsert> = { updatedAt: new Date() };
  let target = row.target;
  let progress = row.progress;

  if ("title" in body) {
    const t = typeof body.title === "string" ? body.title.trim() : "";
    if (!t || t.length > 200) return badRequest("title must be 1-200 characters");
    patch.title = t;
  }
  if ("unit" in body) {
    if (body.unit !== null && (typeof body.unit !== "string" || body.unit.length > 30))
      return badRequest("unit must be a string up to 30 characters or null");
    patch.unit = typeof body.unit === "string" ? body.unit.trim() || null : null;
  }
  if ("target" in body) {
    if (!Number.isInteger(body.target) || (body.target as number) < 1 || (body.target as number) > 1000)
      return badRequest("target must be an integer from 1 to 1000");
    target = body.target as number;
  }
  if ("progress" in body) {
    if (!Number.isInteger(body.progress)) return badRequest("progress must be an integer");
    progress = body.progress as number;
  }
  if ("increment" in body) {
    if (!Number.isInteger(body.increment)) return badRequest("increment must be an integer");
    progress += body.increment as number;
  }

  progress = Math.min(Math.max(progress, 0), target);
  patch.target = target;
  patch.progress = progress;
  patch.completedAt = progress >= target ? (row.completedAt ?? new Date()) : null;

  const [updated] = await db
    .update(goals)
    .set(patch)
    .where(and(eq(goals.id, id), eq(goals.userId, user.id)))
    .returning();
  return Response.json({ goal: updated });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!isUuid(id)) return notFound();

  const deleted = await db
    .delete(goals)
    .where(and(eq(goals.id, id), eq(goals.userId, user.id)))
    .returning({ id: goals.id });
  return deleted.length ? Response.json({ ok: true }) : notFound();
}
