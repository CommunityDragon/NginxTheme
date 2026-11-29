// Home, left: the spotlight over a timeline of the other updates, by day
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { t } from "../../../core/i18n";
import type { Digest } from "../digest";
import { cap, d } from "../util";
import { ago, badge, clock, DAY, date, gc, loc, short, W } from "./fmt";
import { items } from "./items";
import { Champs, exLine, ghost, ghostEx, Spot } from "./spot";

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
function dayOf(ts: number, l: string) {
  const a = new Date(ts);
  const n = new Date();
  const k = Math.round(
    (new Date(n.toDateString()).getTime() -
      new Date(a.toDateString()).getTime()) /
      DAY,
  );
  if (k <= 0) return t("land.today");
  if (k === 1) return t("land.yesterday");
  if (k <= weekDay(n, l)) return t("land.thisWeek");
  return a.toLocaleDateString(loc(l), {
    month: "long",
    year: a.getFullYear() === n.getFullYear() ? undefined : "numeric",
  });
}

export function Feed({ g, l, wait }: { g: Digest; l: string; wait?: boolean }) {
  const [more, setMore] = useState(false);
  const all = items(g, l);
  // the spotlight: the newest update that is not a backfill
  const top = all.find((x) => !x.bf);
  const rest = all.filter((x) => x !== top && (more || !x.old));
  const rows = [];
  let last = "";
  for (const x of rest.slice(0, more ? 60 : 8)) {
    const day = dayOf(x.ts, l);
    if (day !== last) {
      rows.push(
        <div class="fi day" key={`d${day}`}>
          <span />
          <i class="nd" />
          <span>{day}</span>
        </div>,
      );
      last = day;
    }
    const sub = [x.s, exLine(x.e)].filter(Boolean).join(" · ");
    // an update's build and counts to come (the main game's lines have neither)
    const gx = wait && x.lv ? ghostEx(x.k) : undefined;
    const src = badge(x.k);
    rows.push(
      <a
        class="fi"
        href={x.href}
        style={gc(x.k)}
        data-g={x.k}
        key={x.href + x.ts}
      >
        <time dateTime={new Date(x.ts).toISOString()}>
          {cap(ago(x.ts, l))}
          <small>
            <span>{date(x.ts, l, W)}</span>
            <span class="cs">, </span>
            <span>{clock(x.ts, l)}</span>
          </small>
        </time>
        <i class="nd" />
        <span class="fb">
          <b>
            {x.t}
            {Date.now() - x.ts < DAY && <em>{t("land.fNew")}</em>}
          </b>
          <span class="fm">
            {sub}
            {gx && (
              <>
                {" · "}
                {ghost(
                  [gx.n && t("land.fBuild", { b: gx.n }), exLine(gx)]
                    .filter(Boolean)
                    .join(" · "),
                )}
              </>
            )}
          </span>
          {!!x.hl?.[0].length && <Champs hl={x.hl} />}
        </span>
        <span class="gt">
          {src && <img src={src} alt="" />}
          {short(x.k)}
        </span>
      </a>,
    );
  }
  // a row's date and time share a line when every row's fit the column (--tc); when one does not
  // (most dates in some languages, a long weekday and month in others), every row puts the time on
  // a line of its own, so the column reads the same down the list
  const tl = useRef<HTMLDivElement>(null);
  const [t2, setT2] = useState(false);
  useLayoutEffect(() => {
    const e = tl.current;
    if (!e) return;
    const fit = () => {
      if (!e.isConnected) return;
      const tc = parseFloat(getComputedStyle(e).getPropertyValue("--tc"));
      let m = Number.NEGATIVE_INFINITY;
      for (const s of e.querySelectorAll("time small")) {
        let w = 0;
        for (const c of s.children) w += (c as HTMLElement).offsetWidth;
        m = Math.max(m, w - tc);
      }
      // stacked rows measure a pixel or so apart from inline ones: without the margin a date that only just
      // overflows would flip the layout back and forth on every render
      setT2((t) => (t ? m > -2 : m > 0));
    };
    fit();
    d.fonts?.ready.then(fit);
  });
  return (
    <div>
      {top && <Spot x={top} l={l} pend={wait} />}
      <div class={t2 ? "tl t2" : "tl"} ref={tl}>
        {rows}
      </div>
      {all.some((x) => x.old) && (
        <button type="button" class="more" onClick={() => setMore(!more)}>
          {t(more ? "land.less" : "land.more")}
        </button>
      )}
    </div>
  );
}
