import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { topics } from "@/db/schema";
import {
  badRequest, isUniqueViolation, readJson, requireUser, unauthorized,
} from "@/lib/api";
import {
  TOPIC_COLORS, TOPIC_NAME_MAX, cleanTopicName, isHexColor,
} from "@/lib/topics";

const byName = (userId: string, name: string) =>
  and(eq(topics.userId, userId), sql`lower(${topics.name}) = lower(${name})`);

// GET /api/topics -> { topics }  (oldest first)
export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();

  const rows = await db
    .select({ id: topics.id, name: topics.name, color: topics.color })
    .from(topics)
    .where(eq(topics.userId, user.id))
    .orderBy(asc(topics.createdAt));
  return Response.json({ topics: rows });
}

// POST { name, color? } -> get-or-create. "kafka" returns the existing "Kafka"
// (200) instead of making a second topic; a new one answers 201.
export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const body = await readJson(req);
  if (!body) return badRequest("Invalid JSON body");
  const name = cleanTopicName(body.name);
  if (!name || name.length > TOPIC_NAME_MAX)
    return badRequest(`name must be 1-${TOPIC_NAME_MAX} characters`);
  if (body.color != null && !isHexColor(body.color))
    return badRequest("color must be #rrggbb");

  const find = async () => {
    const [row] = await db
      .select({ id: topics.id, name: topics.name, color: topics.color })
      .from(topics)
      .where(byName(user.id, name));
    return row;
  };

  const existing = await find();
  if (existing) return Response.json({ topic: existing });

  // no colour given: hand out the next palette colour, so topics look different
  let color = body.color as string | null | undefined;
  if (!color) {
    const [{ n }] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(topics)
      .where(eq(topics.userId, user.id));
    color = TOPIC_COLORS[n % TOPIC_COLORS.length];
  }

  try {
    const [row] = await db
      .insert(topics)
      .values({ userId: user.id, name, color })
      .returning({ id: topics.id, name: topics.name, color: topics.color });
    return Response.json({ topic: row }, { status: 201 });
  } catch (e) {
    // two tabs creating the same name at once: the unique index lets one win
    if (isUniqueViolation(e)) {
      const other = await find();
      if (other) return Response.json({ topic: other });
    }
    throw e;
  }
}
