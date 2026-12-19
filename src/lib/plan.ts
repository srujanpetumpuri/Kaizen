/** Shared by the browser and the API, so keep it free of server imports. */
export type PlanKind = "workout" | "food";

export const TITLE_MAX = 80;
export const TEXT_MAX = 1000;
export const MINUTES_MAX = 24 * 60;

export type PlanSlot = { id: string; label: string };

/** What each plan is made of: its slots in a day, and how the fields are named. */
export const PLANS: Record<
  PlanKind,
  {
    label: string;
    slots: PlanSlot[];
    titleLabel: string;
    titlePlaceholder: string;
    detailsLabel: string;
    detailsPlaceholder: string;
    color: string;
  }
> = {
  workout: {
    label: "Workouts",
    slots: [
      { id: "morning", label: "Morning" },
      { id: "evening", label: "Evening" },
    ],
    titleLabel: "Muscle group",
    titlePlaceholder: "Chest + triceps",
    detailsLabel: "Exercises and reps",
    detailsPlaceholder: "Bench press 4 x 10\nIncline dumbbell press 3 x 12",
    color: "#7ec850",
  },
  food: {
    label: "Food",
    slots: [
      { id: "breakfast", label: "Breakfast" },
      { id: "lunch", label: "Lunch" },
      { id: "snack", label: "Evening snack" },
      { id: "dinner", label: "Dinner" },
    ],
    titleLabel: "What to cook",
    titlePlaceholder: "Paneer wrap",
    detailsLabel: "Ingredients",
    detailsPlaceholder: "Paneer, wraps, onion, capsicum…",
    color: "#f2994a",
  },
};

export const PLAN_KINDS = Object.keys(PLANS) as PlanKind[];

export type PlanInput = {
  kind: PlanKind;
  weekday: number; // 0 = Monday
  slot: string;
  title: string;
  details: string | null;
  minutes: number | null;
  notes: string | null;
};
export type PlanItem = PlanInput & { id: string };

export const isPlanKind = (v: unknown): v is PlanKind =>
  typeof v === "string" && (PLAN_KINDS as string[]).includes(v);

const okMinutes = (v: unknown) =>
  v === null ||
  (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= MINUTES_MAX);
const okText = (v: unknown) =>
  v === null || (typeof v === "string" && v.length <= TEXT_MAX);

/** Checks a whole entry; returns the problem in words, or null when it is fine. */
export function planProblem(b: Partial<PlanInput>): string | null {
  if (!isPlanKind(b.kind)) return "kind must be workout or food";
  if (!Number.isInteger(b.weekday) || b.weekday! < 0 || b.weekday! > 6)
    return "weekday must be 0 (Monday) to 6 (Sunday)";
  if (!PLANS[b.kind].slots.some((s) => s.id === b.slot))
    return "unknown slot for this plan";
  const title = typeof b.title === "string" ? b.title.trim() : "";
  if (!title || title.length > TITLE_MAX)
    return `title must be 1-${TITLE_MAX} characters`;
  if (!okText(b.details) || !okText(b.notes))
    return `details and notes can be up to ${TEXT_MAX} characters`;
  if (!okMinutes(b.minutes))
    return `minutes must be a whole number from 0 to ${MINUTES_MAX}`;
  return null;
}
