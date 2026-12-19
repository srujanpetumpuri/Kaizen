// src/db/schema.ts
import {
  pgTable,
  pgEnum,
  text,
  boolean,
  timestamp,
  date,
  integer,
  uuid,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

/* ════════════════ AUTH (better-auth, Google only) ════════════════
   Table/column names follow better-auth's default schema so the
   drizzle adapter works without field mapping. */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(), // "google"
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"), // unused with Google-only, required by better-auth's shape
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/* ════════════════ TASKS ════════════════
   dueDate is a plain DATE (no timezone) so "move to Friday" never
   drifts across timezones. NULL dueDate = unscheduled / backlog.
   Moving a task between days = UPDATE dueDate. */

export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    notes: text("notes"),
    dueDate: date("due_date", { mode: "string" }), // "YYYY-MM-DD"
    dueTime: text("due_time"), // optional time of day, "HH:MM" (24h)
    completed: boolean("completed").notNull().default(false),
    completedAt: timestamp("completed_at"),
    // the task was not done in the end; never true together with completed
    failed: boolean("failed").notNull().default(false),
    // a short "remember this" left in the evening review, shown again next morning
    carryNote: text("carry_note"),
    sortOrder: integer("sort_order").notNull().default(0), // order within a day
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    // powers calendar / weekly views: "all my tasks between A and B"
    index("tasks_user_due_idx").on(t.userId, t.dueDate),
  ],
);

/* ════════════════ TOPICS ════════════════
   What a focus session was spent on ("Kafka", "Thesis"...). Names are unique per
   user ignoring case, so "Kafka" and "kafka" can never become two topics.
   Deleting a topic keeps its sessions: they fall back to "No topic". */

export const topics = pgTable(
  "topics",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    color: text("color"), // optional "#rrggbb"
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("topics_user_name_idx").on(t.userId, sql`lower(${t.name})`)],
);

/* ════════════════ FOCUS SESSIONS (25 min pomodoro + 5 min break) ════════════════
   One row per run of the timer.
   - kind "focus" = 25 min (counts as a session only when status = "completed")
   - kind "break" = 5 min, auto-started after a focus session, skippable
   - Reset = DELETE the row (the run disappears completely).
   - Pause/resume are recorded in session_pauses; the backend, not the
     client clock, decides elapsed time and whether the run is complete.
   - taskId is nullable: the timer works with no task selected.
   - topicId is nullable too: sessions without a topic count as "No topic".
   - A user can only have ONE active (running/paused) row at a time, so a
     page refresh can restore the timer from the DB. */

export const sessionKind = pgEnum("session_kind", ["focus", "break"]);
export const sessionStatus = pgEnum("session_status", [
  "running",
  "paused",
  "completed", // full planned time reached
  "skipped", // break skipped
]);

export const focusSessions = pgTable(
  "focus_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    taskId: uuid("task_id").references(() => tasks.id, {
      onDelete: "set null",
    }),
    topicId: uuid("topic_id").references(() => topics.id, {
      onDelete: "set null",
    }),
    kind: sessionKind("kind").notNull().default("focus"),
    status: sessionStatus("status").notNull().default("running"),
    plannedMs: integer("planned_ms")
      .notNull()
      .default(25 * 60 * 1000),
    startedAt: timestamp("started_at").notNull().defaultNow(),
    endedAt: timestamp("ended_at"), // set when completed / skipped
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("focus_user_started_idx").on(t.userId, t.startedAt),
    index("focus_task_idx").on(t.taskId),
    index("focus_topic_idx").on(t.topicId),
    // at most one running/paused session per user
    uniqueIndex("focus_one_active_per_user")
      .on(t.userId)
      .where(sql`${t.status} in ('running', 'paused')`),
  ],
);

/* Every pause. resumedAt is null while the session is currently paused.
   Elapsed = (now or endedAt) - startedAt - sum(resumedAt - pausedAt). */
export const sessionPauses = pgTable(
  "session_pauses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => focusSessions.id, { onDelete: "cascade" }),
    pausedAt: timestamp("paused_at").notNull().defaultNow(),
    resumedAt: timestamp("resumed_at"),
  },
  (t) => [index("pauses_session_idx").on(t.sessionId)],
);

/* ════════════════ GOALS (weekly + monthly) ════════════════
   One table covers both styles you described:
   - simple goal  ("do a human flag")        → target = 1
   - count goal   ("5 workout sessions")     → target = 5, unit = "workouts"
   Progress is bumped manually (+1 button). Done when progress >= target. */

export const goalPeriod = pgEnum("goal_period", ["week", "month"]);

