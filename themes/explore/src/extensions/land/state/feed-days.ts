// The feed's day lines
import { t } from "../../../core/i18n";
import { DAY_MS, localeOf } from "./format";

type WeekInfo = { firstDay: number };

/** days since this week began, from the language's first weekday (1 Monday … 7 Sunday; Monday where
 *  the browser cannot tell) */
function weekDay(day: Date, lang: string) {
  let firstDay = 1;
  try {
    const locale = new Intl.Locale(localeOf(lang)) as Intl.Locale & {
      getWeekInfo?: () => WeekInfo;
      weekInfo?: WeekInfo;
    };
    firstDay = (locale.getWeekInfo?.() || locale.weekInfo)?.firstDay || 1;
  } catch {}
  return (day.getDay() - (firstDay % 7) + 7) % 7;
}

/** the day line a time falls under: "Today", "Yesterday", "This week" (the calendar week, not the
 *  last seven days: on a Friday last Saturday is not this week), then the month ("November", "March
 *  2025") */
export function dayOf(time: number, lang: string) {
  const then = new Date(time);
  const now = new Date();
  const daysAgo = Math.round(
    (new Date(now.toDateString()).getTime() - new Date(then.toDateString()).getTime()) / DAY_MS,
  );
  if (daysAgo <= 0) {
    return t("land.today");
  }
  if (daysAgo === 1) {
    return t("land.yesterday");
  }
  if (daysAgo <= weekDay(now, lang)) {
    return t("land.thisWeek");
  }
  return then.toLocaleDateString(localeOf(lang), {
    month: "long",
    year: then.getFullYear() === now.getFullYear() ? undefined : "numeric",
  });
}
