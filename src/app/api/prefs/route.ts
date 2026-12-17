import { eq } from "drizzle-orm";
import { db } from "@/db";
import { userPrefs } from "@/db/schema";
import { badRequest, readJson, requireUser, unauthorized } from "@/lib/api";
import { isPageId } from "@/lib/pages";
import { isHHMM, orderOk, type Reminders } from "@/lib/reminders";

const cols = {
  pages: userPrefs.pages,
  eveningOn: userPrefs.eveningOn,
  eveningTime: userPrefs.eveningTime,
  morningOn: userPrefs.morningOn,
  morningTime: userPrefs.morningTime,
};

const remindersOf = (r: Reminders): Reminders => ({
  eveningOn: r.eveningOn,
  eveningTime: r.eveningTime,
  morningOn: r.morningOn,
  morningTime: r.morningTime,
});

// GET /api/prefs -> { pages, reminders }
//   pages: ids of the optional pages the user added
//   reminders: when the evening review and the morning brief appear
export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();

  const [row] = await db.select(cols).from(userPrefs).where(eq(userPrefs.userId, user.id));
  return Response.json({
    pages: (row?.pages ?? []).filter(isPageId),
    reminders: remindersOf(
      row ?? {
        eveningOn: true,
        eveningTime: "21:00",
        morningOn: true,
        morningTime: "06:30",
      },
    ),
  });
}

// PUT { pages?, reminders? } -> saves whichever of the two is sent (reminders may be partial)
export async function PUT(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const body = await readJson(req);
  if (!body) return badRequest("Invalid JSON body");

  const set: Partial<typeof userPrefs.$inferInsert> = { updatedAt: new Date() };

  if ("pages" in body) {
    if (!Array.isArray(body.pages) || !body.pages.every(isPageId))
      return badRequest("pages must be a list of known page ids");
    set.pages = [...new Set(body.pages)];
  }

  if ("reminders" in body) {
    const r = body.reminders as Record<string, unknown> | null;
    if (!r || typeof r !== "object") return badRequest("reminders must be an object");
    if ("eveningOn" in r) {
      if (typeof r.eveningOn !== "boolean") return badRequest("eveningOn must be a boolean");
      set.eveningOn = r.eveningOn;
    }
    if ("morningOn" in r) {
      if (typeof r.morningOn !== "boolean") return badRequest("morningOn must be a boolean");
      set.morningOn = r.morningOn;
    }
    if ("eveningTime" in r) {
      if (!isHHMM(r.eveningTime)) return badRequest("eveningTime must be HH:MM");
      set.eveningTime = r.eveningTime;
    }
    if ("morningTime" in r) {
      if (!isHHMM(r.morningTime)) return badRequest("morningTime must be HH:MM");
      set.morningTime = r.morningTime;
    }
    // the morning brief must come before the evening review
    const [old] = await db.select(cols).from(userPrefs).where(eq(userPrefs.userId, user.id));
    const merged = {
      eveningTime: set.eveningTime ?? old?.eveningTime ?? "21:00",
      morningTime: set.morningTime ?? old?.morningTime ?? "06:30",
    };
    if (!orderOk(merged))
      return badRequest("The morning brief must be earlier than the evening review");
  }

  const [row] = await db
    .insert(userPrefs)
    .values({ userId: user.id, ...set })
    .onConflictDoUpdate({ target: userPrefs.userId, set })
    .returning(cols);
  return Response.json({
    pages: row.pages.filter(isPageId),
    reminders: remindersOf(row),
  });
}
