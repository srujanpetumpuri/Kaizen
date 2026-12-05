import { and, asc, eq, gt, lt } from "drizzle-orm";
import { db } from "@/db";
import { timetableBlocks as tb } from "@/db/schema";
import {
  badRequest, conflict, readJson, requireUser, unauthorized,
} from "@/lib/api";
import { blockProblem } from "@/lib/timetable";

const cols = {
  id: tb.id,
  weekday: tb.weekday,
  startTime: tb.startTime,
  endTime: tb.endTime,
  title: tb.title,
};

// GET /api/timetable -> { blocks }  (by weekday, then start time)
export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();

  const rows = await db
    .select(cols)
    .from(tb)
    .where(eq(tb.userId, user.id))
    .orderBy(asc(tb.weekday), asc(tb.startTime));
  return Response.json({ blocks: rows });
}

// POST { title, weekday, startTime, endTime }. Blocks on the same day can't overlap.
export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const body = await readJson(req);
  if (!body) return badRequest("Invalid JSON body");
  const problem = blockProblem(body);
  if (problem) return badRequest(problem);

  const weekday = body.weekday as number;
  const startTime = body.startTime as string;
  const endTime = body.endTime as string;

  // "HH:MM" strings sort the same as the times they stand for
  const [clash] = await db
    .select({ id: tb.id })
    .from(tb)
    .where(
      and(
        eq(tb.userId, user.id),
        eq(tb.weekday, weekday),
        lt(tb.startTime, endTime),
        gt(tb.endTime, startTime),
      ),
    )
    .limit(1);
  if (clash) return conflict("That time overlaps another activity");

  const [row] = await db
    .insert(tb)
    .values({
      userId: user.id,
      weekday,
      startTime,
      endTime,
      title: (body.title as string).trim(),
    })
    .returning(cols);
  return Response.json({ block: row }, { status: 201 });
}
