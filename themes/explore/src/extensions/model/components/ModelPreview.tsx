// The character in the details panel: the stage in small, and the skins to pick from.
import type { ReadonlySignal } from "@preact/signals";
import type { FunctionComponent } from "preact";
import { PreviewStage } from "../../../components/PreviewStage";
import { findSkin, type SkinList } from "../../../lib/champion-skins";
import type { Translate } from "../../../lib/dict";
import type { createChampion } from "../state/champion";
import { Skins } from "./Skins";

/** ModelPreview's props */
export interface ModelPreviewProps {
  t: Translate;
  champion: ReturnType<typeof createChampion>;
  /** undefined until they are loaded */
  skins: ReadonlySignal<SkinList | undefined>;
  isSeen: ReadonlySignal<boolean>;
}

/** the stage over the picked skin's name, its chromas and the strip of skins */
export const ModelPreview: FunctionComponent<ModelPreviewProps> = (props) => {
  const { t, champion, skins, isSeen } = props;
  const number = champion.skin.value;
  const name = findSkin(skins.value, number)?.name || t("skin", { n: number });

  return (
    <PreviewStage t={t} player={champion} name={name} isSeen={isSeen} onRetry={champion.retry}>
      <Skins t={t} viewer={{ ...champion, skins }} name={skins.value ? name : ""} />
    </PreviewStage>
  );
};

if (import.meta.env.MODE === "development") {
  ModelPreview.displayName = "ModelPreview";
}
