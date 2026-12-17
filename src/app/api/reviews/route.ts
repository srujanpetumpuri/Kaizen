import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { reviewLog } from "@/db/schema";
import { badRequest, isDate, readJson, requireUser, unauthorized } from "@/lib/api";
import { isKind } from "@/lib/reminders";

// GET /api/reviews?date=2026-12-11 -> { kinds }  (which pop-ups were already dealt with that day)
export async function GET(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const date = new URL(req.url).searchParams.get("date");
  if (!isDate(date)) return badRequest("date must be YYYY-MM-DD");
  const rows = await db
    .select({ kind: reviewLog.kind })
    .from(reviewLog)
    .where(and(eq(reviewLog.userId, user.id), eq(reviewLog.date, date)));
  return Response.json({ kinds: rows.map((r) => r.kind) });
}

// POST { date, kind } -> marks that pop-up as done for the day
export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const body = await readJson(req);
  if (!body) return badRequest("Invalid JSON body");
  if (!isDate(body.date)) return badRequest("date must be YYYY-MM-DD");
  if (!isKind(body.kind)) return badRequest("kind must be evening or morning");
  await db
    .insert(reviewLog)
    .values({ userId: user.id, date: body.date, kind: body.kind })
    .onConflictDoNothing();
  return Response.json({ ok: true });
}
