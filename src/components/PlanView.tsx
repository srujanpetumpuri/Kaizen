"use client";
import { Loader } from "@/components/Loader";
import "./plan.css";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type FormEvent,
} from "react";
import { Trash2 } from "lucide-react";
import { usePlan } from "@/hooks/usePlan";
import { useDishes } from "@/hooks/useDishes";
import { sameName, type Dish } from "@/lib/dish";
import { DishCard, DishList, minutesText } from "./DishDialogs";
import { DAYS, DAY_NAMES } from "@/lib/timetable";
import {
  PLANS,
  TEXT_MAX,
  TITLE_MAX,
  type PlanInput,
  type PlanItem,
  type PlanKind,
} from "@/lib/plan";

type Cell = { weekday: number; slot: string };


function PlanEditor({
  kind,
  cell,
  item,
  onSave,
  onDelete,
  onClose,
}: {
  kind: PlanKind;
  cell: Cell;
  item: PlanItem | undefined;
  onSave: (input: PlanInput) => Promise<boolean>;
  onDelete: () => void;
  onClose: () => void;
}) {
  const plan = PLANS[kind];
  const ref = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState(item?.title ?? "");
  const [details, setDetails] = useState(item?.details ?? "");
  const [notes, setNotes] = useState(item?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const slotLabel = plan.slots.find((s) => s.id === cell.slot)?.label;

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  const close = () => ref.current?.close();

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return setError(`Fill in "${plan.titleLabel}".`);
    setBusy(true);
    setError(null);
    const ok = await onSave({
      kind,
      weekday: cell.weekday,
      slot: cell.slot,
      title: title.trim(),
      details: details.trim() || null,
      minutes: null,
      notes: notes.trim() || null,
    });
    if (ok) close();
    else {
      setBusy(false);
      setError("Couldn't save. Try again.");
    }
  }

  return (
    <dialog
      ref={ref}
      className="tt-dialog pn-dialog"
      aria-labelledby="pn-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      <form className="tt-form" onSubmit={submit}>
        <h2 id="pn-title" className="pl-heading">
          {DAY_NAMES[cell.weekday]} · {slotLabel}
        </h2>
        <label className="tt-field">
          <span className="tt-label">{plan.titleLabel}</span>
          <input
            className="pl-input"
            value={title}
            maxLength={TITLE_MAX}
            placeholder={plan.titlePlaceholder}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
          />
        </label>
        <label className="tt-field">
          <span className="tt-label">{plan.detailsLabel}</span>
          <textarea
            className="pl-input pn-text"
            rows={3}
            value={details}
            maxLength={TEXT_MAX}
            placeholder={plan.detailsPlaceholder}
            onChange={(e) => setDetails(e.target.value)}
          />
        </label>
        <label className="tt-field">
          <span className="tt-label">Notes</span>
          <textarea
            className="pl-input pn-text"
            rows={2}
            value={notes}
            maxLength={TEXT_MAX}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>
        {error && (
          <p className="tt-error" role="alert">
            {error}
          </p>
        )}
        <div className="tt-actions">
          {item && (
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

/**
 * A simple repeating weekly plan (workouts or food): a slot per row, a day per column,
 * no times. Click a square to fill it in, or to edit it. Like the timetable it repeats every week.
 */
export function PlanView({
  kind,
  weekday,
}: {
  kind: PlanKind;
  weekday?: number;
}) {
  const plan = PLANS[kind];
  const { items, loading, save, remove, reload } = usePlan(kind);
  // the saved dishes: only food has them
  const store = useDishes(kind === "food");
  const [listOpen, setListOpen] = useState(false);
  // the dish card that is open: null = closed, { dish: null } = a new dish
  const [card, setCard] = useState<{ dish: Dish | null } | null>(null);
  const single = weekday !== undefined;
  const shown = single ? [weekday] : DAYS.map((_, i) => i);
  const [editing, setEditing] = useState<Cell | null>(null);

  // today's column (0 = Monday); null on the server so nothing mismatches
  const todayWd = useSyncExternalStore(
    () => () => {},
    () => (new Date().getDay() + 6) % 7,
    () => null,
  );

  /** Deletes every square of one day, after asking. */
  function clearDay(day: number) {
    const mine = items.filter((i) => i.weekday === day);
    if (!mine.length) return;
    const what = `${mine.length} ${mine.length === 1 ? "entry" : "entries"}`;
    if (!window.confirm(`Delete all ${what} on ${DAY_NAMES[day]}?`)) return;
    mine.forEach((i) => void remove(i.id));
  }

  const itemAt = (c: Cell) =>
    items.find((i) => i.weekday === c.weekday && i.slot === c.slot);
  const editingItem = editing ? itemAt(editing) : undefined;

  /** What a square shows. In the food plan that comes from the saved dish with the same name. */
  function infoFor(it: PlanItem) {
    const dish =
      kind === "food" ? store.dishes.find((d) => sameName(d.name, it.title)) : undefined;
    return dish
      ? {
          details: dish.ingredients,
          minutes: dish.minutes,
          note: dish.notes.length ? dish.notes[dish.notes.length - 1].text : null,
        }
      : {
          details: it.details,
          minutes: it.minutes,
          note: it.notes,
        };
  }

  return (
    <div
      className="pn-view"
      style={{ "--c": plan.color } as CSSProperties}
      aria-busy={loading || undefined}
    >
      {loading && <Loader />}
      <div className="pn-bar">
        <p className="tt-hint">
          <b className="pn-name">{plan.label}</b> · Click a square to plan it. It
          repeats every week.
        </p>
        {kind === "food" && (
          <div className="pn-bar-btns">
            <button
              type="button"
              className="nt-btn pl-small"
              onClick={() => setListOpen(true)}
            >
              Dishes ({store.dishes.length})
            </button>
            <button
              type="button"
              className="nt-btn pl-small"
              data-primary
              onClick={() => setCard({ dish: null })}
            >
              + New dish
            </button>
          </div>
        )}
      </div>
      <div className="tt-wrap">
        <div
          className="pn"
          data-single={single || undefined}
          style={{ "--days": shown.length } as CSSProperties}
        >
          <div className="pn-corner" />
          {shown.map((w) => (
            <div key={w} className="pn-head" data-today={w === todayWd || undefined}>
              {single ? DAY_NAMES[w] : DAYS[w]}
              {w === todayWd && <small className="tt-today">Today</small>}
              <button
                type="button"
                className="pn-clearday"
                disabled={!items.some((i) => i.weekday === w)}
                title={
                  items.some((i) => i.weekday === w)
                    ? `Delete everything on ${DAY_NAMES[w]}`
                    : "Nothing to delete"
                }
                aria-label={`Delete everything on ${DAY_NAMES[w]}`}
                onClick={() => clearDay(w)}
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
          {plan.slots.map((s) => (
            <div key={s.id} className="pn-row">
              <div className="pn-slot">{s.label}</div>
              {shown.map((w) => {
                const it = itemAt({ weekday: w, slot: s.id });
                const info = it ? infoFor(it) : null;
                return (
                  <button
                    key={w}
                    type="button"
                    className="pn-cell"
                    data-filled={it ? "" : undefined}
                    data-today={w === todayWd || undefined}
                    aria-label={`${DAY_NAMES[w]} ${s.label}: ${it ? it.title : "empty, click to plan"}`}
                    onClick={() => setEditing({ weekday: w, slot: s.id })}
                  >
                    {it && info ? (
                      <>
                        <span className="pn-title">{it.title}</span>
                        {info.details && (
                          <span className="pn-details">{info.details}</span>
                        )}
                        {info.minutes !== null && (
                          <span className="pn-meta">{minutesText(info.minutes)}</span>
                        )}
                        {info.note && <span className="pn-note">{info.note}</span>}
                      </>
                    ) : (
                      <span className="pn-add" aria-hidden>
                        +
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {editing && kind === "food" && (
        <DishCard
          key={`${editing.weekday}-${editing.slot}`}
          dish={
            editingItem
              ? (store.dishes.find((d) => sameName(d.name, editingItem.title)) ?? null)
              : null
          }
          seed={
            editingItem
              ? {
                  name: editingItem.title,
                  ingredients: editingItem.details,
                  minutes: editingItem.minutes,
                }
              : undefined
          }
          slot={{
            label: `${DAY_NAMES[editing.weekday]} · ${plan.slots.find((x) => x.id === editing.slot)?.label}`,
            hasItem: !!editingItem,
            save: (title) =>
              save({
                kind: "food",
                weekday: editing.weekday,
                slot: editing.slot,
                title,
                details: null,
                minutes: null,
                notes: null,
              }),
            clear: () => editingItem && remove(editingItem.id),
          }}
          store={store}
          onRenamed={reload}
          onClosed={() => setEditing(null)}
        />
      )}
      {editing && kind !== "food" && (
        <PlanEditor
          key={`${kind}-${editing.weekday}-${editing.slot}`}
          kind={kind}
          cell={editing}
          item={editingItem}
          onSave={save}
          onDelete={() => editingItem && remove(editingItem.id)}
          onClose={() => setEditing(null)}
        />
      )}
      {listOpen && (
        <DishList
          store={store}
          onOpen={(d) => {
            setListOpen(false);
            setCard({ dish: d });
          }}
          onNew={() => {
            setListOpen(false);
            setCard({ dish: null });
          }}
          onClose={() => setListOpen(false)}
        />
      )}
      {card && (
        <DishCard
          key={card.dish?.id ?? "new"}
          dish={card.dish}
          store={store}
          onRenamed={reload}
          // after a new dish is made, the list of all dishes pops up
          onClosed={(created) => {
            setCard(null);
            if (created) setListOpen(true);
          }}
        />
      )}
    </div>
  );
}
