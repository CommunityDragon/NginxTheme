// The viewer's frame: the stage with its player, the what it can play and its parts beside it and the skins
// under it. Every box has its final size from the start, so nothing moves while a model loads.
import type { FunctionComponent } from "preact";
import { findSkin } from "../../../lib/champion-skins";
import type { Translate } from "../../../lib/dict";
import { langAttributeOf } from "../../../lib/localized";
import type { Viewer } from "../state/viewer";
import { DownloadMenu } from "./DownloadMenu";
import { PartList } from "./PartList";
import { PlayerBar } from "./PlayerBar";
import { PlayLists } from "./PlayLists";
import { Skins } from "./Skins";
import { Stage } from "./Stage";

/** ModelView's props */
export interface ModelViewProps {
  t: Translate;
  viewer: Viewer;
  /** the folder's plain address: its files, without the viewer */
  files: string;
}

/** the whole viewer */
export const ModelView: FunctionComponent<ModelViewProps> = ({ t, viewer, files }) => {
  const skins = viewer.skins.value;
  const skin = findSkin(skins, viewer.skin.value);
  const name = skin?.name || t("skin", { n: viewer.skin.value });

  return (
    <div class="model-view">
      <div class="view-frame__header">
        <h2 class="model-view__title">{t("title")}</h2>
        {skins && (
          <span class="view-frame__subtitle" lang={skin?.name && langAttributeOf(skins.locale)}>
            {name}
          </span>
        )}
        <div class="view-frame__tools">
          <a class="chip" href={files}>
            {t("files")}
          </a>
          <DownloadMenu t={t} viewer={viewer} />
        </div>
      </div>
      <div class="model-view__body">
        <div class="model-view__main">
          <Stage t={t} viewer={viewer} name={name} />
          <PlayerBar t={t} viewer={viewer} />
        </div>
        <div class="model-view__side">
          <PlayLists t={t} viewer={viewer} />
          <PartList t={t} viewer={viewer} />
        </div>
        <Skins t={t} viewer={viewer} />
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  ModelView.displayName = "ModelView";
}
