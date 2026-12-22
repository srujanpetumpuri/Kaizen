"use client";
import { Loader } from "@/components/Loader";
import "./timetable.css";
import {
  Fragment,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Copy, Plus, Trash2 } from "lucide-react";
import { useTimetable } from "@/hooks/useTimetable";
import { useTimetableHours } from "@/hooks/useTimetableHours";
import { fmtTime } from "@/lib/dates";
import { TOPIC_COLORS } from "@/lib/topics";
import {
  DAYS,
  DAY_NAMES,
  TITLE_MAX,
  isHHMM,
  overlaps,
  toMin,
  type Block,
  type BlockInput,
} from "@/lib/timetable";

const ROW = 48; // px per hour
const SNAP = 15; // dragged blocks snap to this many minutes
const SETTLE_MS = 130; // how long a dropped card glides into its square
const DAY_END = 23 * 60 + 59; // the last minute a block can end on
const pad = (n: number) => String(n).padStart(2, "0");
const fmtMin = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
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
  onDuplicate,
  onClose,
}: {
  initial: Draft;
  blocks: Block[];
  onSave: (input: BlockInput) => Promise<boolean>;
  onDelete: () => void;
  onDuplicate: () => void;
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
            <>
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
              <button
                type="button"
                className="nt-btn pl-small"
                onClick={() => {
                  onDuplicate();
                  close();
                }}
              >
                Duplicate
              </button>
            </>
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

type Slot = { weekday: number; start: number; end: number };
type Drag = {
  id: string;
  weekday: number; // the column it is over
  start: number; // minutes from midnight, snapped to the grid
  len: number; // minutes the block lasts
  dx: number; // px from its own column to the one it is over (snapped)
  fx: number; // px the pointer has moved sideways: the card follows this while held
  fy: number; // px the pointer has moved down, kept inside the grid
  settle?: "snap" | "back"; // after release: glide into the square, or back home
  copy: boolean; // Alt/Ctrl held: leave the original and drop a copy
  ok: boolean; // false when the spot overlaps another block
};

/**
 * The repeating weekly timetable.
 * Click an empty hour to add an activity (a pop-up with the day and time filled in), click a block to edit it,
 * drag a block to move it (hold Alt/Ctrl to drop a copy instead), or use its copy button.
 */
export function TimetableView({ weekday }: { weekday?: number } = {}) {
  const { blocks, loading, add, update, remove } = useTimetable(true);
  // all seven days, or just one when `weekday` (0 = Monday) is given
  const single = weekday !== undefined;
  const shown = single ? [weekday] : DAYS.map((_, i) => i);
  const [editing, setEditing] = useState<Draft | null>(null);
  const [hover, setHover] = useState<Slot | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const cols = useRef<(HTMLDivElement | null)[]>([]);
  // the day whose "copy this day" menu is open, and the result of the last copy
  const [copyFrom, setCopyFrom] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (copyFrom === null) return;
    const close = (e: Event) => {
      if (!(e.target as HTMLElement).closest?.(".tt-copyday, .tt-copymenu"))
        setCopyFrom(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setCopyFrom(null);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [copyFrom]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(t);
  }, [notice]);

  // today's column (0 = Monday); null on the server so nothing mismatches
  const todayWd = useSyncExternalStore(
    () => () => {},
    () => (new Date().getDay() + 6) % 7,
    () => null,
  );

  // the chosen range (7 AM to 9 PM by default), wider when a block on screen sits outside it
  const { hours: range, setHours } = useTimetableHours();
  const visible = blocks.filter((b) => shown.includes(b.weekday));
  const earliest = Math.min(
    24,
    ...visible.map((b) => Math.floor(toMin(b.startTime) / 60)),
  );
  const latest = Math.max(
    0,
    ...visible.map((b) => Math.ceil(toMin(b.endTime) / 60)),
  );
  const first = Math.min(range.from, earliest);
  const last = Math.max(range.to, latest);
  const hours = last - first;

  /** The free time a click at height y of this day's column would add: the hour, trimmed around other blocks. */
  function slotAt(weekday: number, y: number): Slot | null {
    const hour = first + Math.floor(y / ROW);
    if (hour < first || hour >= last) return null;
    const day = blocks.filter((b) => b.weekday === weekday);
    let start = hour * 60;
    const cover = day.find(
      (b) => toMin(b.startTime) <= start && toMin(b.endTime) > start,
    );
    if (cover) start = toMin(cover.endTime);
    let end = Math.min(hour * 60 + 60, DAY_END);
    for (const b of day) {
      const bs = toMin(b.startTime);
      if (bs > start) end = Math.min(end, bs);
    }
    return end - start >= SNAP ? { weekday, start, end } : null;
  }

  const colY = (e: { clientY: number; currentTarget: HTMLElement }) =>
    e.clientY - e.currentTarget.getBoundingClientRect().top;

  /** Copy a block into the first free spot: right after it, else the same time on the next days. */
  function duplicate(b: Block) {
    const s = toMin(b.startTime);
    const len = toMin(b.endTime) - s;
    const tries = [
      { weekday: b.weekday, start: s + len },
      ...Array.from({ length: 6 }, (_, i) => ({
        weekday: (b.weekday + 1 + i) % 7,
        start: s,
      })),
    ];
    for (const t of tries) {
      if (t.start + len > DAY_END) continue;
      const copy: BlockInput = {
        title: b.title,
        weekday: t.weekday,
        startTime: fmtMin(t.start),
        endTime: fmtMin(t.start + len),
      };
      if (!blocks.some((o) => overlaps(o, copy))) {
        void add(copy);
        return;
      }
    }
    // nowhere free: let the person pick the spot
    setEditing({
      title: b.title,
      weekday: b.weekday,
      startTime: b.startTime,
      endTime: b.endTime,
    });
  }

  /**
   * Copy every activity of one day onto other days. An activity whose time is already taken
   * on the target day is skipped (nothing is replaced), and the notice says how many.
   */
  async function copyDay(from: number, targets: number[]) {
    setCopyFrom(null);
    const source = blocks.filter((b) => b.weekday === from);
    const pending: BlockInput[] = [];
    let skipped = 0;
    for (const to of targets) {
      for (const b of source) {
        const copy: BlockInput = {
          title: b.title,
          weekday: to,
          startTime: b.startTime,
          endTime: b.endTime,
        };
        if ([...blocks, ...pending].some((o) => overlaps(o, copy))) skipped++;
        else pending.push(copy);
      }
    }
    const saved = (await Promise.all(pending.map((c) => add(c)))).filter(Boolean)
      .length;
    skipped += pending.length - saved;
    const where =
      targets.length === 1 ? DAY_NAMES[targets[0]] : `${targets.length} days`;
    setNotice(
      `Copied ${saved} ${saved === 1 ? "activity" : "activities"} from ${DAY_NAMES[from]} to ${where}.` +
        (skipped ? ` ${skipped} skipped because that time was already taken.` : ""),
    );
  }

  /** Deletes every activity of one day, after asking. */
  function clearDay(day: number) {
    setCopyFrom(null);
    const ids = blocks.filter((b) => b.weekday === day).map((b) => b.id);
    if (!ids.length) return;
    const what = `${ids.length} ${ids.length === 1 ? "activity" : "activities"}`;
    if (!window.confirm(`Delete all ${what} on ${DAY_NAMES[day]}?`)) return;
    ids.forEach((id) => void remove(id));
    setNotice(`Deleted ${what} from ${DAY_NAMES[day]}.`);
  }

  /** Pointer-down on a block: a click opens the editor, a drag moves it (Alt/Ctrl-drag copies it). */
  function beginDrag(e: ReactPointerEvent, b: Block) {
    if (e.button !== 0 || (e.target as HTMLElement).closest(".tt-dup")) return;
    const x0 = e.clientX;
    const y0 = e.clientY;
    const s0 = toMin(b.startTime);
    const len = toMin(b.endTime) - s0;
    const lo = first * 60;
    const hi = Math.min(last * 60, DAY_END);
    let moved = false;

    const calc = (ev: PointerEvent): Drag => {
      // the card's top edge jumps to the nearest hour line (hold Shift for 15-minute steps)
      const step = ev.shiftKey ? SNAP : 60;
      const raw = s0 + ((ev.clientY - y0) / ROW) * 60;
      // the lowest start that still fits, kept on the grid too
      const latest = Math.max(lo, Math.floor((hi - len) / step) * step);
      const start = Math.min(Math.max(Math.round(raw / step) * step, lo), latest);
      // the column nearest the pointer (so dragging past the edge still lands somewhere)
      let weekday = b.weekday;
      let best = Infinity;
      cols.current.forEach((el, i) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        const gap =
          ev.clientX < r.left
            ? r.left - ev.clientX
            : ev.clientX > r.right
              ? ev.clientX - r.right
              : 0;
        if (gap < best) {
          best = gap;
          weekday = i;
        }
      });
      const home = cols.current[b.weekday]?.getBoundingClientRect().left ?? 0;
      const there = cols.current[weekday]?.getBoundingClientRect().left ?? 0;
      const copy = ev.altKey || ev.ctrlKey;
      const next: BlockInput = {
        title: b.title,
        weekday,
        startTime: fmtMin(start),
        endTime: fmtMin(start + len),
      };
      const ok = !blocks.some((o) => (copy || o.id !== b.id) && overlaps(o, next));
      // while held the card follows the pointer freely (only kept inside the grid)
      const fy = Math.min(
        Math.max(ev.clientY - y0, ((lo - s0) * ROW) / 60),
        Math.max(((hi - len - s0) * ROW) / 60, ((lo - s0) * ROW) / 60),
      );
      return {
        id: b.id,
        weekday,
        start,
        len,
        dx: there - home,
        fx: ev.clientX - x0,
        fy,
        copy,
        ok,
      };
    };

    const stop = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKey);
    };
    const onMove = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
      moved = true;
      setDrag(calc(ev));
    };
    const onUp = (ev: PointerEvent) => {
      stop();
      if (!moved) return setEditing(b); // it was just a click
      const d = calc(ev);
      // only now does it snap: glide into the square (or back home when it overlaps)
      setDrag({ ...d, settle: d.ok ? "snap" : "back" });
      window.setTimeout(() => {
        setDrag(null);
        if (!d.ok) return;
        const input: BlockInput = {
          title: b.title,
          weekday: d.weekday,
          startTime: fmtMin(d.start),
          endTime: fmtMin(d.start + len),
        };
        if (d.copy) void add(input);
        else if (d.weekday !== b.weekday || d.start !== s0)
          void update(b.id, input);
      }, SETTLE_MS);
    };
    const onCancel = () => {
      stop();
      setDrag(null);
    };
    const onKey = (ev: KeyboardEvent) => ev.key === "Escape" && onCancel();

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKey);
  }

  const openOnKey = (e: ReactKeyboardEvent, b: Block) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setEditing(b);
    }
  };

  return (
    <div className="tt-view" aria-busy={loading || undefined}>
      {loading && <Loader />}
      <div className="tt-bar">
        <p className="tt-hint">
          {blocks.length
            ? single
              ? "Click an empty hour to add, a block to edit it. Drag to move (snaps to the hour, Shift for finer), Alt-drag to copy."
              : "Click an empty hour to add, a block to edit it. Drag to move (snaps to the hour, Shift for finer), Alt-drag to copy."
            : "Click an hour to add an activity. It repeats every week."}
        </p>
        {single && blocks.some((b) => b.weekday === weekday) && (
          <button
            type="button"
            className="nt-btn pl-small tt-delete"
            title={`Delete all of ${DAY_NAMES[weekday]}'s activities`}
            onClick={() => clearDay(weekday)}
          >
            Clear day
          </button>
        )}
        <div className="tt-range">
          <label className="tt-range-field">
            <span className="tt-label">Hours from</span>
            <select
              className="pl-select"
              value={first}
              onChange={(e) => {
                const v = Number(e.target.value);
                setHours({ from: v, to: Math.max(last, v + 1) });
              }}
            >
              {Array.from({ length: 24 }, (_, h) => (
                <option key={h} value={h} disabled={h > earliest || h >= last}>
                  {fmtHour(h)}
                </option>
              ))}
            </select>
          </label>
          <label className="tt-range-field">
            <span className="tt-label">to</span>
            <select
              className="pl-select"
              value={last}
              onChange={(e) =>
                setHours({ from: first, to: Number(e.target.value) })
              }
            >
              {Array.from({ length: 24 }, (_, i) => i + 1).map((h) => (
                <option key={h} value={h} disabled={h < latest || h <= first}>
                  {h === 24 ? "12 AM (midnight)" : fmtHour(h)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button
          type="button"
          className="nt-btn pl-small"
          data-primary
          onClick={() => setEditing(draftAt(weekday ?? 0, 9))}
        >
          + Add activity
        </button>
      </div>

      {notice && (
        <p className="tt-notice" role="status">
          {notice}
        </p>
      )}

      <div className="tt-wrap">
        <div
          className="tt"
          data-dragging={drag ? "" : undefined}
          data-single={single || undefined}
          style={{ "--row": `${ROW}px` } as CSSProperties}
        >
          <div className="tt-corner" />
          {shown.map((w) => (
            <div
              key={DAYS[w]}
              className="tt-head"
              data-today={w === todayWd || undefined}
              data-tools={!single || undefined}
            >
              <span>{single ? DAY_NAMES[w] : DAYS[w]}</span>
              {w === todayWd && <small className="tt-today">Today</small>}
              {/* weekly view only: copy this whole day to another day in one go */}
              {!single && (
                <>
                  <button
                    type="button"
                    className="tt-copyday"
                    data-open={copyFrom === w || undefined}
                    disabled={!blocks.some((b) => b.weekday === w)}
                    title={
                      blocks.some((b) => b.weekday === w)
                        ? `Copy all of ${DAY_NAMES[w]} to another day`
                        : "Nothing to copy"
                    }
                    aria-label={`Copy all of ${DAY_NAMES[w]} to another day`}
                    aria-expanded={copyFrom === w}
                    onClick={() => setCopyFrom(copyFrom === w ? null : w)}
                  >
                    <Copy size={13} />
                  </button>
                  <button
                    type="button"
                    className="tt-clearday"
                    disabled={!blocks.some((b) => b.weekday === w)}
                    title={
                      blocks.some((b) => b.weekday === w)
                        ? `Clear all of ${DAY_NAMES[w]}`
                        : "Nothing to clear"
                    }
                    aria-label={`Clear all of ${DAY_NAMES[w]}`}
                    onClick={() => clearDay(w)}
                  >
                    <Trash2 size={13} />
                  </button>
                  {copyFrom === w && (
                    <div className="tt-copymenu" role="menu">
                      <span className="tt-copymenu-title">Copy to</span>
                      {shown
                        .filter((d) => d !== w)
                        .map((d) => (
                          <button
                            key={d}
                            type="button"
                            role="menuitem"
                            onClick={() => void copyDay(w, [d])}
                          >
                            {DAY_NAMES[d]}
                          </button>
                        ))}
                      <button
                        type="button"
                        role="menuitem"
                        className="tt-copymenu-all"
                        onClick={() =>
                          void copyDay(
                            w,
                            shown.filter((d) => d !== w),
                          )
                        }
                      >
                        All other days
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className="tt-copymenu-clear"
                        onClick={() => clearDay(w)}
                      >
                        Clear this day
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          ))}

          <div className="tt-axis" style={{ height: hours * ROW }}>
            {Array.from({ length: hours }, (_, i) => (
              <span key={i} className="tt-hour" style={{ top: i * ROW + 3 }}>
                {fmtHour(first + i)}
              </span>
            ))}
          </div>

          {shown.map((w) => (
            <div
              key={DAYS[w]}
              ref={(el) => {
                cols.current[w] = el;
              }}
              className="tt-col"
              data-today={w === todayWd || undefined}
              style={{ height: hours * ROW }}
              onPointerMove={(e) => {
                // only highlight the hour under a mouse, and only over empty space
                if (e.pointerType !== "mouse" || drag) return;
                const next =
                  e.target === e.currentTarget ? slotAt(w, colY(e)) : null;
                setHover((h) =>
                  h?.weekday === next?.weekday &&
                  h?.start === next?.start &&
                  h?.end === next?.end
                    ? h
                    : next,
                );
              }}
              onPointerLeave={() => setHover(null)}
              onClick={(e) => {
                if (e.target !== e.currentTarget) return;
                const slot = slotAt(w, colY(e));
                const hour = first + Math.floor(colY(e) / ROW);
                // the pop-up opens with this day and time already filled in
                setEditing(
                  slot
                    ? {
                        title: "",
                        weekday: w,
                        startTime: fmtMin(slot.start),
                        endTime: fmtMin(slot.end),
                      }
                    : draftAt(w, hour),
                );
              }}
            >
              {drag?.weekday === w && (
                <div
                  className="tt-slot tt-target"
                  aria-hidden
                  data-invalid={!drag.ok || undefined}
                  style={{
                    top: ((drag.start - first * 60) * ROW) / 60,
                    height: (drag.len * ROW) / 60,
                  }}
                />
              )}
              {hover?.weekday === w && !drag && (
                <div
                  className="tt-slot"
                  aria-hidden
                  style={{
                    top: ((hover.start - first * 60) * ROW) / 60,
                    height: ((hover.end - hover.start) * ROW) / 60,
                  }}
                >
                  <Plus size={16} />
                </div>
              )}
              {blocks
                .filter((b) => b.weekday === w)
                .map((b) => {
                  const s = toMin(b.startTime);
                  const e = toMin(b.endTime);
                  const c = colorFor(b.title);
                  const mine = drag?.id === b.id ? drag : null;
                  const style = (extra?: CSSProperties): CSSProperties =>
                    ({
                      top: ((s - first * 60) * ROW) / 60,
                      height: ((e - s) * ROW) / 60,
                      "--c": mine && !mine.ok ? "#ff9c8a" : c,
                      ...extra,
                    }) as CSSProperties;
                  // while dragging, the block (or its ghost copy) follows the pointer
                  const follow = mine
                    ? {
                        transform:
                          mine.settle === "snap"
                            ? `translate(${mine.dx}px, ${((mine.start - s) * ROW) / 60}px)`
                            : mine.settle === "back"
                              ? "translate(0px, 0px)"
                              : `translate(${mine.fx}px, ${mine.fy}px)`,
                      }
                    : undefined;
                  return (
                    <Fragment key={b.id}>
                      <div
                        role="button"
                        tabIndex={0}
                        className="tt-block"
                        data-dragging={(mine && !mine.copy) || undefined}
                        data-settling={(mine && !mine.copy && mine.settle) || undefined}
                        style={style(mine && !mine.copy ? follow : undefined)}
                        onPointerDown={(ev) => beginDrag(ev, b)}
                        onKeyDown={(ev) => openOnKey(ev, b)}
                        title={`${b.title}, ${fmtTime(b.startTime)} to ${fmtTime(b.endTime)}`}
                      >
                        <span className="tt-block-title">{b.title}</span>
                        {e - s >= 45 && (
                          <span className="tt-block-time">
                            {fmtTime(b.startTime)} – {fmtTime(b.endTime)}
                          </span>
                        )}
                        <button
                          type="button"
                          className="tt-dup"
                          title="Duplicate"
                          aria-label={`Duplicate ${b.title}`}
                          onClick={(ev) => {
                            ev.stopPropagation();
                            duplicate(b);
                          }}
                        >
                          <Copy size={13} />
                        </button>
                      </div>
                      {mine?.copy && (
                        <div
                          className="tt-block tt-ghost"
                          aria-hidden
                          data-dragging
                          data-settling={mine.settle}
                          style={style(follow)}
                        >
                          <span className="tt-block-title">{b.title}</span>
                        </div>
                      )}
                    </Fragment>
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
          onDuplicate={() => {
            const b = blocks.find((x) => x.id === editing.id);
            if (b) duplicate(b);
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
