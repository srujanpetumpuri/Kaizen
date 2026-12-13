"use client";
import "./review.css";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import { useTasks, type Task } from "@/hooks/useTasks";
import { useNotes } from "@/hooks/useNotes";
import { useRemember } from "@/hooks/useRemember";
import { addDays, dayLabel, fmtTime } from "@/lib/dates";
import { NOTE_MAX } from "@/lib/notes";
import { CARRY_MAX, REMEMBER_MAX } from "@/lib/reminders";

const ICON = { size: 18, strokeWidth: 3, strokeLinecap: "square", strokeLinejoin: "miter" } as const;

/** Shared frame: a native <dialog>, so Esc, focus trapping and the backdrop come for free. */
function Shell({
  kicker,
  title,
  sub,
  steps,
  step,
  onClose,
  children,
  footer,
}: {
  kicker: string;
  title: string;
  sub: string;
  steps?: string[];
  step?: number;
  onClose: () => void;
  children: ReactNode;
  footer: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="rv-dialog"
      aria-labelledby="rv-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
    >
      <div className="rv-form">
        <div className="rv-head">
          <div>
            <div className="rv-kicker">
              <span className="rv-badge">{kicker}</span>
            </div>
            <h2 id="rv-title" className="rv-title">{title}</h2>
            <div className="rv-sub">{sub}</div>
          </div>
          <button
            type="button"
            className="nt-btn rv-x"
            onClick={() => ref.current?.close()}
            aria-label="Close"
            title="Close (shows again tomorrow)"
          >
            <X {...ICON} />
          </button>
        </div>
        {steps && (
          <ol className="rv-steps" aria-label="Steps">
            {steps.map((s, i) => (
              <li key={s} data-on={i === step || undefined} data-past={(step ?? 0) > i || undefined}>
                {s}
              </li>
            ))}
          </ol>
        )}
        <div className="rv-body">{children}</div>
        <div className="rv-foot">{footer}</div>
      </div>
    </dialog>
  );
}

type Update = ReturnType<typeof useTasks>["update"];
type Remove = ReturnType<typeof useTasks>["remove"];

/** An unfinished task: decide what happens to it, and leave a short note to remember. */
function UnfinishedRow({
  task,
  nextDay,
  nextLabel,
  update,
  remove,
}: {
  task: Task;
  nextDay: string; // where "move" sends it by default
  nextLabel: string;
  update: Update;
  remove: Remove;
}) {
  const [note, setNote] = useState(task.carryNote ?? "");
  const saveNote = () => {
    const n = note.trim();
    if (n !== (task.carryNote ?? "")) void update(task.id, { carryNote: n || null });
  };
  return (
    <li className="rv-task">
      <div className="rv-task-main">
        <span className="rv-task-title">
          {task.dueTime && <b className="pl-time">{fmtTime(task.dueTime)}</b>}
          {task.title}
        </span>
      </div>
      <input
        className="pl-input rv-note"
        value={note}
        maxLength={CARRY_MAX}
        placeholder="Note to remember about this (optional)"
        aria-label={`Note for ${task.title}`}
        onChange={(e) => setNote(e.target.value)}
        onBlur={saveNote}
      />
      <div className="rv-acts">
        <button
          type="button"
          className="nt-btn pl-small"
          data-primary
          onClick={() => update(task.id, { dueDate: nextDay, carryNote: note.trim() || null })}
        >
          → {nextLabel}
        </button>
        <label className="rv-date" title="Move to another day">
          <span>Other day</span>
          <input
            className="pl-date"
            type="date"
            value=""
            aria-label={`Move ${task.title} to another day`}
            onChange={(e) =>
              e.target.value &&
              update(task.id, { dueDate: e.target.value, carryNote: note.trim() || null })
            }
          />
        </label>
        <button type="button" className="nt-btn pl-small" onClick={() => update(task.id, { completed: true })}>
          Done
        </button>
        <button
          type="button"
          className="nt-btn pl-small rv-fail"
          onClick={() => {
            saveNote();
            void update(task.id, { failed: true });
          }}
        >
          Failed
        </button>
        <button type="button" className="nt-btn pl-small" onClick={() => remove(task.id)}>
          Delete
        </button>
      </div>
    </li>
  );
}

function QuickAdd({ placeholder, onAdd }: { placeholder: string; onAdd: (title: string) => Promise<boolean> }) {
  const [text, setText] = useState("");
  const [error, setError] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setError(false);
    if (await onAdd(t)) setText("");
    else setError(true);
  }
  return (
    <form className="rv-add" onSubmit={submit}>
      <input
        className="pl-input"
        value={text}
        maxLength={200}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(e) => setText(e.target.value)}
      />
      <button type="submit" className="nt-btn pl-small" data-primary disabled={!text.trim()}>
        + Add
      </button>
      {error && <span className="nb-error" role="alert">Couldn&apos;t save.</span>}
    </form>
  );
}

