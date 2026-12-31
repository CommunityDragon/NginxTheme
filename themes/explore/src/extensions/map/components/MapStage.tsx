// The stage: the canvas the map is drawn on, its versions on top of it, and under it how to move about.
import type { FunctionComponent } from "preact";
import { useEffect, useRef } from "preact/hooks";
import type { Translate } from "../../../lib/dict";
import type { Option } from "../state/layers";
import type { MapViewer } from "../state/viewer";
import { LoadingBar } from "./LoadingBar";
import { MapMark } from "./MapMark";
import { NoMaps } from "./NoMaps";
import { PlaceNames } from "./PlaceNames";
import { StageBar } from "./StageBar";
import { StageMessage } from "./StageMessage";
import { TooLarge } from "./TooLarge";

/** MapStage's props */
export interface MapStageProps {
  t: Translate;
  viewer: MapViewer;
}

/** the canvas, what is over it and the bar under it */
export const MapStage: FunctionComponent<MapStageProps> = ({ t, viewer }) => {
  const stage = useRef<HTMLDivElement>(null);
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

  const { layers: versions = [], pits = [] } = viewer.map.value?.choices ?? {};
  const { layer, pit } = viewer.layers.value;
  const percent = Math.round(viewer.progress.value * 100);
  const isTouched = matchMedia("(pointer: coarse)").matches;
  return (
    <div class="map-view__main">
      <div class="map-stage dark" ref={stage} aria-busy={viewer.status.value === "loading"}>
        <canvas
          key={drawnAs}
          ref={canvas}
          class="map-stage__canvas"
          tabIndex={0}
          aria-label={t("canvas", { name: viewer.name.value })}
        >
          {t("noWebgl")}
        </canvas>
        <PlaceNames
          places={viewer.names.value}
          map={viewer.id.value}
          labels={viewer.labels}
          redraw={viewer.redraw}
          onPick={(index) => viewer.flyTo(viewer.names.value[index].place)}
        />
        <MapMark t={t} viewer={viewer} />
        <div class="map-stage__versions">
          <Versions
            t={t}
            label={t("version")}
            options={versions}
            picked={layer}
            onPick={(bit) => viewer.setLayers({ layer: bit })}
          />
          <Versions
            t={t}
            label={t("pit")}
            options={pits}
            picked={pit}
            onPick={(bit) => viewer.setLayers({ pit: bit })}
          />
        </div>
        <Message t={t} viewer={viewer} />
        <LoadingBar
          isLoading={viewer.status.value === "loading"}
          percent={percent}
          text={t("loading", { percent })}
        />
      </div>
      <StageBar
        t={t}
        hint={t(isTouched ? "hintTouch" : "hint")}
        switches={[
          ...(viewer.allowance.value.triangles === 0
            ? []
            : [
                { text: "figures", isOn: viewer.hasFigures, onToggle: viewer.toggleFigures },
                { text: "effects", isOn: viewer.hasEffects, onToggle: viewer.toggleEffects },
              ]),
          {
            text: "places",
            isOn: viewer.hasNames,
            isOff: viewer.places.value.length === 0,
            onToggle: viewer.toggleNames,
          },
        ]}
        isIdle={viewer.status.value !== "ready"}
        reset={{ text: t("reset"), isOff: !viewer.isMoved.value, run: viewer.reset }}
        zoomBy={viewer.zoomBy}
        stage={stage}
      />
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  MapStage.displayName = "MapStage";
}

interface VersionsProps {
  t: Translate;
  label: string;
  options: Option[];
  picked: number;
  onPick(bit: number): void;
}

/** the versions of a map, one row; none for a map with one version */
function Versions({ t, label, options, picked, onPick }: VersionsProps) {
  return options.length === 0 ? null : (
    <div class="tabs" role="group" aria-label={label}>
      {options.map(({ bit, text }) => (
        <button
          key={bit}
          type="button"
          class={bit === picked ? "on" : ""}
          aria-pressed={bit === picked}
          onClick={() => onPick(bit)}
        >
          {t(text)}
        </button>
      ))}
    </div>
  );
}

/** why there is nothing to see */
function Message({ t, viewer }: MapStageProps) {
  const status = viewer.status.value;
  if (!viewer.canDraw.value) {
    return <StageMessage text={t("noWebgl")} />;
  }

  if (status === "none") {
    return <NoMaps t={t} game="lol" />;
  }
  if (status === "missing" || status === "failed" || status === "empty") {
    return (
      <StageMessage text={t(status)} isAlert={true}>
        {status === "failed" && (
          <button type="button" class="chip" onClick={viewer.retry}>
            {t("retry")}
          </button>
        )}
      </StageMessage>
    );
  }
  return status === "tooLarge" ? <TooLarge t={t} viewer={viewer} /> : null;
}
