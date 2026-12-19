import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { dishes as d, dishNotes as n } from "@/db/schema";
import {
  badRequest, isUuid, notFound, readJson, requireUser, unauthorized,
} from "@/lib/api";
import { noteProblem } from "@/lib/dish";

type Ctx = { params: Promise<{ id: string }> };

// POST { text } adds a note to the dish; the server stamps when it was written
export async function POST(req: Request, { params }: Ctx) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!isUuid(id)) return notFound();

  const body = await readJson(req);
  if (!body) return badRequest("Invalid JSON body");
  const problem = noteProblem(body.text);
  if (problem) return badRequest(problem);

  const [dish] = await db
    .select({ id: d.id })
    .from(d)
    .where(and(eq(d.id, id), eq(d.userId, user.id)));
  if (!dish) return notFound();

  const [row] = await db
    .insert(n)
    .values({ dishId: id, userId: user.id, text: (body.text as string).trim() })
    .returning({ id: n.id, text: n.text, createdAt: n.createdAt });
  return Response.json({ note: row }, { status: 201 });
}

// DELETE /api/dishes/<id>/notes?note=<note id>
export async function DELETE(req: Request, { params }: Ctx) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const noteId = new URL(req.url).searchParams.get("note");
  if (!isUuid(id) || !isUuid(noteId)) return notFound();

  const deleted = await db
    .delete(n)
    .where(and(eq(n.id, noteId), eq(n.dishId, id), eq(n.userId, user.id)))
    .returning({ id: n.id });
  return deleted.length ? Response.json({ ok: true }) : notFound();
}
