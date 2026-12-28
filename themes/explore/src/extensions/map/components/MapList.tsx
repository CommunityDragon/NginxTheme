// The maps of the patch, by game mode, with a filter over them.
import type { FunctionComponent } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { smallPicture } from "../../../lib/small-picture";
import type { MapEntry } from "../state/names";
import type { MapViewer } from "../state/viewer";

/** MapList's props */
export interface MapListProps {
  t: Translate;
  viewer: MapViewer;
}

/** rows that stand in for the maps until their names are there */
const PLACEHOLDERS = Array.from({ length: 12 }, (_, index) => index);

/** the filter and the maps */
export const MapList: FunctionComponent<MapListProps> = ({ t, viewer }) => {
  const [filter, setFilter] = useState("");
  const rows = useRef<HTMLDivElement>(null);
  const list = viewer.list.value;
  // the map in the address may be far down the list
  useEffect(() => {
    const row = rows.current?.querySelector<HTMLElement>(".is-current");
    if (rows.current && row) {
      rows.current.scrollTop = row.offsetTop - rows.current.clientHeight / 2;
    }
  }, [list !== undefined]);

  const word = filter.trim().toLowerCase();
  const fits = ({ id, name }: MapEntry) => `${name} ${id}`.toLowerCase().includes(word);
  const groups = (list?.groups ?? [])
    .map((group) => ({ ...group, maps: group.maps.filter(fits) }))
    .filter(({ maps }) => maps.length > 0);
  return (
    <div class="map-list">
      <label class="view-frame__find">
        <Icon name="search" class="sm" />
        <input
          type="search"
          value={filter}
          placeholder={t("filter")}
          aria-label={t("filter")}
          onInput={(e) => setFilter(e.currentTarget.value)}
        />
      </label>
      <div class="map-list__rows" ref={rows}>
        {!list && PLACEHOLDERS.map((row) => <div key={row} class="map-list__row" />)}
        {list && groups.length === 0 && <p class="hint">{t("noMatch")}</p>}
        {groups.map(({ map, name, maps }) => (
          <section key={map}>
            <h3 class="map-list__group">
              {name} <span class="num">{maps.length}</span>
            </h3>
            {maps.map((entry) => (
              <MapRow key={entry.id} entry={entry} lang={list?.lang} viewer={viewer} />
            ))}
          </section>
        ))}
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  MapList.displayName = "MapList";
}

interface MapRowProps {
  entry: MapEntry;
  lang: string | undefined;
  viewer: MapViewer;
}

function MapRow({ entry: { id, name, picture }, lang, viewer }: MapRowProps) {
  const isCurrent = id === viewer.id.value;
  return (
    <button
      type="button"
      class={`map-list__row${isCurrent ? " is-current" : ""}`}
      aria-pressed={isCurrent}
      title={id}
      onClick={() => viewer.pick(id)}
    >
      <span class="map-list__picture">
        {picture ? (
          <img src={smallPicture(picture, 80)} alt="" width={36} height={36} loading="lazy" />
        ) : (
          <Icon name="cube" class="sm" />
        )}
      </span>
      <span class="map-list__name" lang={picture ? lang : undefined}>
        {name}
      </span>
    </button>
  );
}
