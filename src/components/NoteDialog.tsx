"use client";
import "./notes.css";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Trash2, X } from "lucide-react";
import { dayLabel } from "@/lib/dates";
import { NOTE_MAX } from "@/lib/notes";

const ICON = {
  size: 18,
  strokeWidth: 3,
  strokeLinecap: "square",
  strokeLinejoin: "miter",
} as const;

/** Pop-up for writing the note of one day. Native <dialog>: Esc, focus trapping and the backdrop come for free. */
export function NoteDialog({
  date,
  initial,
  isToday,
  onSave,
  onClose,
}: {
  date: string;
  initial: string;
  isToday: boolean;
  onSave: (content: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [askDelete, setAskDelete] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    // start typing right after the existing text
    const a = area.current;
    if (a) {
      a.focus();
      a.setSelectionRange(a.value.length, a.value.length);
    }
  }, []);

  const close = () => ref.current?.close();
  const dirty = text.trim() !== initial.trim();
  const left = NOTE_MAX - text.length;

  async function persist(content: string) {
    setBusy(true);
    setError(null);
    if (await onSave(content)) close();
    else {
      setBusy(false);
      setError("Couldn't save. Try again.");
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (dirty && !busy) void persist(text);
  }

  return (
    <dialog
      ref={ref}
      className="nb-dialog"
      aria-labelledby="nb-title"
      onClose={onClose}
      // a click on the dialog element itself is a click on the backdrop; keep unsaved text safe
      onClick={(e) => e.target === e.currentTarget && !dirty && close()}
    >
      <form className="nb-form" onSubmit={submit}>
        <div className="nb-head">
          <div>
            <div className="nb-kicker">
              {initial ? "Your note" : "New note"}
              {isToday && <span className="nb-badge">Today</span>}
            </div>
            <h2 id="nb-title" className="nb-title">
              {dayLabel(date, { weekday: "long" })}
            </h2>
            <div className="nb-sub">
              {dayLabel(date, { day: "numeric", month: "long", year: "numeric" })}
            </div>
          </div>
          <button
            type="button"
            className="nt-btn st-icon"
            onClick={close}
            aria-label="Close note"
          >
            <X {...ICON} />
          </button>
        </div>

        <div className="nb-paper">
          <textarea
            ref={area}
            className="nb-textarea"
            value={text}
            maxLength={NOTE_MAX}
            placeholder="What did you do today? What did you notice?"
            aria-label={`Note for ${dayLabel(date, { day: "numeric", month: "long" })}`}
            spellCheck
            onChange={(e) => {
              setText(e.target.value);
              setAskDelete(false);
            }}
            onKeyDown={(e) => {
              // Ctrl/Cmd + Enter saves
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <div className="nb-meta">
            <span className="nb-count" data-near={left < 200 || undefined}>
              {text.length} / {NOTE_MAX}
            </span>
            <span className="nb-keys">Ctrl + Enter to save</span>
          </div>
        </div>

        {error && (
          <p className="nb-error" role="alert">
            {error}
          </p>
        )}

        <div className="nb-foot">
          {initial &&
            (askDelete ? (
              <button
                type="button"
                className="nt-btn pl-small nb-delete"
                data-armed
                disabled={busy}
                onClick={() => void persist("")}
              >
                Really delete?
              </button>
            ) : (
              <button
                type="button"
                className="nt-btn pl-small nb-delete"
                disabled={busy}
                onClick={() => setAskDelete(true)}
              >
                <Trash2 size={14} strokeWidth={3} aria-hidden="true" /> Delete
              </button>
            ))}
          <button
            type="button"
            className="nt-btn pl-small nb-cancel"
            onClick={close}
          >
            {dirty ? "Discard" : "Close"}
          </button>
          <button
            type="submit"
            className="nt-btn pl-small"
            data-primary
            disabled={!dirty || busy}
          >
            Save note
          </button>
        </div>
      </form>
    </dialog>
  );
}
