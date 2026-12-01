// Home, left: the spotlight over a timeline of the other updates, by day
import type { FunctionComponent } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { t } from "../../../core/i18n";
import type { Digest } from "../state/digest";
import { dayOf } from "../state/feed-days";
import { type FeedItem, feedItems } from "../state/feed-items";
import { doc } from "../state/page";
import { Spotlight } from "./Spotlight";
import { UpdateFeedItem } from "./UpdateFeedItem";

/** UpdateFeed's props */
export interface UpdateFeedProps {
  /** the digest */
  digest: Digest;
  /** the page's language */
  lang: string;
  /** the digest has no home data yet (still loading) */
  wait?: boolean;
}

/** the timeline's rows until older patches are shown */
const FIRST_ROWS = 8;
/** with older patches shown, the timeline stops at this many rows */
const MORE_ROWS = 60;
/** how far a stacked timeline's times may overflow before rows go back on one line (px) */
const STACK_MARGIN = 2;

/** home, left: the spotlight over a timeline of the other updates, by day */
export const UpdateFeed: FunctionComponent<UpdateFeedProps> = ({ digest, lang, wait }) => {
  const [more, setMore] = useState(false);
  const items = feedItems(digest, lang);
  // the spotlight: the newest update that is not a backfill
  const spotlight = items.find((item) => !item.isBackfill);
  const rest = items.filter((item) => item !== spotlight && (more || !item.isOld));
  const rows = timelineRows(rest.slice(0, more ? MORE_ROWS : FIRST_ROWS), lang, wait);
  const { timelineRef, stacked } = useStackedTimes();

  return (
    <div>
      {spotlight && <Spotlight item={spotlight} lang={lang} wait={wait} />}
      <div class={stacked ? "timeline timeline--stacked" : "timeline"} ref={timelineRef}>
        {rows}
      </div>
      {items.some((item) => item.isOld) && (
        <button type="button" class="more" onClick={() => setMore(!more)}>
          {t(more ? "land.less" : "land.more")}
        </button>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  UpdateFeed.displayName = "UpdateFeed";
}

/** the updates, each new day under a row of its own */
function timelineRows(items: FeedItem[], lang: string, wait: boolean | undefined) {
  const rows = [];
  let lastDay = "";
  for (const item of items) {
    const day = dayOf(item.time, lang);
    if (day !== lastDay) {
      rows.push(
        <div class="update-feed__item update-feed__item--day" key={`d${day}`}>
          <span />
          <i class="timeline__node" />
          <span>{day}</span>
        </div>,
      );
      lastDay = day;
    }
    rows.push(<UpdateFeedItem item={item} lang={lang} wait={wait} key={item.href + item.time} />);
  }
  return rows;
}

/** a row's date and time share a line when every row's fit the column (--tc); when one does not
 *  (most dates in some languages, a long weekday and month in others), every row puts the time on
 *  a line of its own, so the column reads the same down the list */
function useStackedTimes() {
  const timelineRef = useRef<HTMLDivElement>(null);
  const [stacked, setStacked] = useState(false);
  useLayoutEffect(() => {
    const timeline = timelineRef.current;
    if (!timeline) {
      return;
    }

    const fit = () => {
      if (!timeline.isConnected) {
        return;
      }
      const overflow = timeOverflow(timeline);
      // stacked rows measure a pixel or so apart from inline ones: without the margin a date that
      // only just overflows would flip the layout back and forth on every render
      setStacked((wasStacked) => (wasStacked ? overflow > -STACK_MARGIN : overflow > 0));
    };
    fit();
    doc.fonts?.ready.then(fit);
  });
  return { timelineRef, stacked };
}

/** how far the widest row's date and time overflow the time column (no rows: -Infinity) */
function timeOverflow(timeline: HTMLElement) {
  const timeColumn = parseFloat(getComputedStyle(timeline).getPropertyValue("--tc"));
  let overflow = Number.NEGATIVE_INFINITY;
  for (const small of timeline.querySelectorAll("time small")) {
    let width = 0;
    for (const child of small.children) {
      width += (child as HTMLElement).offsetWidth;
    }
    overflow = Math.max(overflow, width - timeColumn);
  }
  return overflow;
}
