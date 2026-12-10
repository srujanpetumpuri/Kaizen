import { and, desc, eq, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import { dailyNotes as dn } from "@/db/schema";
import {
  badRequest, isDate, readJson, requireUser, unauthorized,
} from "@/lib/api";
import { NOTE_MAX } from "@/lib/notes";

const cols = { date: dn.date, content: dn.content };

// GET /api/notes?from=2026-12-07&to=2026-12-13 -> { notes }  (newest day first)
// Without from/to: the latest 500 notes.
export async function GET(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const q = new URL(req.url).searchParams;
  const from = q.get("from");
  const to = q.get("to");
  if (from && !isDate(from)) return badRequest("from must be YYYY-MM-DD");
  if (to && !isDate(to)) return badRequest("to must be YYYY-MM-DD");

  const conds = [eq(dn.userId, user.id)];
  if (from) conds.push(gte(dn.date, from));
  if (to) conds.push(lte(dn.date, to));

  const rows = await db
    .select(cols)
    .from(dn)
    .where(and(...conds))
    .orderBy(desc(dn.date))
    .limit(500);
  return Response.json({ notes: rows });
}

// PUT { date, content } -> { note }. Saves the day's note; empty content deletes it (note: null).
export async function PUT(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const body = await readJson(req);
  if (!body) return badRequest("Invalid JSON body");
  if (!isDate(body.date)) return badRequest("date must be YYYY-MM-DD");
  if (typeof body.content !== "string" || body.content.length > NOTE_MAX)
    return badRequest(`content must be a string up to ${NOTE_MAX} characters`);

  const date = body.date;
  const content = body.content.trim();

  if (!content) {
    await db.delete(dn).where(and(eq(dn.userId, user.id), eq(dn.date, date)));
    return Response.json({ note: null });
  }

  const [row] = await db
    .insert(dn)
    .values({ userId: user.id, date, content })
    .onConflictDoUpdate({
      target: [dn.userId, dn.date],
      set: { content, updatedAt: new Date() },
    })
    .returning(cols);
  return Response.json({ note: row });
}
