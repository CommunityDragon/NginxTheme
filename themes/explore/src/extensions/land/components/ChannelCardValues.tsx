// A channel card's version, build and "updated" line. Each is a new element (its key) once it
// arrives, so it fades in (.fades-in)
import type { FunctionComponent } from "preact";
import { t } from "../../../core/i18n";
import { when } from "../state/format";

/** ChannelCardValues's props */
export interface ChannelCardValuesProps {
  CD: CDGlobal;
  /** the version */
  version?: string;
  /** its build */
  build?: string;
  /** when the channel last changed */
  updated?: number;
  /** what stands in for a missing version */
  none?: string;
}

/** the channel's version, build and "updated" line, each fading in as it arrives */
export const ChannelCardValues: FunctionComponent<ChannelCardValuesProps> = ({
  CD,
  version,
  build,
  updated,
  none = "…",
}) => (
  <>
    <span class="channel-card__version num fades-in" key={version ? "v" : "e"}>
      {version || none}
      {build && <small>.{build}</small>}
    </span>
    <span class="channel-card__updated fades-in" key={updated ? "v" : "e"}>
      {updated ? CD.format(t("land.updated"), { ago: when(updated, CD.lang) }) : ""}
    </span>
  </>
);

if (import.meta.env.MODE === "development") {
  ChannelCardValues.displayName = "ChannelCardValues";
}
