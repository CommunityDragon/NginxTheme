// The feed before a first digest: the same boxes, so nothing moves when it lands
import type { FunctionComponent } from "preact";
import { FEED_ROWS } from "../../state/placeholders";
import { PlaceholderBar } from "../placeholder-bar";

/** none */
export type Props = Record<string, never>;

export const UpdateFeedPlaceholder: FunctionComponent<Props> = () => (
  <div class="is-placeholder" aria-hidden="true">
    <div class="sp" />
    <div class="timeline">
      {FEED_ROWS.map(([w, wrap], i) =>
        w ? (
          <div class="fi" key={i}>
            <time>
              <PlaceholderBar width={80} />
            </time>
            <i class="timeline__node" />
            <span class="fb">
              <PlaceholderBar width={w} />
              <PlaceholderBar width={w - 18} />
              {wrap && <PlaceholderBar width={w - 30} wrap={wrap} />}
            </span>
          </div>
        ) : (
          <div class="fi day" key={i}>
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

if (import.meta.env.MODE === "development")
  UpdateFeedPlaceholder.displayName = "UpdateFeedPlaceholder";
