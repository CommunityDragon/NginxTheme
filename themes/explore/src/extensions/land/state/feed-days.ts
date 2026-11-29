// The feed's day lines
import { t } from "../../../core/i18n";
import { DAY, loc } from "./format";

type WI = { firstDay: number };
/** days since this week began, from the language's first weekday (1 Monday … 7 Sunday; Monday where
 *  the browser cannot tell) */
function weekDay(n: Date, l: string) {
  let f = 1;
  try {
    const o = new Intl.Locale(loc(l)) as Intl.Locale & {
      getWeekInfo?: () => WI;
      weekInfo?: WI;
    };
    f = (o.getWeekInfo?.() || o.weekInfo)?.firstDay || 1;
  } catch {}
  return (n.getDay() - (f % 7) + 7) % 7;
}

// "Today", "Yesterday", "This week" (the calendar week, not the last seven days: on a Friday last
// Saturday is not this week), then the month ("November", "March 2025")
export function dayOf(ts: number, l: string) {
  const a = new Date(ts);
  const n = new Date();
  const k = Math.round(
    (new Date(n.toDateString()).getTime() - new Date(a.toDateString()).getTime()) / DAY,
  );
  if (k <= 0) return t("land.today");
  if (k === 1) return t("land.yesterday");
  if (k <= weekDay(n, l)) return t("land.thisWeek");
  return a.toLocaleDateString(loc(l), {
    month: "long",
    year: a.getFullYear() === n.getFullYear() ? undefined : "numeric",
  });
}
