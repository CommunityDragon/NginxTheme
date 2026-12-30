// nginx's dates and sizes in the UI language: CD.formatDate and CD.formatSize.
import { lang } from "./locale";
import { t } from "./text";

/** nginx's date: "2026-Nov-18 07:24", in UTC */
const NGINX_DATE = /^(\d{4})-(\w{3})-(\d\d) (\d\d):(\d\d)$/;
const MONTHS = "JanFebMarAprMayJunJulAugSepOctNovDec";
const MINUTE = 6e4;
const HOUR = 36e5;
const DAY = 864e5;

// formatters made once, on first use. One per row cost ~0.25 ms each
let relativeFormat: Intl.RelativeTimeFormat | undefined;
let fullDateFormat: Intl.DateTimeFormat | undefined;
/** this year's day format, then other years' */
const dayFormats: Intl.DateTimeFormat[] = [];
let decimalSign: string | undefined;

/** CD.formatDate: nginx's "2026-Nov-18 07:24" (UTC) as "3 hours ago" within a day, "25 Jul"
 *  this year, "11 Jan 2025" before that; with `full`, the date and time in UTC (titles) */
export function formatDate(text: string, full?: 1) {
  const match = NGINX_DATE.exec(text);
  if (!match) {
    return text;
  }
  const year = Number(match[1]);
  const month = MONTHS.indexOf(match[2]) / 3;
  const time = Date.UTC(year, month, Number(match[3]), Number(match[4]), Number(match[5]));
  if (full) {
    return fullDate(time);
  }
  const ago = Date.now() - time;
  if (ago >= 0 && ago < DAY) {
    return timeAgo(ago);
  }
  return dayDate(time, year);
}

/** the date and time in UTC; Intl places the zone ("UTC") where the language puts it */
function fullDate(time: number): string {
  fullDateFormat ??= new Intl.DateTimeFormat(dateLocale(), {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  });
  return shortSeptember(fullDateFormat.format(time));
}

/** "3 hours ago", "12 minutes ago" (at least 1) */
function timeAgo(ago: number): string {
  relativeFormat ??= new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
  const hours = Math.floor(ago / HOUR);
  if (hours > 0) {
    return relativeFormat.format(-hours, "hour");
  }
  return relativeFormat.format(-Math.max(1, Math.floor(ago / MINUTE)), "minute");
}

/** "25 Jul" this year, "11 Jan 2025" before that: the day in UTC, as the title's */
function dayDate(time: number, year: number): string {
  const isOtherYear = year !== new Date().getUTCFullYear();
  const slot = isOtherYear ? 1 : 0;
  dayFormats[slot] ??= new Intl.DateTimeFormat(dateLocale(), {
    day: "numeric",
    month: "short",
    year: isOtherYear ? "numeric" : undefined,
    timeZone: "UTC",
  });
  return shortSeptember(dayFormats[slot].format(time));
}

/** "25 Jul" rather than the US "Jul 25" for English, in titles as in the column */
function dateLocale() {
  return lang === "en" ? "en-GB" : lang;
}

/** en-GB's September is "Sept", one letter longer than every other month */
function shortSeptember(date: string) {
  return date.replace(/\bSept\b(?!\.)/, "Sep");
}

/** CD.formatSize: nginx's size text ("602.3 KiB") in the UI language: its decimal sign, unit names
 *  from list.units */
export function formatSize(text: string) {
  const match = /^([\d.]+) (\w+)$/.exec(text);
  if (!match) {
    return text;
  }
  decimalSign ??= (1.5).toLocaleString(lang)[1];
  return `${match[1].replace(".", decimalSign)} ${t(`list.units.${match[2]}`, match[2])}`;
}
