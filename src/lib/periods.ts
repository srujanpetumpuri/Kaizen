export const WEEK_STARTS_ON = 1; // 0 = Sunday, 1 = Monday

/** week goals must start on WEEK_STARTS_ON, month goals on the 1st */
export function isValidPeriodStart(period: "week" | "month", date: string) {
  const d = new Date(`${date}T00:00:00Z`);
  return period === "month"
    ? d.getUTCDate() === 1
    : d.getUTCDay() === WEEK_STARTS_ON;
}
