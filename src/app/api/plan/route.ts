import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { planItems as pi } from "@/db/schema";
import {
  badRequest, readJson, requireUser, unauthorized,
} from "@/lib/api";
import { isPlanKind, planProblem, type PlanInput } from "@/lib/plan";

const cols = {
  id: pi.id,
  kind: pi.kind,
  weekday: pi.weekday,
  slot: pi.slot,
  title: pi.title,
  details: pi.details,
  minutes: pi.minutes,
  notes: pi.notes,
};

// GET /api/plan?kind=workout|food -> { items }
export async function GET(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const kind = new URL(req.url).searchParams.get("kind");
  if (!isPlanKind(kind)) return badRequest("kind must be workout or food");

  const rows = await db
    .select(cols)
    .from(pi)
    .where(and(eq(pi.userId, user.id), eq(pi.kind, kind)))
    .orderBy(asc(pi.weekday), asc(pi.slot));
  return Response.json({ items: rows });
}

// PUT { kind, weekday, slot, title, details, minutes, notes }
// Creates the entry for that day and slot, or replaces the one that is already there.
export async function PUT(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const body = await readJson(req);
  if (!body) return badRequest("Invalid JSON body");

  const input = {
    kind: body.kind,
    weekday: body.weekday,
    slot: body.slot,
    title: body.title,
    details: body.details ?? null,
    minutes: body.minutes ?? null,
    notes: body.notes ?? null,
  } as PlanInput;
  const problem = planProblem(input);
  if (problem) return badRequest(problem);

  const clean = (v: string | null) => (v && v.trim() ? v.trim() : null);
  const values = {
    title: input.title.trim(),
    details: clean(input.details),
    // only food has times
    minutes: input.kind === "food" ? input.minutes : null,
    notes: clean(input.notes),
  };

  const [row] = await db
    .insert(pi)
    .values({
      userId: user.id,
      kind: input.kind,
      weekday: input.weekday,
      slot: input.slot,
      ...values,
    })
    .onConflictDoUpdate({
      target: [pi.userId, pi.kind, pi.weekday, pi.slot],
      set: { ...values, updatedAt: new Date() },
    })
    .returning(cols);
  return Response.json({ item: row });
}
