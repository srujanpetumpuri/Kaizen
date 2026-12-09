import { and, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { topics } from "@/db/schema";
import {
  badRequest, conflict, isUniqueViolation, isUuid, notFound, readJson,
  requireUser, unauthorized,
} from "@/lib/api";
import { TOPIC_NAME_MAX, cleanTopicName, isHexColor } from "@/lib/topics";

type Ctx = { params: Promise<{ id: string }> };

// PATCH { name?, color? }  rename a topic (every session follows, since they point at the id)
export async function PATCH(req: Request, { params }: Ctx) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!isUuid(id)) return notFound();

  const body = await readJson(req);
  if (!body) return badRequest("Invalid JSON body");

  const patch: Partial<typeof topics.$inferInsert> = {};
  if (body.name !== undefined) {
    const name = cleanTopicName(body.name);
    if (!name || name.length > TOPIC_NAME_MAX)
      return badRequest(`name must be 1-${TOPIC_NAME_MAX} characters`);
    const [clash] = await db
      .select({ id: topics.id })
      .from(topics)
      .where(
        and(
          eq(topics.userId, user.id),
          ne(topics.id, id),
          sql`lower(${topics.name}) = lower(${name})`,
        ),
      );
    if (clash) return conflict("You already have a topic with that name");
    patch.name = name;
  }
  if (body.color !== undefined) {
    if (body.color !== null && !isHexColor(body.color))
      return badRequest("color must be #rrggbb or null");
    patch.color = body.color as string | null;
  }
  if (!Object.keys(patch).length) return badRequest("Nothing to update");

  try {
    const [row] = await db
      .update(topics)
      .set(patch)
      .where(and(eq(topics.id, id), eq(topics.userId, user.id)))
      .returning({ id: topics.id, name: topics.name, color: topics.color });
    return row ? Response.json({ topic: row }) : notFound();
  } catch (e) {
    if (isUniqueViolation(e)) return conflict("You already have a topic with that name");
    throw e;
  }
}

// DELETE removes the topic; its sessions are kept and become "No topic".
export async function DELETE(_req: Request, { params }: Ctx) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!isUuid(id)) return notFound();

  const deleted = await db
    .delete(topics)
    .where(and(eq(topics.id, id), eq(topics.userId, user.id)))
    .returning({ id: topics.id });
  return deleted.length ? Response.json({ ok: true }) : notFound();
}
