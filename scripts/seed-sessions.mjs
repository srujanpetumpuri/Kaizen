// Fills one account with demo data so the stats page has something to show:
// ~100 days of finished focus sessions (with topics, pauses and a few sessions
// left without a topic) plus completed tasks.
//
//   npm run db:seed -- you@example.com            add the demo data
//   npm run db:seed -- you@example.com --clear    remove only what this script added
//   npm run db:seed -- you@example.com --dry      print a summary, touch nothing
//
// The email can be left out if the database has exactly one account.
// Everything it creates has an id starting with "5eed", so --clear never
// touches your real sessions, tasks or topics. Reads DATABASE_URL from .env.
import { pathToFileURL } from "node:url";

const DAYS_BACK = 100;
const FOCUS_MS = 25 * 60 * 1000;
const MARK = "5eed"; // id prefix of everything seeded

const TOPICS = [
  { name: "Coding", color: "#4fb0c6", weight: 40 },
  { name: "Science", color: "#7ec850", weight: 25 },
  { name: "Reading", color: "#f2c94c", weight: 15 },
  { name: "Guitar", color: "#e4572e", weight: 8 },
];
const NO_TOPIC_SHARE = 0.14; // sessions left untagged, to try the "tag it later" list

const TASKS = [
  "Buy vegetables", "Reply to emails", "Review pull request", "Laundry", "Plan the week",
  "Pay electricity bill", "Study science for 2hrs", "Fix the login bug", "Call home",
  "Read two chapters", "Practice scales", "Clean the desk", "Write notes", "Book tickets",
];

// small seeded random generator: the same data every run
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pad = (n, w = 2) => String(n).padStart(w, "0");
const dateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// 5eedKKKK-0000-4000-8000-NNNNNNNNNNNN  (kind digit keeps tables apart)
const mkId = (kind, n) => `${MARK}000${kind}-0000-4000-8000-${pad(n, 12)}`;

/** Builds the whole plan in memory: { topics, sessions, pauses, tasks }. */
export function buildPlan(now = new Date(), seed = 7) {
  const rand = rng(seed);
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const topics = TOPICS.map((t, i) => ({ ...t, id: mkId(1, i + 1) }));
  const totalWeight = TOPICS.reduce((n, t) => n + t.weight, 0);
  const pickTopic = () => {
    let r = rand() * totalWeight;
    for (const t of topics) if ((r -= t.weight) < 0) return t;
    return topics[0];
  };

  const sessions = [];
  const pauses = [];
  const tasks = [];

  for (let back = DAYS_BACK; back >= 0; back--) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back);
    const weekend = day.getDay() === 0 || day.getDay() === 6;
    if (back > 0 && rand() < (weekend ? 0.35 : 0.1)) continue; // rest day
    // a bit more active lately, so the charts have a shape
    const base = weekend ? 2 : 5;
    let count = Math.max(1, Math.round(base + (rand() - 0.4) * 5 + (DAYS_BACK - back > 60 ? 1 : 0)));
    if (back === 0) count = Math.max(2, Math.min(count, 4));

    let topic = pickTopic(); // topics come in streaks, like real days do
    let cursor = new Date(day.getTime() + (8 + Math.floor(rand() * 3)) * 3600_000 + Math.floor(rand() * 30) * 60_000);

    for (let i = 0; i < count; i++) {
      if (rand() < 0.35) topic = pickTopic();
      const startedAt = cursor;
      const pauseList = [];
      let pausedMs = 0;
      if (rand() < 0.3) {
        const n = rand() < 0.2 ? 2 : 1;
        for (let p = 0; p < n; p++) {
          const len = (1 + Math.floor(rand() * 4)) * 60_000;
          const at = new Date(startedAt.getTime() + pausedMs + (4 + Math.floor(rand() * 14)) * 60_000);
          pauseList.push({ pausedAt: at, resumedAt: new Date(at.getTime() + len) });
          pausedMs += len;
        }
      }
      const endedAt = new Date(startedAt.getTime() + FOCUS_MS + pausedMs);
      if (endedAt > now) break; // never invent sessions from the future

      const id = mkId(2, sessions.length + 1);
      sessions.push({
        id,
        topicId: rand() < NO_TOPIC_SHARE ? null : topic.id,
        startedAt,
        endedAt,
      });
      for (const p of pauseList) pauses.push({ id: mkId(4, pauses.length + 1), sessionId: id, ...p });
      // 5 min break, 15 after every fourth session
      cursor = new Date(endedAt.getTime() + (i % 4 === 3 ? 15 : 5) * 60_000);
    }

    if (!weekend || rand() < 0.4) {
      const n = Math.floor(rand() * 4);
      for (let i = 0; i < n; i++) {
        const done = new Date(day.getTime() + (9 + Math.floor(rand() * 11)) * 3600_000 + Math.floor(rand() * 60) * 60_000);
        if (done > now) continue;
        tasks.push({ id: mkId(3, tasks.length + 1), title: pick(TASKS), date: dateKey(day), completedAt: done, sortOrder: i });
      }
    }
  }
  return { topics, sessions, pauses, tasks };
}

