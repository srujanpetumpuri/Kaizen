"use client";
import "./timetable.css";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import { useTimetable } from "@/hooks/useTimetable";
import { fmtTime } from "@/lib/dates";
import { TOPIC_COLORS } from "@/lib/topics";
import {
  DAYS,
  TITLE_MAX,
  isHHMM,
  overlaps,
  toMin,
  type Block,
  type BlockInput,
} from "@/lib/timetable";

const ROW = 48; // px per hour
const pad = (n: number) => String(n).padStart(2, "0");
const fmtHour = (h: number) => `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`;

type Draft = BlockInput & { id?: string };

const draftAt = (weekday: number, hour: number): Draft => ({
  weekday,
  title: "",
  startTime: `${pad(hour)}:00`,
  endTime: hour >= 23 ? "23:59" : `${pad(hour + 1)}:00`,
});

// the same title always gets the same colour
function colorFor(title: string) {
  let h = 0;
  for (const ch of title.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TOPIC_COLORS[h % TOPIC_COLORS.length];
}

function BlockEditor({
  initial,
  blocks,
  onSave,
  onDelete,
  onClose,
}: {
  initial: Draft;
  blocks: Block[];
  onSave: (input: BlockInput) => Promise<boolean>;
  onDelete: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState(initial.title);
  const [weekday, setWeekday] = useState(initial.weekday);
  const [start, setStart] = useState(initial.startTime);
  const [end, setEnd] = useState(initial.endTime);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  const close = () => ref.current?.close();

  async function submit(e: FormEvent) {
    e.preventDefault();
    const t = title.trim();
    if (!t) return setError("Give the activity a name.");
    if (!isHHMM(start) || !isHHMM(end))
      return setError("Pick a start and an end time.");
    if (toMin(end) <= toMin(start))
      return setError("The end must be after the start.");
    const next: BlockInput = {
      title: t,
      weekday,
      startTime: start,
      endTime: end,
    };
    if (blocks.some((b) => b.id !== initial.id && overlaps(b, next)))
      return setError("That overlaps another activity on the same day.");

    setBusy(true);
    setError(null);
    if (await onSave(next)) close();
    else {
      setBusy(false);
      setError("Couldn't save. Try again.");
    }
  }

  return (
    <dialog
      ref={ref}
      className="tt-dialog"
      aria-labelledby="tt-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      <form className="tt-form" onSubmit={submit}>
        <h2 id="tt-title" className="pl-heading">
          {initial.id ? "Edit activity" : "New activity"}
        </h2>
        <label className="tt-field">
          <span className="tt-label">Activity</span>
          <input
            className="pl-input"
            value={title}
            maxLength={TITLE_MAX}
            placeholder="Maths, gym, reading…"
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
          />
        </label>
        <label className="tt-field">
          <span className="tt-label">Day</span>
          <select
            className="pl-select"
            value={weekday}
            onChange={(e) => setWeekday(Number(e.target.value))}
          >
            {DAYS.map((d, i) => (
              <option key={d} value={i}>
                {d}
              </option>
            ))}
          </select>
        </label>
        <div className="tt-row">
          <label className="tt-field">
            <span className="tt-label">From</span>
            <input
              className="pl-date"
              type="time"
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </label>
          <label className="tt-field">
            <span className="tt-label">To</span>
            <input
              className="pl-date"
              type="time"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </label>
        </div>
        {error && (
          <p className="tt-error" role="alert">
            {error}
          </p>
        )}
        <div className="tt-actions">
          {initial.id && (
            <button
              type="button"
              className="nt-btn pl-small tt-delete"
              onClick={() => {
                onDelete();
                close();
              }}
            >
              Delete
            </button>
          )}
          <button type="button" className="nt-btn pl-small" onClick={close}>
            Cancel
          </button>
          <button
            type="submit"
            className="nt-btn pl-small"
            data-primary
            disabled={busy}
          >
            Save
          </button>
        </div>
      </form>
    </dialog>
  );
}

/** The repeating weekly timetable: click an empty slot to add an activity, click a block to edit it. */
export function TimetableView() {
  const { blocks, add, update, remove } = useTimetable(true);
  const [editing, setEditing] = useState<Draft | null>(null);

  // 7:00-21:00 by default, wider when a block sits outside that
  const first = Math.min(
    7,
    ...blocks.map((b) => Math.floor(toMin(b.startTime) / 60)),
  );
  const last = Math.max(
    21,
    ...blocks.map((b) => Math.ceil(toMin(b.endTime) / 60)),
  );
  const hours = last - first;

  return (
    <div className="tt-view">
      <div className="tt-bar">
        <p className="tt-hint">
          {blocks.length
            ? "Click a block to edit it, or an empty slot to add one."
            : "Click a slot to add an activity. It repeats every week."}
        </p>
        <button
          type="button"
          className="nt-btn pl-small"
          data-primary
          onClick={() => setEditing(draftAt(0, 9))}
        >
          + Add activity
        </button>
      </div>

      <div className="tt-wrap">
        <div className="tt" style={{ "--row": `${ROW}px` } as CSSProperties}>
          <div className="tt-corner" />
          {DAYS.map((d) => (
            <div key={d} className="tt-head">
              {d}
            </div>
          ))}

          <div className="tt-axis" style={{ height: hours * ROW }}>
            {Array.from({ length: hours }, (_, i) => (
              <span key={i} className="tt-hour" style={{ top: i * ROW + 3 }}>
                {fmtHour(first + i)}
              </span>
            ))}
          </div>

          {DAYS.map((d, w) => (
            <div
              key={d}
              className="tt-col"
              style={{ height: hours * ROW }}
              onClick={(e) => {
                if (e.target !== e.currentTarget) return;
                const y =
                  e.clientY - e.currentTarget.getBoundingClientRect().top;
                setEditing(draftAt(w, first + Math.floor(y / ROW)));
              }}
            >
              {blocks
                .filter((b) => b.weekday === w)
                .map((b) => {
                  const s = toMin(b.startTime);
                  const e = toMin(b.endTime);
                  const c = colorFor(b.title);
                  return (
                    <button
                      key={b.id}
                      type="button"
                      className="tt-block"
                      style={{
                        top: ((s - first * 60) * ROW) / 60,
                        height: ((e - s) * ROW) / 60,
                        borderColor: c,
                        background: `${c}33`,
                      }}
                      onClick={() => setEditing(b)}
                      title={`${b.title}, ${fmtTime(b.startTime)} to ${fmtTime(b.endTime)}`}
                    >
                      <span className="tt-block-title">{b.title}</span>
                      {e - s >= 45 && (
                        <span className="tt-block-time">
                          {fmtTime(b.startTime)} – {fmtTime(b.endTime)}
                        </span>
                      )}
                    </button>
                  );
                })}
            </div>
          ))}
        </div>
      </div>

      {editing && (
        <BlockEditor
          key={editing.id ?? "new"}
          initial={editing}
          blocks={blocks}
          onSave={(input) =>
            editing.id ? update(editing.id, input) : add(input)
          }
          onDelete={() => editing.id && remove(editing.id)}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
