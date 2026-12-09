/** Pixel-friendly colours handed out to new topics in turn (stored on the topic). */
export const TOPIC_COLORS = [
  "#e4572e",
  "#f2c94c",
  "#7ec850",
  "#4fb0c6",
  "#6c8cff",
  "#b57edc",
  "#f08cae",
  "#e8943a",
];
export const NO_TOPIC_COLOR = "#8a9099";
export const NO_TOPIC_LABEL = "No topic";
export const TOPIC_NAME_MAX = 40;

export const isHexColor = (v: unknown): v is string =>
  typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

/** Collapse whitespace; "" when the name is unusable. */
export const cleanTopicName = (v: unknown) =>
  typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
