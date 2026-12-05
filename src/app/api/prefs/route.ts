import { eq } from "drizzle-orm";
import { db } from "@/db";
import { userPrefs } from "@/db/schema";
import { badRequest, readJson, requireUser, unauthorized } from "@/lib/api";
import { isPageId } from "@/lib/pages";

// GET /api/prefs -> { pages }  (ids of the optional pages the user added)
export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();

  const [row] = await db
    .select({ pages: userPrefs.pages })
    .from(userPrefs)
    .where(eq(userPrefs.userId, user.id));
  return Response.json({ pages: (row?.pages ?? []).filter(isPageId) });
}

// PUT { pages: ["notes", ...] } -> replaces the list
export async function PUT(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const body = await readJson(req);
  if (!body) return badRequest("Invalid JSON body");
  if (!Array.isArray(body.pages) || !body.pages.every(isPageId))
    return badRequest("pages must be a list of known page ids");
  const pages = [...new Set(body.pages)];

  await db
    .insert(userPrefs)
    .values({ userId: user.id, pages })
    .onConflictDoUpdate({
      target: userPrefs.userId,
      set: { pages, updatedAt: new Date() },
    });
  return Response.json({ pages });
}
