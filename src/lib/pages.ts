/** Optional add-ons a signed-in user can switch on from the "+" menu. Shared by the browser and the API. */
type AddOn = {
  id: string;
  label: string;
  blurb: string;
  /** a nav link and page; add-ons without one live inside another page */
  href?: string;
};

export const PAGES = [
  {
    id: "timetable",
    label: "Timetable",
    blurb: "A weekly timetable view inside Tasks.",
  },
  {
    id: "notes",
    label: "Notes",
    blurb: "Write down what you did and what you noticed each day.",
    href: "/notes",
  },
] as const satisfies readonly AddOn[];

/** What the "+" menu lists: add-ons with their own page. The timetable is added from the Tasks view's toggle instead (Notes can be too). */
export const MENU_PAGES = PAGES.filter((p) => "href" in p);

export type PageId = (typeof PAGES)[number]["id"];

export const isPageId = (v: unknown): v is PageId =>
  PAGES.some((p) => p.id === v);
