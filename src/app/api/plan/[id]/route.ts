import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { planItems as pi } from "@/db/schema";
import { isUuid, notFound, requireUser, unauthorized } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(_req: Request, { params }: Ctx) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!isUuid(id)) return notFound();

  const deleted = await db
    .delete(pi)
    .where(and(eq(pi.id, id), eq(pi.userId, user.id)))
    .returning({ id: pi.id });
  return deleted.length ? Response.json({ ok: true }) : notFound();
}
