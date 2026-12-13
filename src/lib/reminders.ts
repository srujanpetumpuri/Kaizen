/** Shared by the browser and the API, so keep it free of server imports. */
export type Reminders = {
  eveningOn: boolean;
  eveningTime: string; // "HH:MM" (24h), local time
  morningOn: boolean;
  morningTime: string;
};

export const DEFAULT_REMINDERS: Reminders = {
  eveningOn: true,
  eveningTime: "21:00",
  morningOn: true,
  morningTime: "06:30",
};

export const isHHMM = (v: unknown): v is string =>
  typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

export const minutesOf = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

/** The morning brief has to come before the evening review of the same day. */
export const orderOk = (r: Pick<Reminders, "eveningTime" | "morningTime">) =>
  minutesOf(r.morningTime) < minutesOf(r.eveningTime);

export type ReviewKind = "evening" | "morning";
export const isKind = (v: unknown): v is ReviewKind =>
  v === "evening" || v === "morning";

export const REMEMBER_MAX = 500;
export const CARRY_MAX = 300;

export type RememberItem = {
  id: string;
  text: string;
  pinned: boolean;
  date: string; // the day it was written, "YYYY-MM-DD"
};
