// The maps of the patch, by game mode, with a filter over them.
import type { ReadonlySignal } from "@preact/signals";
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { smallPicture } from "../../../lib/small-picture";
import type { ListSheet } from "../state/list-sheet";
import type { MapEntry, MapList as Maps } from "../state/names";
import { SideList } from "./SideList";

/** what the list needs of a viewer */
export interface MapChoice {
  list: ReadonlySignal<Maps | undefined>;
  /** the map that shows */
  id: ReadonlySignal<string>;
  pick(id: string): void;
  lists: ListSheet;
}

/** MapList's props */
export interface MapListProps {
  t: Translate;
  viewer: MapChoice;
  /** what the filter is for */
  label?: string;
  /** the pictures are wide ones */
  isWide?: boolean;
}

/** the filter and the maps */
export const MapList: FunctionComponent<MapListProps> = ({ t, viewer, label, isWide }) => {
  const list = viewer.list.value;
  return (
    <SideList t={t} label={label ?? t("filter")} isLoaded={list !== undefined}>
      {(fits) =>
        (list?.groups ?? [])
          .map((group) => ({
            ...group,
            maps: group.maps.filter(({ id, name }) => fits(`${name} ${id}`)),
          }))
          .filter(({ maps }) => maps.length > 0)
          .map(({ map, name, maps }) => (
            <section key={map}>
              <h3 class="map-list__group">
                {name} <span class="num">{maps.length}</span>
              </h3>
              {maps.map((entry) => (
                <MapRow
                  key={entry.id}
                  entry={entry}
                  lang={list?.lang}
                  viewer={viewer}
                  isWide={isWide}
                />
              ))}
            </section>
          ))
      }
    </SideList>
  );
};

if (import.meta.env.MODE === "development") {
  MapList.displayName = "MapList";
}

interface MapRowProps extends Omit<MapListProps, "t" | "label"> {
  entry: MapEntry;
  lang: string | undefined;
}

function MapRow({ entry: { id, name, picture, note }, lang, viewer, isWide }: MapRowProps) {
  const isCurrent = id === viewer.id.value;
  const width = isWide ? 64 : 36;
  return (
    <button
      type="button"
      class={`map-list__row${isCurrent ? " is-current" : ""}`}
      aria-pressed={isCurrent}
      title={id}
      onClick={() => viewer.lists.leaveFor(() => viewer.pick(id))}
    >
      <span class={`map-list__picture${isWide ? " is-wide" : ""}`}>
        {picture ? (
          <img src={smallPicture(picture, 80)} alt="" width={width} height={36} loading="lazy" />
        ) : (
          <Icon name="cube" class="sm" />
        )}
      </span>
      <span class="map-list__name" lang={picture ? lang : undefined}>
        {name}
        {note && <small>{note}</small>}
      </span>
    </button>
  );
}
