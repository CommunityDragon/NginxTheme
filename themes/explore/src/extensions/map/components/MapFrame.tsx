// The frame of a map viewer: its title and buttons, and under them the stage and the list beside it. Every box
// has its final size from the start, so nothing moves while a map loads.
import type { ComponentChildren, FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";

/** MapFrame's props */
export interface MapFrameProps {
  t: Translate;
  /** the map's name, and its language when it is not the page's */
  name: string;
  lang: string | undefined;
  tools: ComponentChildren;
  /** the stage, and the list */
  children: ComponentChildren;
}

/** everything of the page */
export const MapFrame: FunctionComponent<MapFrameProps> = ({ t, name, lang, tools, children }) => (
  <div class="map-view">
    <div class="view-frame__header">
      <h2 class="map-view__title">{t("title")}</h2>
      <span class="view-frame__subtitle" lang={lang}>
        {name}
      </span>
      <div class="view-frame__tools">{tools}</div>
    </div>
    <div class="map-view__body">{children}</div>
  </div>
);

if (import.meta.env.MODE === "development") {
  MapFrame.displayName = "MapFrame";
}
