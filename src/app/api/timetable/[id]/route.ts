import { and, eq, gt, lt, ne } from "drizzle-orm";
import { db } from "@/db";
import { timetableBlocks as tb } from "@/db/schema";
import {
  badRequest, conflict, isUuid, notFound, readJson, requireUser, unauthorized,
} from "@/lib/api";
import { blockProblem } from "@/lib/timetable";

type Ctx = { params: Promise<{ id: string }> };

const cols = {
  id: tb.id,
  weekday: tb.weekday,
  startTime: tb.startTime,
  endTime: tb.endTime,
  title: tb.title,
};

// PATCH any of { title, weekday, startTime, endTime }; the result must still be a valid block
export async function PATCH(req: Request, { params }: Ctx) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!isUuid(id)) return notFound();

  const body = await readJson(req);
  if (!body) return badRequest("Invalid JSON body");

  const [current] = await db
    .select(cols)
    .from(tb)
    .where(and(eq(tb.id, id), eq(tb.userId, user.id)));
  if (!current) return notFound();

  const next = {
    title: "title" in body ? body.title : current.title,
    weekday: "weekday" in body ? body.weekday : current.weekday,
    startTime: "startTime" in body ? body.startTime : current.startTime,
    endTime: "endTime" in body ? body.endTime : current.endTime,
  };
  const problem = blockProblem(next as Parameters<typeof blockProblem>[0]);
  if (problem) return badRequest(problem);

  const weekday = next.weekday as number;
  const startTime = next.startTime as string;
  const endTime = next.endTime as string;

  const [clash] = await db
    .select({ id: tb.id })
    .from(tb)
    .where(
      and(
        eq(tb.userId, user.id),
        eq(tb.weekday, weekday),
        lt(tb.startTime, endTime),
        gt(tb.endTime, startTime),
        ne(tb.id, id),
      ),
    )
    .limit(1);
  if (clash) return conflict("That time overlaps another activity");

  const [row] = await db
    .update(tb)
    .set({ weekday, startTime, endTime, title: (next.title as string).trim() })
    .where(and(eq(tb.id, id), eq(tb.userId, user.id)))
    .returning(cols);
  return row ? Response.json({ block: row }) : notFound();
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!isUuid(id)) return notFound();

  const deleted = await db
    .delete(tb)
    .where(and(eq(tb.id, id), eq(tb.userId, user.id)))
    .returning({ id: tb.id });
  return deleted.length ? Response.json({ ok: true }) : notFound();
}
