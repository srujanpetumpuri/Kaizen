import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { rememberItems as ri } from "@/db/schema";
import {
  badRequest, isDate, isUuid, notFound, readJson, requireUser, unauthorized,
} from "@/lib/api";
import { REMEMBER_MAX } from "@/lib/reminders";

const cols = { id: ri.id, text: ri.text, pinned: ri.pinned, date: ri.date };

// GET /api/remember -> { items }  (pinned first, then newest)
export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();
  const items = await db
    .select(cols)
    .from(ri)
    .where(eq(ri.userId, user.id))
    .orderBy(desc(ri.pinned), desc(ri.createdAt))
    .limit(500);
  return Response.json({ items });
}

// POST { text, date, pinned? } -> { item }
export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const body = await readJson(req);
  if (!body) return badRequest("Invalid JSON body");

  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text || text.length > REMEMBER_MAX)
    return badRequest(`text must be 1-${REMEMBER_MAX} characters`);
  if (!isDate(body.date)) return badRequest("date must be YYYY-MM-DD");
  const pinned = body.pinned === true;

  const [item] = await db
    .insert(ri)
    .values({ userId: user.id, text, date: body.date, pinned })
    .returning(cols);
  return Response.json({ item }, { status: 201 });
}

// PATCH { id, pinned?, text? } -> { item }
export async function PATCH(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const body = await readJson(req);
  if (!body) return badRequest("Invalid JSON body");
  if (!isUuid(body.id)) return notFound();

  const set: Partial<typeof ri.$inferInsert> = {};
  if ("pinned" in body) {
    if (typeof body.pinned !== "boolean") return badRequest("pinned must be a boolean");
    set.pinned = body.pinned;
  }
  if ("text" in body) {
    const t = typeof body.text === "string" ? body.text.trim() : "";
    if (!t || t.length > REMEMBER_MAX)
      return badRequest(`text must be 1-${REMEMBER_MAX} characters`);
    set.text = t;
  }
  if (!Object.keys(set).length) return badRequest("Nothing to change");

  const [item] = await db
    .update(ri)
    .set(set)
    .where(and(eq(ri.id, body.id), eq(ri.userId, user.id)))
    .returning(cols);
  return item ? Response.json({ item }) : notFound();
}

// DELETE /api/remember?id=...
export async function DELETE(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const id = new URL(req.url).searchParams.get("id");
  if (!isUuid(id)) return notFound();
  const gone = await db
    .delete(ri)
    .where(and(eq(ri.id, id), eq(ri.userId, user.id)))
    .returning({ id: ri.id });
  return gone.length ? Response.json({ ok: true }) : notFound();
}
