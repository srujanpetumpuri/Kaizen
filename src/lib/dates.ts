// All dates are local "YYYY-MM-DD" strings (what the API stores). Weeks start on Monday.
const pad = (n: number) => String(n).padStart(2, "0");

export const toStr = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromStr = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const today = () => toStr(new Date());

export const addDays = (s: string, n: number) => {
  const d = fromStr(s);
  d.setDate(d.getDate() + n);
  return toStr(d);
};
export const addMonths = (s: string, n: number) => {
  const d = fromStr(`${s.slice(0, 8)}01`);
  d.setMonth(d.getMonth() + n);
  return toStr(d);
};
export const startOfWeek = (s: string) =>
  addDays(s, -((fromStr(s).getDay() + 6) % 7));
export const startOfMonth = (s: string) => `${s.slice(0, 8)}01`;
export const monthGridStart = (s: string) => startOfWeek(startOfMonth(s));

export const dayLabel = (s: string, opts: Intl.DateTimeFormatOptions) =>
  fromStr(s).toLocaleDateString("en-GB", opts);

/** 1 -> "1st", 2 -> "2nd", 11 -> "11th", 23 -> "23rd" */
export const ordinal = (n: number) =>
  n % 100 >= 11 && n % 100 <= 13
    ? `${n}th`
    : `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;

/** "Thu 3rd Dec" */
export const shortDayTitle = (s: string) => {
  const d = fromStr(s);
  const wd = d.toLocaleDateString("en-US", { weekday: "short" });
  const mo = d.toLocaleDateString("en-US", { month: "short" });
  return `${wd} ${ordinal(d.getDate())} ${mo}`;
};

/** local-day bounds as ISO timestamps, for the sessions stats query */
export const dayStartISO = (s: string) => fromStr(s).toISOString();
export const dayEndISO = (s: string) => {
  const d = fromStr(s);
  d.setHours(23, 59, 59, 999);
  return d.toISOString();
};

/** "16:00" -> "4:00 PM" */
export const fmtTime = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? "AM" : "PM"}`;
};
