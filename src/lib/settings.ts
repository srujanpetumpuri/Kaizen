/** Timer durations, in minutes. Shared by the browser and the API, so keep it free of server imports. */
export type TimerSettings = {
  focus: number;
  shortBreak: number;
  longBreak: number;
};

export const DEFAULT_SETTINGS: TimerSettings = {
  focus: 25,
  shortBreak: 5,
  longBreak: 15,
};

export const MIN_MINUTES = 1;
export const MAX_MINUTES = 180;

export const isMinutes = (v: unknown): v is number =>
  Number.isInteger(v) &&
  (v as number) >= MIN_MINUTES &&
  (v as number) <= MAX_MINUTES;
