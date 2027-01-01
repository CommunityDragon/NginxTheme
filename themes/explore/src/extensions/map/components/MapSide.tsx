// In the sheet of League's viewer: all its maps, and the places on the one that shows, one list at a time.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import type { Translate } from "../../../lib/dict";
import type { MapViewer } from "../state/viewer";
import { MapList } from "./MapList";
import { SideList } from "./SideList";

/** MapSide's props */
export interface MapSideProps {
  t: Translate;
  viewer: MapViewer;
}

/** the two lists and the tabs over them */
export const MapSide: FunctionComponent<MapSideProps> = ({ t, viewer }) => {
  const [picked, setPicked] = useState("maps");
  const count = viewer.places.value.length;
  const shown = count > 0 ? picked : "maps";
  return (
    <div class="map-side">
      <div class="tabs map-side__tabs" role="group" aria-label={t("lists")}>
        {["maps", "places"].map((tab) => (
          <button
            key={tab}
            type="button"
            class={tab === shown ? "on" : ""}
            aria-pressed={tab === shown}
            disabled={tab === "places" && count === 0}
            onClick={() => setPicked(tab)}
          >
            {t(tab)}
          </button>
        ))}
      </div>
      {shown === "maps" ? (
        <MapList t={t} viewer={viewer} />
      ) : (
        <PlaceList key={viewer.id.value} t={t} viewer={viewer} />
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  MapSide.displayName = "MapSide";
}

const SIDES = ["blueSide", "redSide", "neutral"] as const;

/** the places of each side, or of all where nobody has a side; a press on one flies there */
function PlaceList({ t, viewer }: MapSideProps) {
  const hasSides = new Set(viewer.places.value.map(({ side }) => side)).size > 1;
  return (
    <SideList t={t} label={t("filterPlaces")} isLoaded={true}>
      {(fits) =>
        SIDES.flatMap((side) => {
          const places = viewer.places.value.filter(
            (place) => place.side === side && (fits(place.name) || fits(t(side))),
          );
          return places.length === 0
            ? []
            : [
                hasSides && (
                  <h3 key={side} class="map-list__group">
                    {t(side)} <span class="num">{places.length}</span>
                  </h3>
                ),
                ...places.map((place) => (
                  <button
                    key={place.id}
                    type="button"
                    class={`map-list__row is-text${viewer.mark.value?.id === place.id ? " is-current" : ""}`}
                    disabled={viewer.status.value !== "ready"}
                    onClick={() => viewer.lists.leaveFor(() => viewer.flyTo(place))}
                  >
                    <span class="map-list__name" lang={place.lang}>
                      {place.name}
                    </span>
                  </button>
                )),
              ];
        })
      }
    </SideList>
  );
}
