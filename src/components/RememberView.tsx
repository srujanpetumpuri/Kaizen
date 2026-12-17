"use client";
import "./notes.css";
import { useState, type FormEvent } from "react";
import { Pin, Trash2 } from "lucide-react";
import { useRemember } from "@/hooks/useRemember";
import { dayLabel, today } from "@/lib/dates";
import { REMEMBER_MAX } from "@/lib/reminders";

const ICON = { size: 16, strokeWidth: 3, strokeLinecap: "square", strokeLinejoin: "miter" } as const;

/** The things written down to remember (from the evening review or here). Pinned ones stay on top. */
export function RememberView() {
  const { items, loaded, add, pin, remove } = useRemember(true);
  const [text, setText] = useState("");
  const [error, setError] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setError(false);
    if (await add(t, today())) setText("");
    else setError(true);
  }

  return (
    <div className="nb-view">
      <form className="rm-add" onSubmit={submit}>
        <input
          className="pl-input"
          value={text}
          maxLength={REMEMBER_MAX}
          placeholder="Something to remember…"
          aria-label="Something to remember"
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" className="nt-btn pl-small" data-primary disabled={!text.trim()}>
          + Add
        </button>
      </form>
      {error && <p className="nb-error" role="alert">Couldn&apos;t save. Try again.</p>}

      {loaded && items.length === 0 && (
        <p className="pl-empty">
          Nothing here yet. Write things to remember here or in the evening review, and pin the important ones.
        </p>
      )}
      <ul className="rm-list">
        {items.map((it) => (
          <li key={it.id} className="rm-item" data-pinned={it.pinned || undefined}>
            <button
              type="button"
              className="pl-icon rm-pin"
              aria-pressed={it.pinned}
              aria-label={it.pinned ? "Unpin" : "Pin as important"}
              title={it.pinned ? "Unpin" : "Pin as important"}
              onClick={() => pin(it.id, !it.pinned)}
            >
              <Pin {...ICON} />
            </button>
            <span className="rm-text">
              {it.text}
              <small className="rm-date">
                {dayLabel(it.date, { weekday: "short", day: "numeric", month: "short" })}
              </small>
            </span>
            <button
              type="button"
              className="pl-icon"
              aria-label="Delete"
              title="Delete"
              onClick={() => remove(it.id)}
            >
              <Trash2 {...ICON} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
