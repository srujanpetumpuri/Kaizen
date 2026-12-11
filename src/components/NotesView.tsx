"use client";
import "./notes.css";
import { useState, type KeyboardEvent, type MouseEvent } from "react";
import { NoteDialog } from "./NoteDialog";
import { useNotes } from "@/hooks/useNotes";
import { addDays, dayLabel } from "@/lib/dates";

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
  // scrolling or selecting text in the note must not open the pop-up
  const click = (e: MouseEvent<HTMLElement>) => {
    if (window.getSelection()?.toString()) return;
    const t = e.target as HTMLElement;
    const box = t.closest<HTMLElement>(".nb-text");
    if (box && e.nativeEvent.offsetX > box.clientWidth) return; // the scrollbar
    onOpen();
  };
  const key = (e: KeyboardEvent<HTMLElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onOpen();
    }
  };
  return (
    <div
      role="button"
      tabIndex={0}
      className="nb-card"
      data-today={isToday || undefined}
      data-compact={compact || undefined}
      onClick={click}
      onKeyDown={key}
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
    </div>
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
