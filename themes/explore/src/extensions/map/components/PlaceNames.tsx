// The names of the places over the map as it is seen from above. A press on one goes there. They lie over the
// canvas, so a drag that starts on one still moves the map: a name is pressed when the pointer comes up where
// it went down.
import type { FunctionComponent } from "preact";
import { useEffect, useRef } from "preact/hooks";
import type { Named } from "../state/world/labels";

/** PlaceNames's props */
export interface PlaceNamesProps {
  /** none while they are not to be seen */
  places: Named[];
  /** the language of all names, when it is not the page's */
  lang?: string;
  /** another map has other places */
  map: string;
  /** state/world/labels.ts puts them where they belong */
  labels: { attach(box: HTMLElement | null): void };
  /** the names are there, or there are others */
  redraw(): void;
  onPick(index: number): void;
}

/** a press moved less than so many pixels */
const PRESS = 6;

/** a name for each place */
export const PlaceNames: FunctionComponent<PlaceNamesProps> = ({
  places,
  lang: allNames,
  map,
  labels,
  redraw,
  onPick,
}) => {
  const box = useRef<HTMLDivElement>(null);
  const down = useRef({ x: 0, y: 0, place: -1 });

  useEffect(() => {
    labels.attach(box.current);
    redraw();
    // the map takes the pointer as soon as it is down: what comes after goes to the box around both
    const gone = new AbortController();
    box.current?.parentElement?.addEventListener(
      "pointerup",
      ({ clientX, clientY }) => {
        const { x, y, place } = down.current;
        down.current.place = -1;
        if (place >= 0 && Math.hypot(clientX - x, clientY - y) < PRESS) {
          onPick(place);
        }
      },
      { signal: gone.signal },
    );
    return () => gone.abort();
  }, [places, map]);

  return (
    // the list beside the map has the same for the keyboard
    <div class="map-names" ref={box} lang={allNames} aria-hidden="true">
      {places.map(({ name, lang }, place) => (
        <button
          key={place}
          type="button"
          class="map-names__name"
          lang={lang}
          tabIndex={-1}
          onPointerDown={(e) => {
            down.current = { x: e.clientX, y: e.clientY, place };
          }}
        >
          {name}
        </button>
      ))}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  PlaceNames.displayName = "PlaceNames";
}
