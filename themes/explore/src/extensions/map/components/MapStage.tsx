// The stage: the canvas the map is drawn on, its versions on top of it, and under it how to move about.
import type { FunctionComponent } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { ToggleSwitch } from "../../../components/ToggleSwitch";
import type { Translate } from "../../../lib/dict";
import type { Option } from "../state/layers";
import type { MapViewer } from "../state/viewer";

/** MapStage's props */
export interface MapStageProps {
  t: Translate;
  viewer: MapViewer;
}

/** the canvas, what is over it and the bar under it */
export const MapStage: FunctionComponent<MapStageProps> = ({ t, viewer }) => {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const gone = new AbortController();
    if (canvas.current) {
      viewer.attach(canvas.current, gone.signal);
    }
    return () => gone.abort();
  }, []);

  const { layers: versions = [], pits = [] } = viewer.map.value?.choices ?? {};
  const { layer, pit } = viewer.layers.value;
  return (
    <div class="map-view__main">
      <div class="map-stage dark" ref={stage} aria-busy={viewer.status.value === "loading"}>
        <canvas
          ref={canvas}
          class="map-stage__canvas"
          tabIndex={0}
          aria-label={t("canvas", { name: viewer.name.value })}
        >
          {t("noWebgl")}
        </canvas>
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
        <StageMessage t={t} viewer={viewer} />
        <LoadingBar t={t} viewer={viewer} />
      </div>
      <StageBar t={t} viewer={viewer} onFull={() => toggleFull(stage.current)} />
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
function StageMessage({ t, viewer }: MapStageProps) {
  const status = viewer.status.value;
  if (status === "missing" || status === "failed" || status === "empty") {
    return (
      <div class="map-stage__message" role="alert">
        <p>{t(status)}</p>
        {status === "failed" && (
          <button type="button" class="chip" onClick={viewer.retry}>
            {t("retry")}
          </button>
        )}
      </div>
    );
  }
  return viewer.canDraw.value ? null : (
    <div class="map-stage__message" role="status">
      <p>{t("noWebgl")}</p>
    </div>
  );
}

/** how far the map on its way is */
function LoadingBar({ t, viewer }: MapStageProps) {
  const isLoading = viewer.status.value === "loading";
  const percent = Math.round(viewer.progress.value * 100);
  return (
    <div class={`map-stage__loading${isLoading ? " is-loading" : ""}`} aria-hidden={!isLoading}>
      <span class="num">{t("loading", { percent })}</span>
      <progress max={100} value={percent} aria-label={t("loading", { percent })} />
    </div>
  );
}

/** how a zoom button changes the distance */
const ZOOM_STEP = 0.6;

function StageBar({ t, viewer, onFull }: MapStageProps & { onFull(): void }) {
  const isTouched = matchMedia("(pointer: coarse)").matches;
  const isIdle = viewer.status.value !== "ready";
  const switches = [
    { text: "figures", isOn: viewer.hasFigures, onToggle: viewer.toggleFigures },
    { text: "effects", isOn: viewer.hasEffects, onToggle: viewer.toggleEffects },
  ];

  const buttons = [
    { text: "zoomIn", path: "M12 5v14M5 12h14", run: () => viewer.zoomBy(ZOOM_STEP) },
    { text: "zoomOut", path: "M5 12h14", run: () => viewer.zoomBy(1 / ZOOM_STEP) },
    {
      text: "fullscreen",
      path: "M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3",
      run: onFull,
    },
  ];

  return (
    <div class="map-bar">
      <p class="map-bar__hint">{t(isTouched ? "hintTouch" : "hint")}</p>
      {switches.map(({ text, isOn, onToggle }) => (
        <label key={text} class="map-bar__switch">
          {t(text)}
          <ToggleSwitch checked={isOn.value} label={t(text)} onToggle={onToggle} />
        </label>
      ))}
      <button
        type="button"
        class="chip"
        disabled={isIdle || !viewer.isMoved.value}
        onClick={viewer.reset}
      >
        {t("reset")}
      </button>
      {buttons.map(({ text, path, run }) => (
        <button
          key={text}
          type="button"
          class="chip map-bar__button"
          disabled={isIdle}
          aria-label={t(text)}
          title={t(text)}
          onClick={run}
        >
          <svg class="i" viewBox="0 0 24 24" aria-hidden="true">
            <path d={path} />
          </svg>
        </button>
      ))}
    </div>
  );
}

function toggleFull(stage: HTMLElement | null) {
  if (document.fullscreenElement) {
    document.exitFullscreen();
  } else {
    // an iPhone has no full screen for a page's parts
    stage?.requestFullscreen?.().catch(() => {});
  }
}
