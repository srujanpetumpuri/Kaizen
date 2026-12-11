/** Shared by the browser and the API, so keep it free of server imports. */
export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const DAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;
export const TITLE_MAX = 80;

export type Block = {
  id: string;
  weekday: number; // 0 = Monday
  startTime: string; // "HH:MM"
  endTime: string;
  title: string;
};
export type BlockInput = Omit<Block, "id">;

export const isHHMM = (v: unknown): v is string =>
  typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

export const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

/** Checks a whole block; returns the problem in words, or null when it is fine. */
export function blockProblem(b: Partial<BlockInput>): string | null {
  const title = typeof b.title === "string" ? b.title.trim() : "";
  if (!title || title.length > TITLE_MAX)
    return `title must be 1-${TITLE_MAX} characters`;
  if (!Number.isInteger(b.weekday) || b.weekday! < 0 || b.weekday! > 6)
    return "weekday must be 0 (Monday) to 6 (Sunday)";
  if (!isHHMM(b.startTime) || !isHHMM(b.endTime))
    return "startTime and endTime must be HH:MM (24h)";
  if (toMin(b.endTime) <= toMin(b.startTime))
    return "endTime must be after startTime";
  return null;
}

/** True when two blocks share some time on the same weekday. */
export const overlaps = (a: BlockInput, b: BlockInput) =>
  a.weekday === b.weekday &&
  toMin(a.startTime) < toMin(b.endTime) &&
  toMin(a.endTime) > toMin(b.startTime);
