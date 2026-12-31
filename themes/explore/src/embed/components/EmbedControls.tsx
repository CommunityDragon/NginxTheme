// What one needs over the stage: the clips of a model, or how near a map is.
import type { FunctionComponent, RefObject } from "preact";
import type { Translate } from "../../lib/dict";
import type { EmbedView } from "../../lib/embed-view";
import { IconButton } from "./IconButton";

/** EmbedControls's props */
export interface EmbedControlsProps {
  t: Translate;
  view: EmbedView;
  /** what fills the screen */
  page: RefObject<HTMLElement>;
}

/** how a zoom button changes the distance */
const ZOOM_STEP = 0.6;

const ICONS = {
  previous: "m15 6-6 6 6 6",
  next: "m9 6 6 6-6 6",
  play: "M7 4.5v15l12-7.5z",
  pause: "M8 5v14M16 5v14",
  zoomIn: "M12 5v14M5 12h14",
  zoomOut: "M5 12h14",
  fullscreen:
    "M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3",
};

/** nothing while there is nothing to control */
export const EmbedControls: FunctionComponent<EmbedControlsProps> = ({ t, view, page }) => {
  const { clips, zoomBy, status } = view;
  if (status.value.kind !== "ready") {
    return null;
  }
  const button = (icon: keyof typeof ICONS, run: () => void) => (
    <IconButton key={icon} label={t(icon)} path={ICONS[icon]} onPress={run} />
  );

  const canZoom = zoomBy && view.canZoom?.value !== false;

  return (
    <div class="embed-controls">
      {clips?.label.value && (
        <div class="embed-controls__group">
          {button(clips.isPlaying.value ? "pause" : "play", clips.togglePlay)}
          {clips.count.value > 1 && button("previous", () => clips.step(-1))}
          <span class="embed-controls__clip" title={clips.label.value}>
            {clips.label.value}
          </span>
          {clips.count.value > 1 && button("next", () => clips.step(1))}
        </div>
      )}
      {zoomBy && (
        <div class="embed-controls__group is-last">
          {canZoom && button("zoomOut", () => zoomBy(1 / ZOOM_STEP))}
          {canZoom && button("zoomIn", () => zoomBy(ZOOM_STEP))}
          {document.fullscreenEnabled && button("fullscreen", () => toggleFull(page.current))}
        </div>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  EmbedControls.displayName = "EmbedControls";
}

function toggleFull(page: HTMLElement | null) {
  if (document.fullscreenElement) {
    document.exitFullscreen();
  } else {
    page?.requestFullscreen().catch(() => {});
  }
}
