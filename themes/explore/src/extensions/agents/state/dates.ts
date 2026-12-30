// Days as the visitor's language writes them. The game's files have them in UTC.
import type { Dates } from "./files.ts";

const DAY = { dateStyle: "medium", timeZone: "UTC" } as const;
const MONTH = { month: "short", year: "numeric", timeZone: "UTC" } as const;

const rangeOf = ({ start, end }: Dates, parts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(window.CD.lang, parts).formatRange(new Date(start), new Date(end));

/** "Oct 14, 2026 – Jan 6, 2027" */
export const daysText = (dates: Dates) => rangeOf(dates, DAY);

/** "Oct 2026 – Jan 2027", where there is less room */
export const monthsText = (dates: Dates) => rangeOf(dates, MONTH);

/** "Oct 2026" */
export const monthText = ({ start }: Dates) =>
  new Intl.DateTimeFormat(window.CD.lang, MONTH).format(new Date(start));
