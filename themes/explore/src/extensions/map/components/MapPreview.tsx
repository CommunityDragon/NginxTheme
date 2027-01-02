// A map in the details panel: its stage in small, and over it the versions of the map to pick from.
import type { ReadonlySignal } from "@preact/signals";
import { useSignalEffect } from "@preact/signals";
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { EmbedView } from "../../../lib/embed-view";
import { LoadingBar } from "./LoadingBar";
import { StageMessage } from "./StageMessage";

/** a map without the page around it, and what it needs to be in the details panel */
export interface SmallView extends EmbedView {
  /** the versions of the map, where it may have some */
  Picker?: FunctionComponent;
  /** the address asks for another map */
  follow(): void;
  /** nothing is drawn or fetched while nobody looks */
  rest(isOutOfSight: boolean): void;
}

/** MapPreview's props */
export interface MapPreviewProps {
  t: Translate;
  view: SmallView;
  isSeen: ReadonlySignal<boolean>;
}

/** the stage, which has all the room */
export const MapPreview: FunctionComponent<MapPreviewProps> = ({ t, view, isSeen }) => {
  const { Stage, Picker } = view;
  useSignalEffect(() => view.rest(!isSeen.value));

  const { kind, text, progress = 0, canRetry } = view.status.value;
  return (
    <div class="preview-stage">
      <div class="preview-stage__main">
        <div class="map-stage dark" aria-busy={kind === "loading"}>
          <Stage />
          {Picker && (
            <div class="map-stage__versions">
              <Picker />
            </div>
          )}
          {canRetry && (
            <StageMessage text={text} isAlert={true}>
              <button type="button" class="chip" onClick={view.retry}>
                {t("retry")}
              </button>
            </StageMessage>
          )}
          <LoadingBar
            isLoading={kind === "loading"}
            percent={Math.round(progress * 100)}
            text={text}
          />
        </div>
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  MapPreview.displayName = "MapPreview";
}
