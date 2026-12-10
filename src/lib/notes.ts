/** Shared by the browser and the API, so keep it free of server imports. */
export const NOTE_MAX = 5000;

export type Note = {
  date: string; // "YYYY-MM-DD"
  content: string;
};
