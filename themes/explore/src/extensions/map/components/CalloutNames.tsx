// The names of the places over the map as it is seen from above. A press on one goes there. They lie over the
// canvas, so a drag that starts on one still moves the map: a name is pressed when the pointer comes up where
// it went down.
import type { FunctionComponent } from "preact";
import { useEffect, useRef } from "preact/hooks";
import type { WorldViewer } from "../state/world/viewer";

/** CalloutNames's props */
export interface CalloutNamesProps {
  viewer: WorldViewer;
}

/** a press moved less than so many pixels */
const PRESS = 6;

/** state/world/labels.ts puts them where they belong */
export const CalloutNames: FunctionComponent<CalloutNamesProps> = ({ viewer }) => {
  const box = useRef<HTMLDivElement>(null);
  const down = useRef({ x: 0, y: 0, place: -1 });
  const isShown =
    viewer.hasNames.value && !viewer.isWalking.value && viewer.status.value === "ready";
  const callouts = isShown ? viewer.callouts.value : [];

  useEffect(() => {
    viewer.labels.attach(box.current);
    viewer.placeNames();
    // the map takes the pointer as soon as it is down: what comes after goes to the box around both
    const gone = new AbortController();
    box.current?.parentElement?.addEventListener(
      "pointerup",
      ({ clientX, clientY }) => {
        const { x, y, place } = down.current;
        down.current.place = -1;
        if (place >= 0 && Math.hypot(clientX - x, clientY - y) < PRESS) {
          viewer.walkTo(callouts[place]);
        }
      },
      { signal: gone.signal },
    );
    return () => gone.abort();
  }, [callouts.length, viewer.id.value]);

  return (
    // the list beside the map has the same for the keyboard
    <div class="map-names" ref={box} lang="en" aria-hidden="true">
      {callouts.map(({ name }, place) => (
        <button
          key={name}
          type="button"
          class="map-names__name"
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
  CalloutNames.displayName = "CalloutNames";
}
