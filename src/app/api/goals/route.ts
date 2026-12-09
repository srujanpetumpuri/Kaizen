import { and, asc, eq, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import { goals } from "@/db/schema";
import {
  badRequest, isDate, readJson, requireUser, unauthorized,
} from "@/lib/api";
import { WEEK_STARTS_ON, isValidPeriodStart } from "@/lib/periods";

// GET /api/goals?period=week&from=2026-11-23&to=2026-11-23
//   from/to filter on periodStart. For one week pass the Monday as both.
export async function GET(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const q = new URL(req.url).searchParams;
  const period = q.get("period");
  const from = q.get("from");
  const to = q.get("to");
  if (period && period !== "week" && period !== "month")
    return badRequest("period must be week or month");
  if (from && !isDate(from)) return badRequest("from must be YYYY-MM-DD");
  if (to && !isDate(to)) return badRequest("to must be YYYY-MM-DD");

  const conds = [eq(goals.userId, user.id)];
  if (period) conds.push(eq(goals.period, period as "week" | "month"));
  if (from) conds.push(gte(goals.periodStart, from));
  if (to) conds.push(lte(goals.periodStart, to));

  const rows = await db
    .select()
    .from(goals)
    .where(and(...conds))
    .orderBy(asc(goals.periodStart), asc(goals.createdAt));
  return Response.json({ goals: rows });
}

// POST { title, period: "week"|"month", periodStart, target? (default 1), unit? }
//   simple goal  -> target 1
//   count goal   -> target 5, unit "workouts"
export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const body = await readJson(req);
  if (!body) return badRequest("Invalid JSON body");

  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!title || title.length > 200) return badRequest("title must be 1-200 characters");

  const period = body.period;
  if (period !== "week" && period !== "month")
    return badRequest("period must be week or month");

  if (!isDate(body.periodStart)) return badRequest("periodStart must be YYYY-MM-DD");
  if (!isValidPeriodStart(period, body.periodStart))
    return badRequest(
      period === "month"
        ? "periodStart must be the 1st of the month"
        : `periodStart must be the first day of the week (day ${WEEK_STARTS_ON})`,
    );

  const target = body.target ?? 1;
  if (!Number.isInteger(target) || (target as number) < 1 || (target as number) > 1000)
    return badRequest("target must be an integer from 1 to 1000");

  let unit: string | null = null;
  if (body.unit != null) {
    if (typeof body.unit !== "string" || body.unit.length > 30)
      return badRequest("unit must be a string up to 30 characters");
    unit = body.unit.trim() || null;
  }

  const [row] = await db
    .insert(goals)
    .values({
      userId: user.id,
      title,
      period,
      periodStart: body.periodStart,
      target: target as number,
      unit,
    })
    .returning();
  return Response.json({ goal: row }, { status: 201 });
}
