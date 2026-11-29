// Home's games and its words for dates, durations and sizes, in the UI language
import GAMES from "virtual:cd-games-land";
import { t } from "../../../core/i18n";
import { d } from "../util";

/** the "± n days" form only in a language that has it: one that has "expected {d}" but not yet that
 *  form keeps its own sentence, rather than mixing in the English one (A2-n6) */
export const pmOk = () => {
  const L = window.CD.L;
  return !L?.["land.npExp"] || !!L["land.npExpPm"];
};

/** a game's accent colour as a link's --gc; its names come from games.<k> and games.<k>Short */
export const gc = (g: string) => `--gc:${GAMES[g].a}`;
export const badge = (g: string) =>
  d.querySelector<HTMLImageElement>(`#gpop [data-g="${g}"] img`)?.src;
export const art = (g: string) =>
  d.querySelector<HTMLImageElement>(`.gamerow a[href^="/${g}/"] .ga`)?.src;
export const name = (g: string) => t(`games.${g}`);
export const short = (g: string) => t(`games.${g}Short`);

export const DAY = 864e5;

type DO = Intl.DateTimeFormatOptions;
export const S: DO = { day: "numeric", month: "short" };
export const W: DO = { weekday: "short", day: "numeric", month: "short" };
export const loc = (l: string) => (l === "en" ? "en-GB" : l);
// en-GB's September is "Sept", one letter longer than every other month
export const date = (ts: number, l: string, o?: DO) =>
  new Date(ts)
    .toLocaleDateString(
      loc(l),
      o ||
        (new Date(ts).getFullYear() === new Date().getFullYear()
          ? S
          : { ...S, year: "numeric" }),
    )
    .replace(/\bSept\b(?!\.)/, "Sep");
export const clock = (ts: number, l: string) =>
  new Date(ts).toLocaleTimeString(loc(l), {
    hour: "2-digit",
    minute: "2-digit",
  });
// "12 minutes ago", "3 hours ago", "yesterday", "5 days ago", then "4 Nov"
export function ago(ts: number, l: string) {
  const a = Date.now() - ts;
  const r = new Intl.RelativeTimeFormat(l, { numeric: "auto" });
  if (a < 36e5) return r.format(-Math.max(1, Math.round(a / 6e4)), "minute");
  if (a < DAY) return r.format(-Math.round(a / 36e5), "hour");
  if (a < 14 * DAY) return r.format(-Math.max(1, Math.round(a / DAY)), "day");
  return date(ts, l);
}
export const num = (n: number, l: string, f = 0) =>
  n.toLocaleString(l, { maximumFractionDigits: f });
// durations and sizes in the UI language, plural and word order included: "3 days", "3 Tage",
// "3 jours", "3일", "3天"; narrow for the countdown ("3d", "3 T.", "3j")
type UD = "long" | "short" | "narrow";
export const unit = (u: string, l: string, ud: UD = "long", f = 0) =>
  new Intl.NumberFormat(l, {
    style: "unit",
    unit: u,
    unitDisplay: ud,
    maximumFractionDigits: f,
  });
// number and unit never split across lines ("~14 / Tage"), nor "±" from its figure
export const days = (n: number, l: string) =>
  unit("day", l, "long", n < 10 ? 1 : 0)
    .format(n)
    .replace(/ /g, " ");
export const pmx = (s: string) => s.replace("± ", "± ");
export const span = (n: number, l: string) =>
  n >= 1 ? days(n, l) : unit("hour", l).format(Math.max(1, Math.round(n * 24)));
/** a countdown part, its unit small: 3<small>d</small> */
export const part = (n: number, u: string, l: string) =>
  unit(u, l, "narrow")
    .formatToParts(n)
    .map((x, i) =>
      x.type === "unit" ? <small key={i}>{x.value}</small> : x.value,
    );
