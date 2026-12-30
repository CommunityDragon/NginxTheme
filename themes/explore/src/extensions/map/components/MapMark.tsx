// The mark over the place somebody flew to, or over the position of a match that the address names.
import type { FunctionComponent } from "preact";
import { useEffect, useRef } from "preact/hooks";
import type { Translate } from "../../../lib/dict";
import type { MapViewer } from "../state/viewer";

/** MapMark's props */
export interface MapMarkProps {
  t: Translate;
  viewer: MapViewer;
}

/** state/pin.ts keeps it where it belongs */
export const MapMark: FunctionComponent<MapMarkProps> = ({ t, viewer }) => {
  const element = useRef<HTMLDivElement>(null);
  const mark = viewer.status.value === "ready" ? viewer.mark.value : undefined;
  useEffect(() => {
    viewer.pin.attach(element.current);
    viewer.redraw();
  }, [mark]);

  return (
    mark && (
      <div class="map-mark" ref={element}>
        <span class="map-mark__name num" lang={mark.lang}>
          {mark.name || t("mark", { x: Math.round(-mark.x), y: Math.round(mark.z) })}
        </span>
      </div>
    )
  );
};

if (import.meta.env.MODE === "development") {
  MapMark.displayName = "MapMark";
}
