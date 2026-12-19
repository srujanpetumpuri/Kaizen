import { and, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { dishes as d, planItems } from "@/db/schema";
import {
  badRequest, conflict, isUuid, notFound, readJson, requireUser, unauthorized,
} from "@/lib/api";
import { dishProblem, type DishInput } from "@/lib/dish";

type Ctx = { params: Promise<{ id: string }> };

const cols = {
  id: d.id,
  name: d.name,
  ingredients: d.ingredients,
  minutes: d.minutes,
};

// PATCH any of { name, ingredients, minutes }.
// Renaming a dish also renames it in the food plan, so the plan keeps pointing at it.
export async function PATCH(req: Request, { params }: Ctx) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!isUuid(id)) return notFound();

  const body = await readJson(req);
  if (!body) return badRequest("Invalid JSON body");

  const [current] = await db
    .select(cols)
    .from(d)
    .where(and(eq(d.id, id), eq(d.userId, user.id)));
  if (!current) return notFound();

  const next = {
    name: "name" in body ? body.name : current.name,
    ingredients: "ingredients" in body ? body.ingredients : current.ingredients,
    minutes: "minutes" in body ? body.minutes : current.minutes,
  } as DishInput;
  const problem = dishProblem(next);
  if (problem) return badRequest(problem);

  const name = next.name.trim();
  const [clash] = await db
    .select({ id: d.id })
    .from(d)
    .where(
      and(
        eq(d.userId, user.id),
        sql`lower(${d.name}) = ${name.toLowerCase()}`,
        ne(d.id, id),
      ),
    )
    .limit(1);
  if (clash) return conflict("A dish with that name already exists");

  const [row] = await db
    .update(d)
    .set({
      name,
      ingredients: next.ingredients?.trim() || null,
      minutes: next.minutes,
      updatedAt: new Date(),
    })
    .where(and(eq(d.id, id), eq(d.userId, user.id)))
    .returning(cols);
  if (!row) return notFound();

  if (name !== current.name) {
    await db
      .update(planItems)
      .set({ title: name })
      .where(
        and(
          eq(planItems.userId, user.id),
          eq(planItems.kind, "food"),
          sql`lower(${planItems.title}) = ${current.name.toLowerCase()}`,
        ),
      );
  }
  return Response.json({ dish: row });
}

// the dish and its notes go; slots in the food plan keep the name they have
export async function DELETE(_req: Request, { params }: Ctx) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!isUuid(id)) return notFound();

  const deleted = await db
    .delete(d)
    .where(and(eq(d.id, id), eq(d.userId, user.id)))
    .returning({ id: d.id });
  return deleted.length ? Response.json({ ok: true }) : notFound();
}
