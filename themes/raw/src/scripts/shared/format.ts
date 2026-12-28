// File sizes and modification times: parsing them from nginx's listing, and formatting them for
// display.
import { isChinese, t } from "./edition.ts";
import { plural } from "./text.ts";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const BYTES_PER_UNIT: Record<string, number> = {
  B: 1,
  KiB: 1024,
  MiB: 1024 ** 2,
  GiB: 1024 ** 3,
  TiB: 1024 ** 4,
};

/** Parses a size as nginx lists it ("25.9 KiB") into bytes. Anything else (such as "-") gives 0. */
export const parseSize = (sizeText: string) => {
  const [amount, unit] = sizeText.split(" ");
  // NaN (not a size) falls through to 0.
  return Number(amount) * (BYTES_PER_UNIT[unit] || 0) || 0;
};

/**
 * Formats bytes as "25.9 KiB": binary units with one decimal, the way nginx and explore show them.
 */
export const formatSize = (bytes: number) => {
  const units = ["B", "KiB", "MiB", "GiB", "TiB"];
  let size = bytes;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < 4) {
    size /= 1024;
    unitIndex++;
  }
  return unitIndex ? `${size.toFixed(1)} ${units[unitIndex]}` : `${size} B`;
};

/** When the page code started (epoch ms). Relative times are measured from this moment. */
const MINUTE_MS = 60 * 1000;
const MINUTES_PER_DAY = 24 * 60;
const MINUTES_PER_WEEK = 7 * MINUTES_PER_DAY;
const pageLoadTime = Date.now();
const thisYear = new Date().getUTCFullYear();

/** Parses a time as nginx lists it, "2026-Jun-06 04:10" (UTC), into epoch ms. */
export function parseNginxTime(nginxTime: string) {
  return Date.UTC(
    Number(nginxTime.slice(0, 4)), // year
    MONTHS.indexOf(nginxTime.slice(5, 8)), // month
    Number(nginxTime.slice(9, 11)), // day
    Number(nginxTime.slice(12, 14)), // hours
    Number(nginxTime.slice(15, 17)), // minutes
  );
}

/** "2026-Jun-06 04:10" (UTC) -> "3 hours ago", "6 Jun" or "6 Jun 2024"; see timeAgo. */
export function nginxTimeAgo(nginxTime: string) {
  return timeAgo(parseNginxTime(nginxTime));
}

/**
 * A time as people say it: "just now", "5 min ago", "3 hours ago" and "2 days ago" within a week,
 * then the date ("6 Jun", with the year when it is not this year).
 */
export function timeAgo(epochMs: number) {
  const minutesAgo = (pageLoadTime - epochMs) / MINUTE_MS;
  if (minutesAgo >= 0 && minutesAgo < 60) {
    return minutesAgo < 1 ? t("just now") : t("{0} min ago", Math.floor(minutesAgo));
  }
  if (minutesAgo >= 0 && minutesAgo < MINUTES_PER_DAY) {
    return plural(Math.floor(minutesAgo / 60), "{0} hour ago", "{0} hours ago");
  }
  if (minutesAgo >= 0 && minutesAgo < MINUTES_PER_WEEK) {
    return plural(Math.floor(minutesAgo / MINUTES_PER_DAY), "{0} day ago", "{0} days ago");
  }

  const date = new Date(epochMs);
  const year = date.getUTCFullYear();
  if (isChinese) {
    const monthAndDay = `${date.getUTCMonth() + 1}月${date.getUTCDate()}日`;
    return year === thisYear ? monthAndDay : `${year}年${monthAndDay}`;
  }
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}${year === thisYear ? "" : ` ${year}`}`;
}
