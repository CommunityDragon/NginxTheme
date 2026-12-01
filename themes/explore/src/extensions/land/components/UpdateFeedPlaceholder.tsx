// The feed before a first digest: the same boxes, so nothing moves when it lands
import type { FunctionComponent } from "preact";
import { FEED_ROWS } from "../state/placeholders";
import { PlaceholderBar } from "./PlaceholderBar";

/** none */
export type UpdateFeedPlaceholderProps = Record<string, never>;

/** the feed's boxes before the first digest */
export const UpdateFeedPlaceholder: FunctionComponent<UpdateFeedPlaceholderProps> = () => (
  <div class="is-placeholder" aria-hidden="true">
    <div class="spotlight" />
    <div class="timeline">
      {FEED_ROWS.map(([width, wrap], i) =>
        width ? (
          <div class="update-feed__item" key={i}>
            <time>
              <PlaceholderBar width={80} />
            </time>
            <i class="timeline__node" />
            <span class="update-feed__body">
              <PlaceholderBar width={width} />
              <PlaceholderBar width={width - 18} />
              {wrap && <PlaceholderBar width={width - 30} wrap={wrap} />}
            </span>
          </div>
        ) : (
          <div class="update-feed__item update-feed__item--day" key={i}>
            <span />
            <i class="timeline__node" />
            <span>
              <PlaceholderBar width={16} />
            </span>
          </div>
        ),
      )}
    </div>
    <span class="more" />
  </div>
);

if (import.meta.env.MODE === "development") {
  UpdateFeedPlaceholder.displayName = "UpdateFeedPlaceholder";
}
