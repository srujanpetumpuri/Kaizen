"use client";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { X } from "lucide-react";
import type { DishStore } from "@/hooks/useDishes";
import {
  MINUTES_MAX,
  NAME_MAX,
  NOTE_MAX,
  TEXT_MAX,
  sameName,
  type Dish,
  type DishInput,
} from "@/lib/dish";
import { PLANS } from "@/lib/plan";

const toNum = (s: string) => (s.trim() === "" ? null : Number(s));
const okMinutes = (v: number | null) =>
  v === null || (Number.isInteger(v) && v >= 0 && v <= MINUTES_MAX);

// compact, so a card stays small: 45m, 1h, 1h 20m
export const minutesText = (m: number) =>
  m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}` : `${m}m`;

/** "19 Dec, 6:38 pm": when a note was written. */
const fmtWhen = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

/** Opens a native <dialog> as soon as it mounts; Esc and the backdrop come for free. */
function useShowModal(ref: RefObject<HTMLDialogElement | null>) {
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, [ref]);
}

/** Where a dish card was opened from: a square of the food week. Save puts the dish there. */
export type SlotCtx = {
  label: string; // "Monday · Lunch"
  hasItem: boolean; // the square already holds a dish
  save: (dishName: string) => Promise<boolean>;
  clear: () => void;
};

/**
 * One dish, in one card: its name, ingredients, how long it takes and took last time, and a log of
 * notes, each with the moment it was written. Opened from a square of the food week (`slot`), typing
 * a saved name picks that dish and Save puts it in the square; opened from the dishes list, it edits
 * (or creates) a dish. onClosed(true) tells the caller that a new dish was made here.
 */
export function DishCard({
  dish: initial,
  seed,
  slot,
  store,
  onRenamed,
  onClosed,
}: {
  dish: Dish | null;
  /** what an older version of a square held, used when no saved dish has its name */
  seed?: { name: string } & Pick<DishInput, "ingredients" | "minutes">;
  slot?: SlotCtx;
  store: DishStore;
  onRenamed: () => void;
  onClosed: (created: boolean) => void;
}) {
  const created = useRef(false);
  const ref = useRef<HTMLDialogElement>(null);
  useShowModal(ref);
  const close = () => ref.current?.close();
  const [id, setId] = useState<string | null>(initial?.id ?? null);
  const [loaded, setLoaded] = useState<string | null>(initial?.id ?? null);
  const [name, setName] = useState(initial?.name ?? seed?.name ?? "");
  const [ingredients, setIngredients] = useState(
    initial?.ingredients ?? seed?.ingredients ?? "",
  );
  const [minutes, setMinutes] = useState(
    (initial?.minutes ?? seed?.minutes)?.toString() ?? "",
  );
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // The dish this card is about. In a square the name picks it (a saved name = that dish, anything
  // else = a new dish); from the list it is the one that was opened, and its name can be changed.
  const byName = (v: string) =>
    v.trim() ? store.dishes.find((d) => sameName(d.name, v)) : undefined;
  const dish = slot ? byName(name) : store.dishes.find((d) => d.id === id);

  function onName(v: string) {
    setName(v);
    if (!slot) return;
    const m = byName(v);
    if (m && m.id !== loaded) {
      // a saved dish was picked: its details fill the card
      setLoaded(m.id);
      setIngredients(m.ingredients ?? "");
      setMinutes(m.minutes?.toString() ?? "");
    } else if (!m) setLoaded(null);
  }

  /** The fields as a dish, or null (with the problem shown) when something is off. */
  function read() {
    const n = name.trim();
    const mins = toNum(minutes);
    if (!n) return void setError("Give the dish a name.");
    if (!slot && store.dishes.some((d) => d.id !== id && sameName(d.name, n)))
      return void setError("You already have a dish with that name.");
    if (!okMinutes(mins))
      return void setError("Minutes must be a whole number.");
    return {
      name: dish && slot ? dish.name : n,
      ingredients: ingredients.trim() || null,
      minutes: mins,
    };
  }

  /** The saved dish; makes it first when this is a new one (a note needs a dish to live on). */
  async function ensure() {
    if (dish) return dish;
    const input = read();
    if (!input) return null;
    const made = await store.create(input);
    if (!made) {
      setError("Couldn't save. Try again.");
      return null;
    }
    created.current = true;
    setId(made.id);
    return made;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const input = read();
    if (!input) return;
    setBusy(true);
    let d = dish ?? null;
    if (!d) {
      d = await store.create(input);
      if (d) created.current = true;
    } else if (await store.update(d.id, input)) {
      if (input.name !== d.name) onRenamed();
    } else d = null;
    if (!d) {
      setBusy(false);
      return setError("Couldn't save. Try again.");
    }
    if (slot && !(await slot.save(d.name))) {
      setBusy(false);
      return setError("Couldn't save. Try again.");
    }
    close();
  }

  async function addNote() {
    const text = note.trim();
    if (!text) return;
    setError(null);
    const d = await ensure();
    if (!d) return;
    if (await store.addNote(d.id, text)) setNote("");
    else setError("Couldn't save the note. Try again.");
  }
  const noteKey = (e: KeyboardEvent) => {
    if (e.key !== "Enter") return;
    e.preventDefault(); // Enter adds the note; it does not save the whole card
    void addNote();
  };

  const notes = dish ? [...dish.notes].reverse() : [];

  return (
    <dialog
      ref={ref}
      className="tt-dialog pn-dialog"
      aria-labelledby="dc-title"
      onClose={() => onClosed(created.current)}
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      <form className="tt-form" onSubmit={submit}>
        <h2 id="dc-title" className="pl-heading">
          {slot ? slot.label : dish ? "Dish" : "New dish"}
        </h2>
        <label className="tt-field">
          <span className="tt-label">{slot ? "What to cook" : "Name"}</span>
          <input
            className="pl-input"
            list={slot ? "pn-dish-names" : undefined}
            value={name}
            maxLength={NAME_MAX}
            placeholder={PLANS.food.titlePlaceholder}
            onChange={(e) => onName(e.target.value)}
            autoFocus={!dish}
          />
          {slot && (
            <datalist id="pn-dish-names">
              {store.dishes.map((d) => (
                <option key={d.id} value={d.name} />
              ))}
            </datalist>
          )}
          {slot && name.trim() && (
            <span className="tt-hint pn-hint">
              {dish
                ? "Saved dish: its details are filled in."
                : "New dish: it is saved to your dishes."}
            </span>
          )}
        </label>
        <label className="tt-field">
          <span className="tt-label">Ingredients</span>
          <textarea
            className="pl-input pn-text"
            rows={3}
            value={ingredients}
            maxLength={TEXT_MAX}
            placeholder={PLANS.food.detailsPlaceholder}
            onChange={(e) => setIngredients(e.target.value)}
          />
        </label>
        <label className="tt-field pn-time">
          <span className="tt-label">Time taken (min)</span>
          <input
            className="pl-num"
            type="number"
            inputMode="numeric"
            min={0}
            max={MINUTES_MAX}
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
          />
        </label>

        <div className="tt-field">
          <span className="tt-label">Notes</span>
          <div className="pn-addnote">
            <input
              className="pl-input"
              value={note}
              maxLength={NOTE_MAX}
              placeholder="Write a note, press Enter"
              aria-label="New note"
              onChange={(e) => setNote(e.target.value)}
              onKeyDown={noteKey}
            />
            <button
              type="button"
              className="nt-btn pl-small"
              disabled={!note.trim()}
              onClick={() => void addNote()}
            >
              Add
            </button>
          </div>
          {notes.length > 0 && (
            <ul className="pn-notes">
              {notes.map((n) => (
                <li key={n.id} className="pn-notes-item">
                  <span className="pn-notes-text">{n.text}</span>
                  <span className="pn-when">{fmtWhen(n.createdAt)}</span>
                  <button
                    type="button"
                    className="pn-x"
                    aria-label="Delete this note"
                    title="Delete this note"
                    onClick={() => dish && void store.removeNote(dish.id, n.id)}
                  >
                    <X size={13} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {error && (
          <p className="tt-error" role="alert">
            {error}
          </p>
        )}
        <div className="tt-actions">
          {slot
            ? slot.hasItem && (
                <button
                  type="button"
                  className="nt-btn pl-small tt-delete"
                  title="Take this dish out of the square (it stays in your dishes)"
                  onClick={() => {
                    slot.clear();
                    close();
                  }}
                >
                  Clear
                </button>
              )
            : dish && (
                <button
                  type="button"
                  className="nt-btn pl-small tt-delete"
                  onClick={async () => {
                    if (!window.confirm(`Delete "${dish.name}" and its notes?`)) return;
                    if (await store.remove(dish.id)) close();
                  }}
                >
                  Delete
                </button>
              )}
          <button type="button" className="nt-btn pl-small" onClick={close}>
            {slot ? "Cancel" : "Close"}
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

/** Every dish saved so far. Click one to open its card. */
export function DishList({
  store,
  onOpen,
  onNew,
  onClose,
}: {
  store: DishStore;
  onOpen: (d: Dish) => void;
  onNew: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useShowModal(ref);
  const close = () => ref.current?.close();
  const [q, setQ] = useState("");
  const shown = store.dishes.filter((d) =>
    d.name.toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <dialog
      ref={ref}
      className="tt-dialog pn-dialog"
      aria-labelledby="dl-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      <div className="tt-form">
        <div className="pn-listhead">
          <h2 id="dl-title" className="pl-heading">
            Your dishes ({store.dishes.length})
          </h2>
          <button type="button" className="nt-btn pl-small" data-primary onClick={onNew}>
            + New dish
          </button>
        </div>
        {store.dishes.length > 6 && (
          <input
            className="pl-input"
            value={q}
            placeholder="Search dishes"
            aria-label="Search dishes"
            onChange={(e) => setQ(e.target.value)}
          />
        )}
        {store.dishes.length === 0 ? (
          <p className="tt-hint">No dishes yet. Add one, or plan one in the Food week.</p>
        ) : (
          <ul className="pn-dishes">
            {shown.map((d) => (
              <li key={d.id}>
                <button type="button" className="pn-dish" onClick={() => onOpen(d)}>
                  <span className="pn-dish-name">{d.name}</span>
                  <span className="pn-dish-meta">
                    {[
                      d.minutes !== null && minutesText(d.minutes),
                      d.notes.length > 0 &&
                        `${d.notes.length} note${d.notes.length === 1 ? "" : "s"}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  {d.ingredients && (
                    <span className="pn-dish-ing">{d.ingredients}</span>
                  )}
                </button>
              </li>
            ))}
            {shown.length === 0 && <li className="tt-hint">Nothing matches.</li>}
          </ul>
        )}
        <div className="tt-actions">
          <button type="button" className="nt-btn pl-small" onClick={close}>
            Close
          </button>
        </div>
      </div>
    </dialog>
  );
}
