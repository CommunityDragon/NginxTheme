// One update on the feed's timeline: when, what, and its game
import type { FunctionComponent } from "preact";
import { t } from "../../../../core/i18n";
import { exLine, ghostEx } from "../../state/export-stats";
import type { FeedItem } from "../../state/feed-items";
import { ago, badge, clock, DAY, date, gc, short, W } from "../../state/format";
import { cap } from "../../state/util";
import { GhostText } from "../ghost-text";
import { NewChampions } from "../new-champions";

export interface Props {
  /** the update */
  item: FeedItem;
  /** the page's language */
  lang: string;
  /** the digest has no home data yet: another game's build and counts are still to come */
  wait?: boolean;
}

export const UpdateFeedItem: FunctionComponent<Props> = ({ item: x, lang: l, wait }) => {
  const sub = [x.s, exLine(x.e)].filter(Boolean).join(" · ");
  // an update's build and counts to come (the main game's lines have neither)
  const gx = wait && x.lv ? ghostEx(x.k) : undefined;
  const src = badge(x.k);
  return (
    <a class="fi" href={x.href} style={gc(x.k)} data-g={x.k}>
      <time dateTime={new Date(x.ts).toISOString()}>
        {cap(ago(x.ts, l))}
        <small>
          <span>{date(x.ts, l, W)}</span>
          <span class="cs">, </span>
          <span>{clock(x.ts, l)}</span>
        </small>
      </time>
      <i class="timeline__node" />
      <span class="fb">
        <b>
          {x.t}
          {Date.now() - x.ts < DAY && <em>{t("land.fNew")}</em>}
        </b>
        <span class="update-feed__meta">
          {sub}
          {gx && (
            <>
              {" · "}
              <GhostText>
                {[gx.n && t("land.fBuild", { b: gx.n }), exLine(gx)].filter(Boolean).join(" · ")}
              </GhostText>
            </>
          )}
        </span>
        {!!x.hl?.[0].length && <NewChampions champions={x.hl[0]} channel={x.hl[1]} />}
      </span>
      <span class="update-feed__game">
        {src && <img src={src} alt="" />}
        {short(x.k)}
      </span>
    </a>
  );
};

if (import.meta.env.MODE === "development") UpdateFeedItem.displayName = "UpdateFeedItem";
