"use client";
import "./stats.css";
import { useMemo, useState, useSyncExternalStore, type CSSProperties } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { usePathname } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { useStats } from "@/hooks/useStats";
import { api } from "@/lib/client";
import { fromStr, shortDayTitle, today } from "@/lib/dates";
import {
  RANGE_LABEL,
  chartDays,
  fmtDuration,
  focusByDay,
  heatLevel,
  heatmapCells,
  inRange,
  rangeBounds,
  streaks,
  totalsByTopic,
  weekdayShort,
  type DayRow,
  type Range,
  type UntaggedSession,
} from "@/lib/stats";
import { NO_TOPIC_COLOR, NO_TOPIC_LABEL } from "@/lib/topics";

const noSubscribe = () => () => {};
const RANGES: Range[] = ["week", "month", "all"];

type Props = { signedIn: boolean; pending: boolean };

/** Reads the current date only in the browser (null during prerender). */
export function StatsView(props: Props) {
  const now = useSyncExternalStore(noSubscribe, today, () => null);
  if (!now) return <Message>Loading…</Message>;
  return <StatsBody {...props} todayStr={now} />;
}

function Message({ children }: { children: React.ReactNode }) {
  return (
    <div className="pl-panel">
      <p className="pl-empty">{children}</p>
    </div>
  );
}

