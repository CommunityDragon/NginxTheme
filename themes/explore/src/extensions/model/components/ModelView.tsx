// The viewer's frame: the stage with its player, what it can play and its parts beside it and the skins
// under it. Every box has its final size from the start, so nothing moves while a model loads.
import type { FunctionComponent } from "preact";
import { EmbedChip } from "../../../components/EmbedChip";
import { ModelStage, type StageForms } from "../../../components/ModelStage";
import { PartList } from "../../../components/PartList";
import { PlayerBar } from "../../../components/PlayerBar";
import { TakeMenu } from "../../../components/TakeMenu";
import type { ModelFile } from "../../../components/TakeRows";
import { findSkin } from "../../../lib/champion-skins";
import { labelOf } from "../../../lib/character/clips";
import type { Translate } from "../../../lib/dict";
import { langAttributeOf } from "../../../lib/localized";
import type { Viewer } from "../state/viewer";
import { PlayLists } from "./PlayLists";
import { Skins } from "./Skins";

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
          <EmbedChip name={skin?.name || `${labelOf(viewer.character)} ${name}`} />
          <Downloads t={t} viewer={viewer} name={name} />
        </div>
      </div>
      <div class="model-view__body">
        <div class="model-view__main">
          <ModelStage
            t={t}
            player={viewer}
            name={name}
            forms={formsOf(t, viewer)}
            onRetry={viewer.retry}
          />
          <PlayerBar t={t} player={viewer}>
            <EffectsToggle t={t} viewer={viewer} />
          </PlayerBar>
        </div>
        <div class="model-view__side">
          <PlayLists t={t} viewer={viewer} />
          <PartList title={t("parts")} player={viewer}>
            <WholeModel t={t} viewer={viewer} />
          </PartList>
        </div>
        <Skins t={t} viewer={viewer} />
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  ModelView.displayName = "ModelView";
}

/** pictures of the model as it stands there, and the model itself with one of its animations or all */
function Downloads({ t, viewer, name }: Pick<ModelViewProps, "t" | "viewer"> & { name: string }) {
  const { look, looks, clips } = viewer.model.value ?? {};
  const clip = viewer.clip.value?.label;
  const count = clips?.clips.length ?? 0;
  const form = look && look !== looks?.[0] ? labelOf(look.name) : undefined;

  const one: ModelFile = {
    title: t(count > 0 ? "downloadOne" : "model3d"),
    note: clip ?? ".glb",
    clip,
    make: (order) => viewer.makeModel("one", order),
  };
  const all: ModelFile = {
    title: t("downloadAll", { n: count }),
    note: t("downloadAllNote"),
    make: (order) => viewer.makeModel("all", order),
  };
  return (
    <TakeMenu
      t={t}
      player={viewer}
      toast={viewer.toast}
      names={[name, form]}
      models={viewer.partsNow().length > 0 ? [one, ...(count > 0 ? [all] : [])] : []}
    />
  );
}

/** the models of a skin that has several, such as Elementalist Lux */
function formsOf(t: Translate, { model, pick }: Viewer): StageForms {
  const { look, looks = [] } = model.value ?? {};
  return {
    options: looks.map(({ name }) => ({ id: name, name: name ? labelOf(name) : t("defaultForm") })),
    picked: look?.name,
    onPick: (form) => pick({ form }),
  };
}

function EffectsToggle({ t, viewer: { effects } }: Omit<ModelViewProps, "files">) {
  return (
    <button
      type="button"
      class={`chip model-player__toggle${effects.isOn.value ? " on" : ""}`}
      aria-pressed={effects.isOn.value}
      aria-label={t("effects")}
      title={t("effects")}
      onClick={effects.toggle}
    >
      <svg class="i" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M11 3.5l1.9 5.6 5.6 1.9-5.6 1.9L11 18.5l-1.9-5.6L3.5 11l5.6-1.9zM18.5 15l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z" />
      </svg>
    </button>
  );
}

/** one switch for the whole model, to look at its effects alone */
function WholeModel({ t, viewer }: Omit<ModelViewProps, "files">) {
  return (
    <label class="model-parts__whole">
      <input type="checkbox" checked={viewer.isModelShown.value} onChange={viewer.toggleModel} />
      <span>{t("showModel")}</span>
    </label>
  );
}
