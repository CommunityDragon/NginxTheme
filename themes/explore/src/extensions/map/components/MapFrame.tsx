// The frame of a map viewer: its title and buttons, and under them the stage. The name of the map opens the lists in a
// sheet. Every box has its final size from the start, so nothing moves while a map loads.
import type { ComponentChildren, FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import { Tearsheet } from "../../../components/Tearsheet";
import type { ListSheet } from "../state/list-sheet";

/** MapFrame's props */
export interface MapFrameProps {
  /** what the page is about */
  title: string;
  /** the map's name, and its language when it is not the page's */
  name: string;
  lang: string | undefined;
  tools: ComponentChildren;
  /** the sheet with the maps and the places, and what is in it */
  sheet: ListSheet;
  lists: ComponentChildren;
  /** the stage */
  children: ComponentChildren;
}

/** everything of the page */
export const MapFrame: FunctionComponent<MapFrameProps> = ({
  title,
  name,
  lang,
  tools,
  sheet,
  lists,
  children,
}) => (
  <div class="map-view">
    <div class="view-frame__header">
      <h2 class="map-view__title">{title}</h2>
      <button
        type="button"
        class="chip map-view__pick"
        aria-haspopup="dialog"
        lang={lang}
        onClick={sheet.open}
      >
        <span>{name}</span>
        <Icon name="down" class="sm" />
      </button>
      <div class="view-frame__tools">{tools}</div>
    </div>
    {children}
    <Tearsheet label={title} size="narrow" isOpen={sheet.isOpen.value} onClose={sheet.close}>
      {lists}
    </Tearsheet>
  </div>
);

if (import.meta.env.MODE === "development") {
  MapFrame.displayName = "MapFrame";
}