function summarise({ sessions, pauses, tasks }) {
  const untagged = sessions.filter((s) => !s.topicId).length;
  const days = new Set(sessions.map((s) => dateKey(s.endedAt)));
  console.log(
    `${sessions.length} focus sessions over ${days.size} days (${untagged} without a topic), ${pauses.length} pauses, ${tasks.length} completed tasks`,
  );
}

// Multi-row INSERT in chunks. `cols` are SQL expressions with $-less placeholders: "name" or "name::type".
async function insertRows(sql, table, cols, rows, toValues, chunk = 200) {
  for (let at = 0; at < rows.length; at += chunk) {
    const params = [];
    const tuples = rows.slice(at, at + chunk).map((r) => {
      const vals = toValues(r);
      return `(${vals
        .map((v, i) => {
          params.push(v);
          const cast = cols[i].split("::")[1];
          return `$${params.length}${cast ? `::${cast}` : ""}`;
        })
        .join(", ")})`;
    });
    await sql.query(
      `insert into ${table} (${cols.map((c) => c.split("::")[0]).join(", ")}) values ${tuples.join(", ")}`,
      params,
    );
  }
}

// `sql.query(text, params)` must resolve to an array of rows (what @neondatabase/serverless gives).
export async function seed(sql, email, plan, { clear = false } = {}) {
  let rows;
  if (email) rows = await sql.query(`select id from "user" where lower(email) = lower($1)`, [email]);
  else {
    rows = await sql.query(`select id from "user" limit 2`);
    if (rows.length > 1) return { ok: false, error: "More than one account exists. Pass your email: npm run db:seed -- you@example.com" };
  }
  const u = rows[0];
  if (!u) return { ok: false, error: email ? `No account with the email ${email}. Sign in to the app once first.` : "No accounts yet. Sign in to the app once first." };

  const like = `${MARK}%`;
  const [{ n }] = await sql.query(
    `select (select count(*) from focus_sessions where user_id = $1 and id::text like $2)::int
          + (select count(*) from tasks where user_id = $1 and id::text like $2)::int as n`,
    [u.id, like],
  );
  if (n > 0 || clear) {
    if (!clear) return { ok: false, error: `Demo data is already there (${n} rows). Run with --clear to remove it first.` };
    await sql.query(`delete from focus_sessions where user_id = $1 and id::text like $2`, [u.id, like]);
    await sql.query(`delete from tasks where user_id = $1 and id::text like $2`, [u.id, like]);
    await sql.query(`delete from topics where user_id = $1 and id::text like $2`, [u.id, like]);
    console.log("Removed the demo data.");
    return { ok: true, cleared: true };
  }

  // reuse a topic you already have with the same name (any capitalisation), else create it
  const existing = await sql.query(`select id, name from topics where user_id = $1`, [u.id]);
  const idOf = new Map();
  const fresh = [];
  for (const t of plan.topics) {
    const mine = existing.find((e) => e.name.toLowerCase() === t.name.toLowerCase());
    if (mine) idOf.set(t.id, mine.id);
    else {
      idOf.set(t.id, t.id);
      fresh.push(t);
    }
  }
  await insertRows(sql, "topics", ["id", "user_id", "name", "color"], fresh, (t) => [t.id, u.id, t.name, t.color]);

  await insertRows(
    sql,
    "focus_sessions",
    ["id", "user_id", "topic_id", "kind", "status", "planned_ms", "started_at::timestamp", "ended_at::timestamp", "created_at::timestamp"],
    plan.sessions,
    (s) => [s.id, u.id, s.topicId ? idOf.get(s.topicId) : null, "focus", "completed", FOCUS_MS, s.startedAt.toISOString(), s.endedAt.toISOString(), s.startedAt.toISOString()],
  );
  await insertRows(
    sql,
    "session_pauses",
    ["id", "session_id", "paused_at::timestamp", "resumed_at::timestamp"],
    plan.pauses,
    (p) => [p.id, p.sessionId, p.pausedAt.toISOString(), p.resumedAt.toISOString()],
  );
  await insertRows(
    sql,
    "tasks",
    ["id", "user_id", "title", "due_date::date", "completed", "completed_at::timestamp", "sort_order", "created_at::timestamp"],
    plan.tasks,
    (t) => [t.id, u.id, t.title, t.date, true, t.completedAt.toISOString(), t.sortOrder, t.completedAt.toISOString()],
  );
  return { ok: true };
}

async function main() {
  const args = process.argv.slice(2);
  const email = args.find((a) => !a.startsWith("--"));
  const plan = buildPlan();
  if (args.includes("--dry")) return summarise(plan);

  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL is not set. Run this with `npm run db:seed` so it reads .env.");
    process.exit(1);
  }
  const { neon } = await import("@neondatabase/serverless");
  const result = await seed(neon(process.env.DATABASE_URL), email, plan, { clear: args.includes("--clear") });
  if (!result.ok) {
    console.error(result.error);
    process.exit(1);
  }
  if (!result.cleared) {
    summarise(plan);
    console.log("Done. Open /stats. Remove it later with: npm run db:seed -- --clear");
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
