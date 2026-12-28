// Home's games and its words for dates, durations and sizes, in the UI language
import GAMES from "virtual:cd-games-land";
import { t } from "../../../api";
import { doc } from "./page";

/** the "± n days" form only in a language that has it: one that has "expected {d}" but not yet that
 *  form keeps its own sentence, rather than mixing in the English one (A2-n6) */
export const hasPlusMinus = () => {
  const dictionary = window.CD.dictionary;
  if (!dictionary?.["land.npExp"]) {
    return true;
  }
  const plusMinus = dictionary["land.npExpPm"];
  return plusMinus !== undefined && plusMinus !== "";
};

/** a game's accent colour as a link's --gc; its names come from games.<game> and
 *  games.<game>Short */
export const gameColor = (game: string) => `--gc:${GAMES[game].color}`;

/** a game's badge, from the game picker */
export const gameBadge = (game: string) =>
  doc.querySelector<HTMLImageElement>(`#gpop [data-g="${game}"] img`)?.src;

/** a game's art, from its game tile */
export const gameArt = (game: string) =>
  doc.querySelector<HTMLImageElement>(`.gamerow a[href^="${window.CD.base}/${game}/"] .ga`)?.src;

/** a game's name */
export const gameName = (game: string) => t(`games.${game}`);
/** a game's short name */
export const shortGameName = (game: string) => t(`games.${game}Short`);

/** a day in milliseconds */
export const DAY_MS = 864e5;
/** an hour in milliseconds */
export const HOUR_MS = 36e5;

type DateOptions = Intl.DateTimeFormatOptions;
/** "18 Nov" */
export const SHORT_DATE: DateOptions = { day: "numeric", month: "short" };
/** "Tue, 18 Nov" */
export const WEEKDAY_DATE: DateOptions = { weekday: "short", day: "numeric", month: "short" };
/** the locale for a UI language: English dates read day first (en-GB) */
export const localeOf = (lang: string) => (lang === "en" ? "en-GB" : lang);

/** a time as a date, without the year in this one; en-GB's September is "Sept", one letter longer
 *  than every other month */
export const date = (time: number, lang: string, options?: DateOptions) =>
  new Date(time)
    .toLocaleDateString(
      localeOf(lang),
      options ||
        (new Date(time).getFullYear() === new Date().getFullYear()
          ? SHORT_DATE
          : { ...SHORT_DATE, year: "numeric" }),
    )
    .replace(/\bSept\b(?!\.)/, "Sep");

/** a time as hours and minutes */
export const clock = (time: number, lang: string) =>
  new Date(time).toLocaleTimeString(localeOf(lang), {
    hour: "2-digit",
    minute: "2-digit",
  });

/** "12 minutes ago", "3 hours ago", "yesterday", "5 days ago", then "4 Nov" */
export function ago(time: number, lang: string) {
  const age = Date.now() - time;
  const relative = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
  if (age < 36e5) {
    return relative.format(-Math.max(1, Math.round(age / 6e4)), "minute");
  }
  if (age < DAY_MS) {
    return relative.format(-Math.round(age / 36e5), "hour");
  }
  if (age < 14 * DAY_MS) {
    return relative.format(-Math.max(1, Math.round(age / DAY_MS)), "day");
  }
  return date(time, lang);
}

/** a number in the UI language, at most `digits` decimals */
export const formatNumber = (value: number, lang: string, digits = 0) =>
  value.toLocaleString(lang, { maximumFractionDigits: digits });

/** how unitFormat writes its unit, and at most how many decimals */
interface UnitOptions {
  display?: "long" | "short" | "narrow";
  digits?: number;
}

/** durations and sizes in the UI language, plural and word order included: "3 days", "3 Tage",
 *  "3 jours", "3일", "3天"; narrow for the countdown ("3d", "3 T.", "3j") */
export const unitFormat = (
  unitName: string,
  lang: string,
  { display = "long", digits = 0 }: UnitOptions = {},
) =>
  new Intl.NumberFormat(lang, {
    style: "unit",
    unit: unitName,
    unitDisplay: display,
    maximumFractionDigits: digits,
  });

/** a number of days; number and unit never split across lines ("~14 / Tage"), nor "±" from its
 *  figure */
export const days = (count: number, lang: string) =>
  unitFormat("day", lang, { digits: count < 10 ? 1 : 0 })
    .format(count)
    .replace(/ /g, " ");

/** "±" kept with its figure */
export const keepPlusMinus = (text: string) => text.replace("± ", "± ");

/** a time span in days, or hours under a day */
export const span = (dayCount: number, lang: string) =>
  dayCount >= 1
    ? days(dayCount, lang)
    : unitFormat("hour", lang).format(Math.max(1, Math.round(dayCount * 24)));

/** "12 minutes ago", "3 hours ago", "Yesterday", then "18 Nov" ("11 Jan 2025" in another year) */
export function when(time: number, lang: string): string {
  const ago = Date.now() - time;
  const relative = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
  if (ago < 36e5) {
    return relative.format(-Math.max(1, Math.round(ago / 6e4)), "minute");
  }
  if (ago < 864e5) {
    return relative.format(-Math.round(ago / 36e5), "hour");
  }
  if (ago < 2 * 864e5) {
    return relative.format(-1, "day");
  }
  const options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
  if (new Date(time).getFullYear() !== new Date().getFullYear()) {
    options.year = "numeric";
  }
  // en-GB's September is "Sept", one letter longer than every other month
  return new Date(time)
    .toLocaleDateString(lang === "en" ? "en-GB" : lang, options)
    .replace(/\bSept\b(?!\.)/, "Sep");
}

/** the text with its first letter in capitals */
export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
