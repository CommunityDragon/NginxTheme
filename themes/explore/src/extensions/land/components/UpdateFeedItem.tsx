// One update on the feed's timeline: when, what, and its game
import type { FunctionComponent } from "preact";
import { t } from "../../../core/i18n";
import { exportLine, ghostExport } from "../state/export-stats";
import type { FeedItem } from "../state/feed-items";
import {
  ago,
  capitalize,
  clock,
  DAY_MS,
  date,
  gameBadge,
  gameColor,
  shortGameName,
  WEEKDAY_DATE,
} from "../state/format";
import { GhostText } from "./GhostText";
import { NewChampions } from "./NewChampions";

/** UpdateFeedItem's props */
export interface UpdateFeedItemProps {
  /** the update */
  item: FeedItem;
  /** the page's language */
  lang: string;
  /** the digest has no home data yet: another game's build and counts are still to come */
  wait?: boolean;
}

/** one update on the timeline: when, what and its game */
export const UpdateFeedItem: FunctionComponent<UpdateFeedItemProps> = ({ item, lang, wait }) => {
  const meta = [item.meta, exportLine(item.stats)].filter(Boolean).join(" · ");
  // an update's build and counts to come (the main game's lines have neither)
  const ghost = wait && item.isLive ? ghostExport(item.game) : undefined;
  const src = gameBadge(item.game);
  return (
    <a class="update-feed__item" href={item.href} style={gameColor(item.game)} data-g={item.game}>
      <time dateTime={new Date(item.time).toISOString()}>
        {capitalize(ago(item.time, lang))}
        <small>
          <span>{date(item.time, lang, WEEKDAY_DATE)}</span>
          <span class="update-feed__comma">, </span>
          <span>{clock(item.time, lang)}</span>
        </small>
      </time>
      <i class="timeline__node" />
      <span class="update-feed__body">
        <b>
          {item.title}
          {Date.now() - item.time < DAY_MS && <em>{t("land.fNew")}</em>}
        </b>
        <span class="update-feed__meta">
          {meta}
          {ghost && (
            <>
              {" · "}
              <GhostText>
                {[ghost.build && t("land.fBuild", { b: ghost.build }), exportLine(ghost)]
                  .filter(Boolean)
                  .join(" · ")}
              </GhostText>
            </>
          )}
        </span>
        {item.champions !== undefined && item.champions[0].length > 0 && (
          <NewChampions champions={item.champions[0]} channel={item.champions[1]} />
        )}
      </span>
      <span class="update-feed__game">
        {src && <img src={src} alt="" />}
        {shortGameName(item.game)}
      </span>
    </a>
  );
};

if (import.meta.env.MODE === "development") {
  UpdateFeedItem.displayName = "UpdateFeedItem";
}
