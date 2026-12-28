// The viewer's frame: the stage with its bar, and the list of maps beside it. Every box has its final size
// from the start, so nothing moves while a map loads.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import type { MapViewer } from "../state/viewer";
import { MapList } from "./MapList";
import { MapStage } from "./MapStage";

/** MapView's props */
export interface MapViewProps {
  t: Translate;
  viewer: MapViewer;
  /** the folder's plain address: its files, without the viewer */
  files: string;
}

/** the whole viewer */
export const MapView: FunctionComponent<MapViewProps> = ({ t, viewer, files }) => (
  <div class="map-view">
    <div class="view-frame__header">
      <h2 class="map-view__title">{t("title")}</h2>
      <span class="view-frame__subtitle" lang={viewer.list.value?.lang}>
        {viewer.name.value}
      </span>
      <div class="view-frame__tools">
        <SaveButton t={t} viewer={viewer} />
        <a class="chip" href={files}>
          {t("files")}
        </a>
      </div>
    </div>
    <div class="map-view__body">
      <MapStage t={t} viewer={viewer} />
      <MapList t={t} viewer={viewer} />
    </div>
  </div>
);

/** saves what shows as a .glb, and says how far that is */
const SaveButton: FunctionComponent<Omit<MapViewProps, "files">> = ({ t, viewer }) => {
  const saving = viewer.saving.value;
  return (
    <button
      type="button"
      class="btn map-view__save num"
      disabled={viewer.status.value !== "ready" || saving !== undefined}
      onClick={viewer.save}
    >
      <Icon name="download" class="sm" />
      {saving && saving.total > 0 ? t("saving", { ...saving }) : t("download")}
    </button>
  );
};

if (import.meta.env.MODE === "development") {
  MapView.displayName = "MapView";
  SaveButton.displayName = "SaveButton";
}
