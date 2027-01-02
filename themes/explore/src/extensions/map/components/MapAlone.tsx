// A map of League or TFT without the page around it (../embed.tsx).
import { computed } from "@preact/signals";
import type { FunctionComponent } from "preact";
import { useEffect, useRef } from "preact/hooks";
import type { Translate } from "../../../lib/dict";
import type { EmbedHost, EmbedStatus } from "../../../lib/embed-view";
import { createMapViewer, type MapViewer } from "../state/viewer";
import { MapMark } from "./MapMark";
import type { SmallView } from "./MapPreview";
import { PlaceNames } from "./PlaceNames";
import { Versions } from "./Versions";

/** MapAlone's props */
export interface MapAloneProps {
  t: Translate;
  viewer: MapViewer;
}

/** the canvas with what the address wants over it */
export const MapAlone: FunctionComponent<MapAloneProps> = ({ t, viewer }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  // each way of drawing needs a canvas of its own
  const drawnAs = viewer.drawnAs.value;
  useEffect(() => {
    const gone = new AbortController();
    if (canvas.current) {
      viewer.attach(canvas.current, gone.signal);
    }
    return () => gone.abort();
  }, [drawnAs]);

  return (
    <>
      <canvas
        key={drawnAs}
        ref={canvas}
        class="map-stage__canvas"
        tabIndex={0}
        aria-label={t("canvas", { name: viewer.name.value })}
      />
      <PlaceNames
        places={viewer.names.value}
        map={viewer.id.value}
        labels={viewer.labels}
        redraw={viewer.redraw}
        onPick={(index) => viewer.flyTo(viewer.names.value[index].place)}
      />
      <MapMark t={t} viewer={viewer} />
    </>
  );
};

if (import.meta.env.MODE === "development") {
  MapAlone.displayName = "MapAlone";
}

export function openAlone({ stage, ...host }: EmbedHost): SmallView {
  const { t } = host;
  const viewer = createMapViewer(host, stage);
  return {
    name: viewer.name,
    status: computed(() => statusOf(t, viewer)),
    Stage: () => <MapAlone t={t} viewer={viewer} />,
    Picker: () => (
      <Versions
        t={t}
        label={t("version")}
        options={viewer.map.value?.choices.layers ?? []}
        picked={viewer.layers.value.layer}
        onPick={(layer) => viewer.setLayers({ layer })}
      />
    ),
    retry: viewer.retry,
    follow: viewer.follow,
    rest: viewer.rest,
    turnBy: viewer.turnBy,
    oneFinger: "nothing",
    zoomBy: viewer.zoomBy,
  };
}

function statusOf(t: Translate, viewer: MapViewer): EmbedStatus {
  const { value: now } = viewer.status;
  if (!viewer.canDraw.value) {
    return { kind: "noWebgl", text: "" };
  }
  if (now === "ready") {
    return { kind: now, text: "" };
  }
  if (now === "loading") {
    const { value: progress } = viewer.progress;
    return { kind: now, text: t("loading", { percent: Math.round(progress * 100) }), progress };
  }
  const canRetry = now === "failed" || now === "tooLarge";
  return { kind: "trouble", text: t(now === "none" ? "missing" : now), canRetry };
}