export const goals = pgTable(
  "goals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    period: goalPeriod("period").notNull(),
    // first day of the period: Monday for weeks, the 1st for months
    periodStart: date("period_start", { mode: "string" }).notNull(),
    target: integer("target").notNull().default(1),
    progress: integer("progress").notNull().default(0),
    unit: text("unit"), // optional label, e.g. "workouts"
    completedAt: timestamp("completed_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("goals_user_period_idx").on(t.userId, t.period, t.periodStart)],
);


/* ════════════════ USER PREFS ════════════════
   Optional pages a user switched on (Timetable, Notes)
   (see src/lib/pages.ts for the ids). One row per user, made on first save. */

export const userPrefs = pgTable("user_prefs", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  pages: text("pages")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  // when the evening review and the morning brief pop up ("HH:MM", local time)
  eveningTime: text("evening_time").notNull().default("21:00"),
  morningTime: text("morning_time").notNull().default("06:30"),
  eveningOn: boolean("evening_on").notNull().default(true),
  morningOn: boolean("morning_on").notNull().default(true),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});


/* ════════════════ DAILY NOTES ════════════════
   The "Notes" add-on: one free-text note per user per day.
   An empty note is never stored; saving an empty text deletes the row. */

export const dailyNotes = pgTable(
  "daily_notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    date: date("note_date", { mode: "string" }).notNull(), // "YYYY-MM-DD"
    content: text("content").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("daily_notes_user_date_idx").on(t.userId, t.date)],
);


/* ════════════════ TIMETABLE ════════════════
   A repeating weekly timetable (the "Timetable" add-on, shown as a view in Tasks).
   Blocks have no date: "Monday 09:00-10:00 Maths" is the same every week.
   weekday: 0 = Monday ... 6 = Sunday. Times are "HH:MM" (24h) strings. */

export const timetableBlocks = pgTable(
  "timetable_blocks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    weekday: integer("weekday").notNull(),
    startTime: text("start_time").notNull(),
    endTime: text("end_time").notNull(),
    title: text("title").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("timetable_user_day_idx").on(t.userId, t.weekday)],
);


/* ════════════════ WEEK PLANS (workouts, food) ════════════════
   Simple repeating weekly plans that sit beside the timetable: no times, just a slot
   ("morning", "lunch"...) on a weekday. One entry per (kind, weekday, slot).
   weekday: 0 = Monday ... 6 = Sunday. minutes is only used by older food entries. */

export const planItems = pgTable(
  "plan_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(), // "workout" | "food"
    weekday: integer("weekday").notNull(),
    slot: text("slot").notNull(),
    title: text("title").notNull(), // muscle group / dish
    details: text("details"), // exercises and reps / ingredients
    minutes: integer("minutes"), // time taken, in minutes
    lastMinutes: integer("last_minutes"), // no longer used; kept so db:push has nothing to drop
    notes: text("notes"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("plan_items_slot_idx").on(t.userId, t.kind, t.weekday, t.slot),
  ],
);


/* ════════════════ DISHES (food library) ════════════════
   Every dish you plan or create is saved by name (one per name, ignoring case), with its
   ingredients, how long it takes, how long it took last time and a log of dated notes. */

export const dishes = pgTable(
  "dishes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    ingredients: text("ingredients"),
    minutes: integer("minutes"), // time taken, in minutes
    lastMinutes: integer("last_minutes"), // no longer used; kept so db:push has nothing to drop
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("dishes_user_name_idx").on(t.userId, sql`lower(${t.name})`),
  ],
);

export const dishNotes = pgTable(
  "dish_notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    dishId: uuid("dish_id")
      .notNull()
      .references(() => dishes.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(), // when the note was written
  },
  (t) => [index("dish_notes_dish_idx").on(t.dishId)],
);


/* ════════════════ REMEMBER ════════════════
   Things the user wants to keep ("write down anything you want to remember"),
   written in the evening review. Separate from the daily notes so the important
   ones can be pinned and looked at on their own. */

export const rememberItems = pgTable(
  "remember_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    pinned: boolean("pinned").notNull().default(false),
    date: date("written_on", { mode: "string" }).notNull(), // the day it was written
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("remember_user_idx").on(t.userId, t.pinned, t.createdAt)],
);


/* ════════════════ REVIEW LOG ════════════════
   One row per user, day and kind ("evening" | "morning") once that pop-up
   has been dealt with, so it shows only once a day. */

export const reviewLog = pgTable(
  "review_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    date: date("review_date", { mode: "string" }).notNull(),
    kind: text("kind").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("review_log_user_date_kind_idx").on(t.userId, t.date, t.kind)],
);
