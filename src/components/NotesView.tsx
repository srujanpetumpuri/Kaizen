"use client";
import "./notes.css";
import { useState } from "react";
import { NoteDialog } from "./NoteDialog";
import { useNotes } from "@/hooks/useNotes";
import { addDays, dayLabel, today } from "@/lib/dates";

/** One day's note as a card: the text, or an invitation to write it. Click to open the pop-up. */
function NoteCard({
  date,
  text,
  isToday,
  compact,
  onOpen,
}: {
  date: string;
  text: string | undefined;
  isToday: boolean;
  compact?: boolean;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      className="nb-card"
      data-today={isToday || undefined}
      data-compact={compact || undefined}
      onClick={onOpen}
      aria-label={`${text ? "Edit" : "Write"} the note for ${dayLabel(date, { weekday: "long", day: "numeric", month: "long" })}`}
    >
      <span className="nb-card-head">
        <span className="nb-day">
          {compact ? (
            <>
              {dayLabel(date, { weekday: "short" })} <b>{dayLabel(date, { day: "numeric" })}</b>
            </>
          ) : (
            dayLabel(date, { weekday: "long", day: "numeric", month: "long" })
          )}
        </span>
        <span className="nb-cta">{text ? "Edit" : "+ Write"}</span>
      </span>
      {text ? (
        <span className="nb-text">{text}</span>
      ) : (
        <span className="nb-text nb-blank">
          {compact ? "No note" : "Nothing written for this day yet."}
        </span>
      )}
    </button>
  );
}

/** The Notes mode of the planner: one card for a day, or seven for a week. */
export function NotesView({
  view,
  date,
  weekStart,
  todayStr,
}: {
  view: "day" | "week";
  date: string;
  weekStart: string;
  todayStr: string;
}) {
  const days =
    view === "day"
      ? [date]
      : Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const { byDate, save } = useNotes(true, days[0], days[days.length - 1]);
  const [open, setOpen] = useState<string | null>(null);

  return (
    <div className="nb-view">
      <div className={view === "week" ? "nb-week" : undefined}>
        {days.map((d) => (
          <NoteCard
            key={d}
            date={d}
            text={byDate[d]}
            isToday={d === todayStr}
            compact={view === "week"}
            onOpen={() => setOpen(d)}
          />
        ))}
      </div>

      {open && (
        <NoteDialog
          key={open}
          date={open}
          initial={byDate[open] ?? ""}
          isToday={open === todayStr}
          onSave={(content) => save(open, content)}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}

/** The /notes page: every note, newest first. */
export function NotesArchive() {
  const { notes, byDate, save } = useNotes(true);
  const [open, setOpen] = useState<string | null>(null);
  // only read inside event handlers, so server and browser render the same
  const todayNow = () => today();

  return (
    <div className="pl-panel">
      <div className="pl-top">
        <h2 className="pl-heading">Notes</h2>
        <button
          type="button"
          className="nt-btn pl-small"
          data-primary
          onClick={() => setOpen(todayNow())}
        >
          + Today&apos;s note
        </button>
      </div>

      {notes.length === 0 ? (
        <p className="pl-empty">
          No notes yet. Write one for today, or open Notes from the Tasks view
          to write one for any day.
        </p>
      ) : (
        <div className="nb-list">
          {notes.map((n) => (
            <NoteCard
              key={n.date}
              date={n.date}
              text={n.content}
              isToday={false}
              onOpen={() => setOpen(n.date)}
            />
          ))}
        </div>
      )}

      {open && (
        <NoteDialog
          key={open}
          date={open}
          initial={byDate[open] ?? ""}
          isToday={open === todayNow()}
          onSave={(content) => save(open, content)}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}
