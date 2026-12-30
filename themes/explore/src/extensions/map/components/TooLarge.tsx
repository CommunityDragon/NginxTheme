// Said over the stage of a map that this machine cannot hold, with what there is instead.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { MapViewer } from "../state/viewer";
import { StageMessage } from "./StageMessage";

/** TooLarge's props */
export interface TooLargeProps {
  t: Translate;
  viewer: MapViewer;
}

/** its minimap, its file, and a way to try all the same */
export const TooLarge: FunctionComponent<TooLargeProps> = ({ t, viewer }) => {
  const { picture = "", file = "" } = viewer.instead.value ?? {};
  return (
    <StageMessage text={t("tooLarge")}>
      {picture && (
        <img
          class="map-stage__minimap"
          src={picture}
          width={MINIMAP}
          height={MINIMAP}
          alt={t("minimap", { name: viewer.name.value })}
        />
      )}
      <div class="map-stage__choices">
        {file && (
          <a class="btn" href={file} download={true}>
            {t("download")}
          </a>
        )}
        <button type="button" class="chip" onClick={viewer.retry}>
          {t("showAnyway")}
        </button>
      </div>
    </StageMessage>
  );
};

if (import.meta.env.MODE === "development") {
  TooLarge.displayName = "TooLarge";
}

/** how large the minimap shows, in pixels */
const MINIMAP = 200;
