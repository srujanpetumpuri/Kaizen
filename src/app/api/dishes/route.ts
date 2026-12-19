import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { dishes as d, dishNotes as n } from "@/db/schema";
import {
  badRequest, conflict, readJson, requireUser, unauthorized,
} from "@/lib/api";
import { dishProblem, type DishInput } from "@/lib/dish";

const cols = {
  id: d.id,
  name: d.name,
  ingredients: d.ingredients,
  minutes: d.minutes,
};

// GET /api/dishes -> { dishes }  (by name, each with its notes, oldest first)
export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();

  const rows = await db
    .select(cols)
    .from(d)
    .where(eq(d.userId, user.id))
    .orderBy(asc(sql`lower(${d.name})`));
  const notes = await db
    .select({ id: n.id, dishId: n.dishId, text: n.text, createdAt: n.createdAt })
    .from(n)
    .where(eq(n.userId, user.id))
    .orderBy(asc(n.createdAt));
  return Response.json({
    dishes: rows.map((r) => ({
      ...r,
      notes: notes
        .filter((x) => x.dishId === r.id)
        .map(({ id, text, createdAt }) => ({ id, text, createdAt })),
    })),
  });
}

// POST { name, ingredients, minutes }. One dish per name (ignoring case).
export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const body = await readJson(req);
  if (!body) return badRequest("Invalid JSON body");
  const input = {
    name: body.name,
    ingredients: body.ingredients ?? null,
    minutes: body.minutes ?? null,
  } as DishInput;
  const problem = dishProblem(input);
  if (problem) return badRequest(problem);

  const name = input.name.trim();
  const [clash] = await db
    .select({ id: d.id })
    .from(d)
    .where(and(eq(d.userId, user.id), sql`lower(${d.name}) = ${name.toLowerCase()}`))
    .limit(1);
  if (clash) return conflict("A dish with that name already exists", { id: clash.id });

  const [row] = await db
    .insert(d)
    .values({
      userId: user.id,
      name,
      ingredients: input.ingredients?.trim() || null,
      minutes: input.minutes,
    })
    .returning(cols);
  return Response.json({ dish: { ...row, notes: [] } }, { status: 201 });
}
