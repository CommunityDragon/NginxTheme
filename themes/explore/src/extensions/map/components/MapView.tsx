// The viewer of League's maps: the stage with its bar, and in a sheet its maps and the places on the one that shows.
import type { FunctionComponent } from "preact";
import { EmbedChip } from "../../../components/EmbedChip";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import type { MapViewer } from "../state/viewer";
import { MapFrame } from "./MapFrame";
import { MapSide } from "./MapSide";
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
  <MapFrame
    title={t("title")}
    name={viewer.name.value}
    lang={viewer.list.value?.lang}
    tools={
      <>
        <SaveButton t={t} viewer={viewer} />
        <a class="chip" href={files}>
          {t("files")}
        </a>
        <EmbedChip name={viewer.name.value} />
      </>
    }
    sheet={viewer.lists}
    lists={<MapSide t={t} viewer={viewer} />}
  >
    <MapStage t={t} viewer={viewer} />
  </MapFrame>
);

/** saves what shows as a .glb: the server's, or one that is made here, which says how far it is */
const SaveButton: FunctionComponent<Omit<MapViewProps, "files">> = ({ t, viewer }) => {
  const saving = viewer.saving.value;
  if (viewer.drawnAs.value === "tiled") {
    const file = viewer.fileUrl.value;
    return (
      <a class="btn map-view__save" href={file} aria-disabled={!file} download="">
        <Icon name="download" class="sm" />
        {t("download")}
      </a>
    );
  }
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
