// The viewer of VALORANT's maps and 2XKO's stages: the stage with its bar, and in a sheet the maps and
// the places on the one that shows.
import type { FunctionComponent } from "preact";
import { EmbedChip } from "../../../components/EmbedChip";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import type { WorldViewer } from "../state/world/viewer";
import { MapFrame } from "./MapFrame";
import { WorldSide } from "./WorldSide";
import { WorldStage } from "./WorldStage";

/** WorldView's props */
export interface WorldViewProps {
  t: Translate;
  viewer: WorldViewer;
}

/** the whole viewer */
export const WorldView: FunctionComponent<WorldViewProps> = ({ t, viewer }) => {
  const file = viewer.fileUrl.value;
  return (
    <MapFrame
      title={t(viewer.game.texts.title)}
      name={viewer.name.value}
      lang={viewer.list.value?.lang}
      tools={
        <>
          <a
            class="btn map-view__save"
            href={file}
            aria-disabled={!file}
            download={viewer.entry.value?.world.file ?? ""}
          >
            <Icon name="download" class="sm" />
            {t("download")}
          </a>
          <PageChip t={t} viewer={viewer} />
          <EmbedChip name={viewer.name.value} />
        </>
      }
      sheet={viewer.lists}
      lists={<WorldSide t={t} viewer={viewer} />}
    >
      <WorldStage t={t} viewer={viewer} />
    </MapFrame>
  );
};

/** the way to the page about the map, which has its place before the map is known */
function PageChip({ t, viewer }: WorldViewProps) {
  const id = viewer.entry.value?.world.id ?? "";
  const href = viewer.game.pageOf(viewer.version, id);
  return href ? (
    <a class="chip" href={id ? href : undefined} aria-disabled={!id}>
      {t(viewer.game.pageText)}
    </a>
  ) : null;
}

if (import.meta.env.MODE === "development") {
  WorldView.displayName = "WorldView";
}
