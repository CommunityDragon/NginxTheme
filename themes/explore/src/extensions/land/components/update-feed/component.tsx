// Home, left: the spotlight over a timeline of the other updates, by day
import type { FunctionComponent } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { t } from "../../../../core/i18n";
import type { Digest } from "../../state/digest";
import { dayOf } from "../../state/feed-days";
import { items } from "../../state/feed-items";
import { d } from "../../state/util";
import { Spotlight } from "../spotlight";
import { UpdateFeedItem } from "../update-feed-item";

export interface Props {
  /** the digest */
  digest: Digest;
  /** the page's language */
  lang: string;
  /** the digest has no home data yet (still loading) */
  wait?: boolean;
}

export const UpdateFeed: FunctionComponent<Props> = ({ digest: g, lang: l, wait }) => {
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
          <i class="timeline__node" />
          <span>{day}</span>
        </div>,
      );
      last = day;
    }
    rows.push(<UpdateFeedItem item={x} lang={l} wait={wait} key={x.href + x.ts} />);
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
      {top && <Spotlight item={top} lang={l} wait={wait} />}
      <div class={t2 ? "timeline timeline--stacked" : "timeline"} ref={tl}>
        {rows}
      </div>
      {all.some((x) => x.old) && (
        <button type="button" class="more" onClick={() => setMore(!more)}>
          {t(more ? "land.less" : "land.more")}
        </button>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") UpdateFeed.displayName = "UpdateFeed";
