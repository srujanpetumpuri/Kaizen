import { and, asc, eq, gte, isNull, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { tasks } from "@/db/schema";
import {
  badRequest, isDate, isTime, readJson, requireUser, unauthorized,
} from "@/lib/api";

// GET /api/tasks?from=2026-11-23&to=2026-11-29   (calendar / weekly views)
// GET /api/tasks?unscheduled=1                    (backlog)
export async function GET(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const q = new URL(req.url).searchParams;
  const from = q.get("from");
  const to = q.get("to");
  if (from && !isDate(from)) return badRequest("from must be YYYY-MM-DD");
  if (to && !isDate(to)) return badRequest("to must be YYYY-MM-DD");

  const conds = [eq(tasks.userId, user.id)];
  if (q.get("unscheduled") === "1") conds.push(isNull(tasks.dueDate));
  if (from) conds.push(gte(tasks.dueDate, from));
  if (to) conds.push(lte(tasks.dueDate, to));

  const rows = await db
    .select()
    .from(tasks)
    .where(and(...conds))
    .orderBy(asc(tasks.dueDate), asc(tasks.sortOrder), asc(tasks.createdAt));
  return Response.json({ tasks: rows });
}

// POST { title, notes?, dueDate? }   dueDate null/omitted = unscheduled
export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const body = await readJson(req);
  if (!body) return badRequest("Invalid JSON body");

  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!title || title.length > 200) return badRequest("title must be 1-200 characters");

  let notes: string | null = null;
  if (body.notes != null) {
    if (typeof body.notes !== "string" || body.notes.length > 2000)
      return badRequest("notes must be a string up to 2000 characters");
    notes = body.notes;
  }

  let dueDate: string | null = null;
  if (body.dueDate != null) {
    if (!isDate(body.dueDate)) return badRequest("dueDate must be YYYY-MM-DD or null");
    dueDate = body.dueDate;
  }

  let dueTime: string | null = null;
  if (body.dueTime != null) {
    if (!isTime(body.dueTime)) return badRequest("dueTime must be HH:MM (24h) or null");
    dueTime = body.dueTime;
  }

  // put the new task at the end of its day
  const [{ max }] = await db
    .select({ max: sql<number | null>`max(${tasks.sortOrder})` })
    .from(tasks)
    .where(
      and(
        eq(tasks.userId, user.id),
        dueDate === null ? isNull(tasks.dueDate) : eq(tasks.dueDate, dueDate),
      ),
    );

  const [row] = await db
    .insert(tasks)
    .values({ userId: user.id, title, notes, dueDate, dueTime, sortOrder: (max ?? -1) + 1 })
    .returning();
  return Response.json({ task: row }, { status: 201 });
}
