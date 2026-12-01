// A channel card's values before a first digest: bars
import type { FunctionComponent } from "preact";
import { PlaceholderBar } from "./PlaceholderBar";

/** none */
export type ChannelCardValuesPlaceholderProps = Record<string, never>;

/** bars where a channel card's values go */
export const ChannelCardValuesPlaceholder: FunctionComponent<
  ChannelCardValuesPlaceholderProps
> = () => (
  <>
    <span class="channel-card__version num">
      <PlaceholderBar />
    </span>
    <span class="channel-card__updated">
      <PlaceholderBar />
    </span>
  </>
);

if (import.meta.env.MODE === "development") {
  ChannelCardValuesPlaceholder.displayName = "ChannelCardValuesPlaceholder";
}
