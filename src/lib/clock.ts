/** 83_000 ms -> "01:23". Rounds up, so the clock reads 00:01 until the very last moment. */
export const mmss = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};