const Stat = ({ n, label, kind }: { n: number; label: string; kind?: string }) => (
  <div className="rv-stat" data-kind={kind}>
    <b>{n}</b>
    <span>{label}</span>
  </div>
);

function Line({ task }: { task: Task }) {
  return (
    <li className="rv-line" data-done={task.completed || undefined} data-failed={task.failed || undefined}>
      {task.dueTime && <b className="pl-time">{fmtTime(task.dueTime)}</b>}
      <span>{task.title}</span>
      {task.carryNote && <small className="rv-carry">{task.carryNote}</small>}
    </li>
  );
}

const STEPS = ["Today", "Reflect", "Tomorrow"];

/** The evening pop-up: how today went, what to do with the unfinished tasks, a note on the day, things to remember, tomorrow's tasks. */
export function EveningReview({ date, onClose }: { date: string; onClose: () => void }) {
  const tomorrow = addDays(date, 1);
  const { tasks, add, update, remove } = useTasks(true, date, tomorrow);
  const { byDate, save: saveNote } = useNotes(true, date, date);
  const { add: addRemember } = useRemember(false);
  const [step, setStep] = useState(0);
  const [reflection, setReflection] = useState("");
  const [mem, setMem] = useState("");
  const [important, setImportant] = useState(false);
  const [queued, setQueued] = useState<{ text: string; pinned: boolean }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const today = tasks.filter((t) => t.dueDate === date);
  const done = today.filter((t) => t.completed);
  const failed = today.filter((t) => t.failed);
  const open = today.filter((t) => !t.completed && !t.failed);
  const next = tasks.filter((t) => t.dueDate === tomorrow);

  function queue() {
    const t = mem.trim();
    if (!t) return;
    setQueued((q) => [...q, { text: t, pinned: important }]);
    setMem("");
    setImportant(false);
  }

  async function finish() {
    setBusy(true);
    setError(null);
    const items = [...queued];
    if (mem.trim()) items.push({ text: mem.trim(), pinned: important });
    const r = reflection.trim();
    if (r) {
      const old = byDate[date];
      const content = old ? `${old}\n\n${r}` : r;
      if (content.length > NOTE_MAX) {
        setBusy(false);
        return setError(`The day's note would be longer than ${NOTE_MAX} characters.`);
      }
      if (!(await saveNote(date, content))) {
        setBusy(false);
        return setError("Couldn't save your reflection. Try again.");
      }
    }
    for (const it of items) {
      if (!(await addRemember(it.text, date, it.pinned))) {
        setBusy(false);
        return setError("Couldn't save what you wanted to remember. Try again.");
      }
    }
    onClose();
  }

  const last = step === STEPS.length - 1;
  return (
    <Shell
      kicker="Evening review"
      title="How did today go?"
      sub={dayLabel(date, { weekday: "long", day: "numeric", month: "long" })}
      steps={STEPS}
      step={step}
      onClose={onClose}
      footer={
        <>
          {error && <p className="nb-error rv-error" role="alert">{error}</p>}
          {step > 0 && (
            <button type="button" className="nt-btn pl-small" onClick={() => setStep(step - 1)} disabled={busy}>
              Back
            </button>
          )}
          {last ? (
            <button type="button" className="nt-btn pl-small rv-go" data-primary onClick={finish} disabled={busy}>
              {busy ? "Saving…" : "Finish"}
            </button>
          ) : (
            <button type="button" className="nt-btn pl-small rv-go" data-primary onClick={() => setStep(step + 1)}>
              Next
            </button>
          )}
        </>
      }
    >
      {step === 0 && (
        <>
          <div className="rv-stats">
            <Stat n={done.length} label="done" kind="done" />
            <Stat n={failed.length} label="failed" kind="fail" />
            <Stat n={open.length} label="unfinished" />
          </div>
          {today.length === 0 && <p className="rv-empty">No tasks were planned for today.</p>}
          {done.length > 0 && (
            <>
              <h3 className="rv-h">Completed</h3>
              <ul className="rv-lines">{done.map((t) => <Line key={t.id} task={t} />)}</ul>
            </>
          )}
          {failed.length > 0 && (
            <>
              <h3 className="rv-h">Marked failed</h3>
              <ul className="rv-lines">{failed.map((t) => <Line key={t.id} task={t} />)}</ul>
            </>
          )}
          {open.length > 0 && (
            <>
              <h3 className="rv-h">Unfinished: what to do with them?</h3>
              <ul className="rv-tasks">
                {open.map((t) => (
                  <UnfinishedRow
                    key={t.id}
                    task={t}
                    nextDay={tomorrow}
                    nextLabel="Tomorrow"
                    update={update}
                    remove={remove}
                  />
                ))}
              </ul>
              <p className="rv-hint">Leave a task as it is to keep it on today.</p>
            </>
          )}
        </>
      )}

      {step === 1 && (
        <>
          <h3 className="rv-h">Reflect on today</h3>
          <textarea
            className="nb-textarea rv-area"
            value={reflection}
            maxLength={NOTE_MAX}
            placeholder="What happened today? What did you learn or notice?"
            aria-label="Reflect on today"
            onChange={(e) => setReflection(e.target.value)}
          />
          <p className="rv-hint">Saved to today&apos;s note{byDate[date] ? " (added below what you already wrote)" : ""}.</p>

          <h3 className="rv-h">Anything you want to remember?</h3>
          <div className="rv-add">
            <input
              className="pl-input"
              value={mem}
              maxLength={REMEMBER_MAX}
              placeholder="Write it here, then add"
              aria-label="Something to remember"
              onChange={(e) => setMem(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  queue();
                }
              }}
            />
            <label className="rv-imp">
              <input type="checkbox" checked={important} onChange={(e) => setImportant(e.target.checked)} />
              ★ Important
            </label>
            <button type="button" className="nt-btn pl-small" onClick={queue} disabled={!mem.trim()}>
              + Add
            </button>
          </div>
          {queued.length > 0 && (
            <ul className="rv-lines">
              {queued.map((q, i) => (
                <li key={i} className="rv-line">
                  <span>{q.pinned ? "★ " : ""}{q.text}</span>
                  <button
                    type="button"
                    className="pl-icon"
                    aria-label="Remove"
                    onClick={() => setQueued((xs) => xs.filter((_, j) => j !== i))}
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="rv-hint">Kept in your Remember list (Tasks → Notes → the ★ next to it).</p>
        </>
      )}

      {step === 2 && (
        <>
          <h3 className="rv-h">
            Plan tomorrow · {dayLabel(tomorrow, { weekday: "long", day: "numeric", month: "short" })}
          </h3>
          {next.length > 0 && (
            <ul className="rv-lines">
              {next.map((t) => (
                <li key={t.id} className="rv-line">
                  {t.dueTime && <b className="pl-time">{fmtTime(t.dueTime)}</b>}
                  <span>{t.title}</span>
                  {t.carryNote && <small className="rv-carry">{t.carryNote}</small>}
                  <button type="button" className="pl-icon" aria-label={`Delete ${t.title}`} onClick={() => remove(t.id)}>
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          )}
          {next.length === 0 && <p className="rv-empty">Nothing planned for tomorrow yet.</p>}
          <QuickAdd placeholder="+ a task for tomorrow" onAdd={(t) => add(t, tomorrow)} />
        </>
      )}
    </Shell>
  );
}

/** The morning pop-up: yesterday's results, what to do with what was left, and today's plan. */
export function MorningBrief({ date, onClose }: { date: string; onClose: () => void }) {
  const yesterday = addDays(date, -1);
  const { tasks, add, update, remove } = useTasks(true, yesterday, date);
  const past = tasks.filter((t) => t.dueDate === yesterday);
  const plan = tasks.filter((t) => t.dueDate === date);
  const done = past.filter((t) => t.completed);
  const failed = past.filter((t) => t.failed);
  const open = past.filter((t) => !t.completed && !t.failed);

  return (
    <Shell
      kicker="Morning brief"
      title="Good morning"
      sub={dayLabel(date, { weekday: "long", day: "numeric", month: "long" })}
      onClose={onClose}
      footer={
        <button type="button" className="nt-btn pl-small rv-go" data-primary onClick={() => onClose()}>
          Start the day
        </button>
      }
    >
      <h3 className="rv-h">Yesterday · {dayLabel(yesterday, { weekday: "long" })}</h3>
      <div className="rv-stats">
        <Stat n={done.length} label="done" kind="done" />
        <Stat n={failed.length} label="failed" kind="fail" />
        <Stat n={open.length} label="unfinished" />
      </div>
      {past.length === 0 && <p className="rv-empty">No tasks were planned yesterday.</p>}
      {done.length > 0 && <ul className="rv-lines">{done.map((t) => <Line key={t.id} task={t} />)}</ul>}
      {open.length > 0 && (
        <>
          <h3 className="rv-h">Left over: what now?</h3>
          <ul className="rv-tasks">
            {open.map((t) => (
              <UnfinishedRow
                key={t.id}
                task={t}
                nextDay={date}
                nextLabel="Today"
                update={update}
                remove={remove}
              />
            ))}
          </ul>
        </>
      )}

      <h3 className="rv-h">Today&apos;s plan</h3>
      {plan.length === 0 && <p className="rv-empty">Nothing planned yet.</p>}
      {plan.length > 0 && <ul className="rv-lines">{plan.map((t) => <Line key={t.id} task={t} />)}</ul>}
      <QuickAdd placeholder="+ add a task for today" onAdd={(t) => add(t, date)} />
    </Shell>
  );
}