function StatsBody({
  signedIn,
  pending,
  todayStr,
}: Props & { todayStr: string }) {
  const [range, setRange] = useState<Range>("week");
  const pathname = usePathname();
  const { data, reload } = useStats(signedIn);
  const [showUntagged, setShowUntagged] = useState(false);
  const [busy, setBusy] = useState(false);

  const rows = useMemo(() => data?.days ?? [], [data]);
  const topicOf = useMemo(
    () => new Map((data?.topics ?? []).map((t) => [t.id, t])),
    [data],
  );
  const look = (id: string | null) => {
    const t = id ? topicOf.get(id) : undefined;
    return { name: t?.name ?? NO_TOPIC_LABEL, color: t?.color ?? NO_TOPIC_COLOR };
  };

  if (pending) return <Message>Loading…</Message>;
  if (!signedIn)
    return (
      <div className="pl-panel">
        <p className="pl-empty">
          Sign in with Google to see your stats. The timer works without it.
        </p>
        <button
          type="button"
          className="nt-btn pl-small"
          data-primary
          onClick={() =>
            authClient.signIn.social({ provider: "google", callbackURL: pathname || "/" })
          }
        >
          Sign in with Google
        </button>
      </div>
    );
  if (!data) return <Message>Loading…</Message>;

  const assign = async (ids: string[], topicId: string) => {
    setBusy(true);
    const r = await api<{ updated: number }>("/api/sessions", {
      method: "PATCH",
      json: { ids, topicId },
    });
    if (r) reload();
    setBusy(false);
  };

  /* ── overview (always all time) ── */
  const byDay = focusByDay(rows);
  const totalMs = rows.reduce((n, r) => n + r.focusMs, 0);
  const totalSessions = rows.reduce((n, r) => n + r.sessions, 0);
  const { current, best } = streaks(byDay, todayStr);

  /* ── selected range ── */
  const bounds = rangeBounds(range, todayStr);
  const inRows = rows.filter((r) => inRange(r.day, bounds));
  const totals = totalsByTopic(inRows);
  const topMs = totals[0]?.focusMs ?? 0;
  const untaggedInRange = data.untagged.filter((u) => inRange(u.day, bounds));
  const rangeMs = inRows.reduce((n, r) => n + r.focusMs, 0);
  const tasksDone = data.tasksDone
    .filter((t) => inRange(t.day, bounds))
    .reduce((n, t) => n + t.count, 0);

  return (
    <>
      <div className="pl-panel">
        <h1 className="pl-heading">Stats</h1>
        <div className="st-tiles">
          <Tile label="Focus time" value={fmtDuration(totalMs)} sub="all time" />
          <Tile label="Sessions" value={String(totalSessions)} sub="completed" />
          <Tile
            label="Streak"
            value={`${current} ${current === 1 ? "day" : "days"}`}
            sub={`best ${best}`}
          />
        </div>
        <Heatmap byDay={byDay} todayStr={todayStr} />
      </div>

      <div className="st-bar">
        <h2 className="pl-heading">Breakdown</h2>
        <div className="st-seg" role="group" aria-label="Time range">
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              className="nt-btn pl-small"
              data-primary={r === range || undefined}
              aria-pressed={r === range}
              onClick={() => setRange(r)}
            >
              {RANGE_LABEL[r]}
            </button>
          ))}
        </div>
      </div>

      <div className="pl-panel">
        <h2 className="pl-h">
          By topic <span className="pl-count">{fmtDuration(rangeMs)}</span>
        </h2>
        {totals.length === 0 ? (
          <p className="pl-empty">
            No finished focus sessions {range === "all" ? "yet" : RANGE_LABEL[range].toLowerCase()}.{" "}
            <Link href="/" className="st-link">
              Start the timer
            </Link>
          </p>
        ) : (
          <ul className="st-topics">
            {totals.map((t) => {
              const { name, color } = look(t.topicId);
              return (
                <li key={t.topicId ?? "none"} className="st-topic">
                  {t.topicId === null ? (
                    <button
                      type="button"
                      className="st-topic-name st-topic-toggle"
                      aria-expanded={showUntagged}
                      onClick={() => setShowUntagged((o) => !o)}
                      title="Give these sessions a topic"
                    >
                      <span className="nt-swatch" style={{ background: color }} aria-hidden="true" />
                      {name}
                      <ChevronDown size={14} strokeWidth={3} strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true" />
                    </button>
                  ) : (
                    <span className="st-topic-name">
                      <span className="nt-swatch" style={{ background: color }} aria-hidden="true" />
                      {name}
                    </span>
                  )}
                  <span className="st-track">
                    <span
                      className="st-fill"
                      style={{ "--c": color, width: `${(t.focusMs / topMs) * 100}%` } as CSSProperties}
                    />
                  </span>
                  <span className="st-topic-val">
                    {fmtDuration(t.focusMs)}
                    <span className="st-dim"> · {t.sessions}×</span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}

        {showUntagged && totals.some((t) => t.topicId === null) && (
          <Untagged
            sessions={untaggedInRange}
            hiddenCount={range === "all" ? data.untaggedCount - data.untagged.length : 0}
            topics={data.topics}
            busy={busy}
            onAssign={assign}
          />
        )}

        <h2 className="pl-h st-sub">
          Per day{" "}
          <span className="pl-count">{range === "all" ? "last 30 days" : RANGE_LABEL[range].toLowerCase()}</span>
        </h2>
        <DayChart range={range} rows={rows} todayStr={todayStr} look={look} />
      </div>

      <div className="pl-panel">
        <h2 className="pl-h">
          Tasks <span className="pl-count">{RANGE_LABEL[range].toLowerCase()}</span>
        </h2>
        <div className="st-tiles">
          <Tile label="Tasks done" value={String(tasksDone)} />
        </div>
      </div>
    </>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="st-tile">
      <span className="st-tile-label">{label}</span>
      <span className="st-tile-value">{value}</span>
      {sub && <span className="st-dim">{sub}</span>}
    </div>
  );
}

/** Last 26 weeks, one square per day, darker = more focus time. */
function Heatmap({ byDay, todayStr }: { byDay: Map<string, number>; todayStr: string }) {
  const cells = heatmapCells(todayStr);
  const max = Math.max(0, ...cells.map((d) => (d ? (byDay.get(d) ?? 0) : 0)));
  return (
    <div className="st-heat-wrap">
      <div className="st-heat" role="img" aria-label="Focus time per day, last 26 weeks">
        {cells.map((d, i) =>
          d ? (
            <span
              key={d}
              className="st-cell"
              data-level={heatLevel(byDay.get(d) ?? 0, max)}
              title={`${shortDayTitle(d)} · ${fmtDuration(byDay.get(d) ?? 0)}`}
            />
          ) : (
            <span key={`f${i}`} className="st-cell" data-future />
          ),
        )}
      </div>
      <div className="st-legend" aria-hidden="true">
        less
        {[0, 1, 2, 3, 4].map((l) => (
          <span key={l} className="st-cell" data-level={l} />
        ))}
        more
      </div>
    </div>
  );
}

/** One bar per day, stacked by topic colour. */
function DayChart({
  range,
  rows,
  todayStr,
  look,
}: {
  range: Range;
  rows: DayRow[];
  todayStr: string;
  look: (id: string | null) => { name: string; color: string };
}) {
  const days = chartDays(range, todayStr);
  const perDay = new Map<string, DayRow[]>();
  for (const r of rows) {
    const list = perDay.get(r.day);
    if (list) list.push(r);
    else perDay.set(r.day, [r]);
  }
  const totalOf = (d: string) => (perDay.get(d) ?? []).reduce((n, r) => n + r.focusMs, 0);
  const max = Math.max(1, ...days.map(totalOf));

  return (
    <div
      className="st-days"
      role="img"
      aria-label="Focus time per day"
      style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}
    >
      {days.map((d, i) => {
        const total = totalOf(d);
        const parts = (perDay.get(d) ?? []).slice().sort((a, b) => b.focusMs - a.focusMs);
        return (
          <div
            key={d}
            className="st-day"
            data-today={d === todayStr || undefined}
            title={`${shortDayTitle(d)} · ${fmtDuration(total)}`}
          >
            <div className="st-day-bar">
              <div className="st-stack" style={{ height: `${(total / max) * 100}%` }}>
                {parts.map((r) => (
                  <span
                    key={r.topicId ?? "none"}
                    className="st-part"
                    style={{ flexGrow: r.focusMs, background: look(r.topicId).color }}
                  />
                ))}
              </div>
            </div>
            <span className="st-day-label">
              {range === "week" ? weekdayShort(d) : i % 5 === 0 ? fromStr(d).getDate() : ""}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Sessions without a topic: pick one per session, or set them all at once. */
function Untagged({
  sessions,
  hiddenCount,
  topics,
  busy,
  onAssign,
}: {
  sessions: UntaggedSession[];
  hiddenCount: number;
  topics: { id: string; name: string }[];
  busy: boolean;
  onAssign: (ids: string[], topicId: string) => void;
}) {
  if (!topics.length)
    return (
      <p className="pl-empty">
        Make a topic first: pick the topic box next to the play button on the timer and type a name.
      </p>
    );
  if (!sessions.length)
    return <p className="pl-empty">Nothing left to tag in this range.</p>;

  const choose = (
    label: string,
    ids: string[],
  ) => (
    <select
      className="pl-input st-select"
      value=""
      disabled={busy}
      aria-label={label}
      onChange={(e) => e.target.value && onAssign(ids, e.target.value)}
    >
      <option value="">Choose topic…</option>
      {topics.map((t) => (
        <option key={t.id} value={t.id}>
          {t.name}
        </option>
      ))}
    </select>
  );

  return (
    <div className="st-untagged">
      <div className="st-untagged-head">
        <span>
          {sessions.length} {sessions.length === 1 ? "session" : "sessions"} with no topic
        </span>
        {sessions.length > 1 && choose(`Set a topic for all ${sessions.length} sessions`, sessions.map((s) => s.id).slice(0, 200))}
      </div>
      <ul className="st-untagged-list">
        {sessions.map((s) => (
          <li key={s.id} className="st-untagged-row">
            <span>
              {new Date(s.endedAt).toLocaleString("en-US", {
                weekday: "short",
                day: "numeric",
                month: "short",
                hour: "numeric",
                minute: "2-digit",
              })}
            </span>
            <span className="st-dim">{fmtDuration(s.focusMs)}</span>
            {choose(`Set a topic for the session ending ${s.endedAt}`, [s.id])}
          </li>
        ))}
      </ul>
      {hiddenCount > 0 && (
        <p className="st-dim">Showing the latest {sessions.length}; tag these and older ones appear.</p>
      )}
    </div>
  );
}
