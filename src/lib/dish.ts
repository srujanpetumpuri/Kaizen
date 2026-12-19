/** Shared by the browser and the API, so keep it free of server imports. */
export const NAME_MAX = 80;
export const TEXT_MAX = 1000;
export const NOTE_MAX = 500;
export const MINUTES_MAX = 24 * 60;

export type DishNote = { id: string; text: string; createdAt: string };
export type Dish = {
  id: string;
  name: string;
  ingredients: string | null;
  minutes: number | null; // time taken, in minutes
  notes: DishNote[]; // oldest first
};
export type DishInput = Pick<
  Dish,
  "name" | "ingredients" | "minutes"
>;

export const sameName = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

const okMinutes = (v: unknown) =>
  v === null ||
  (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= MINUTES_MAX);

/** Checks a dish; returns the problem in words, or null when it is fine. */
export function dishProblem(b: Partial<DishInput>): string | null {
  const name = typeof b.name === "string" ? b.name.trim() : "";
  if (!name || name.length > NAME_MAX)
    return `name must be 1-${NAME_MAX} characters`;
  if (
    b.ingredients !== null &&
    b.ingredients !== undefined &&
    (typeof b.ingredients !== "string" || b.ingredients.length > TEXT_MAX)
  )
    return `ingredients can be up to ${TEXT_MAX} characters`;
  if (!okMinutes(b.minutes ?? null))
    return `minutes must be a whole number from 0 to ${MINUTES_MAX}`;
  return null;
}

export function noteProblem(text: unknown): string | null {
  const t = typeof text === "string" ? text.trim() : "";
  return !t || t.length > NOTE_MAX ? `a note must be 1-${NOTE_MAX} characters` : null;
}
