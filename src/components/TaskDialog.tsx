"use client";
import "./timetable.css"; // shares the pop-up look with the timetable editor
import { useEffect, useRef, useState, type FormEvent } from "react";

const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);

/** Pop-up for a new task: the clicked day is filled in, the time is optional, both can be changed. */
export function TaskDialog({
  date: initialDate,
  onSave,
  onClose,
}: {
  date: string;
  onSave: (title: string, date: string, time: string | null) => Promise<boolean>;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(initialDate);
  const [time, setTime] = useState("");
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
    if (!t) return setError("Give the task a name.");
    if (!isDate(date)) return setError("Pick a day.");
    setBusy(true);
    setError(null);
    if (await onSave(t, date, time || null)) close();
    else {
      setBusy(false);
      setError("Couldn't save. Try again.");
    }
  }

  return (
    <dialog
      ref={ref}
      className="tt-dialog"
      aria-labelledby="task-dialog-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      <form className="tt-form" onSubmit={submit}>
        <h2 id="task-dialog-title" className="pl-heading">
          New task
        </h2>
        <label className="tt-field">
          <span className="tt-label">Task</span>
          <input
            className="pl-input"
            value={title}
            maxLength={200}
            placeholder="What needs doing?"
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
          />
        </label>
        <div className="tt-row">
          <label className="tt-field">
            <span className="tt-label">Day</span>
            <input
              className="pl-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label className="tt-field">
            <span className="tt-label">Time (optional)</span>
            <input
              className="pl-date"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </label>
        </div>
        {error && (
          <p className="tt-error" role="alert">
            {error}
          </p>
        )}
        <div className="tt-actions">
          <button type="button" className="nt-btn pl-small" onClick={close}>
            Cancel
          </button>
          <button
            type="submit"
            className="nt-btn pl-small"
            data-primary
            disabled={busy}
          >
            Add task
          </button>
        </div>
      </form>
    </dialog>
  );
}
