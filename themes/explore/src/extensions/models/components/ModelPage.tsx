// A unit in 3D: the stage with its player, its animations and its parts beside it, and the file to save.
// Every box has its final size from the start, so nothing moves while the list or a model loads.
import { Fragment, type FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import { ListHeader } from "../../../components/ListHeader";
import { ModelStage, type StageForms } from "../../../components/ModelStage";
import { PartList } from "../../../components/PartList";
import { PlayerBar } from "../../../components/PlayerBar";
import { clipRows, PlayRows } from "../../../components/PlayRows";
import type { Translate } from "../../../lib/dict";
import { smallPicture } from "../../../lib/small-picture";
import { hasSoundLists, soundListUrl } from "../../../lib/sounds-url";
import { hasSet, setPageUrl } from "../../../lib/tft-set";
import { folderOf } from "../state/library";
import type { ModelsState } from "../state/models";

/** ModelPage's props */
export interface ModelPageProps {
  t: Translate;
  state: ModelsState;
}

/** the whole page */
export const ModelPage: FunctionComponent<ModelPageProps> = ({ t, state }) => {
  const { player } = state;
  const unit = state.shown.value?.thing;
  return (
    <>
      <Header t={t} state={state} />
      <div class="model-view__body">
        <div class="model-view__main">
          <ModelStage
            t={t}
            player={player}
            name={unit?.name ?? ""}
            forms={formsOf(t, state)}
            onRetry={state.retry}
          />
          <PlayerBar t={t} player={player} />
        </div>
        {/* what it has shows once it is known: an arena has no animations */}
        <div class={unit ? "model-view__side" : "model-view__side is-waiting"}>
          <Animations t={t} state={state} />
          <PartList title={t("parts")} player={player} />
        </div>
      </div>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ModelPage.displayName = "ModelPage";
}

function Header({ t, state }: ModelPageProps) {
  const folder = folderOf(state.version);
  const file = state.form.value?.model.file;
  return (
    <ListHeader
      state={state}
      label={t(state.listShown.value)}
      headOf={({ thing }) => ({
        name: thing.name,
        lang: thing.lang,
        source: smallPicture(thing.picture, 80),
      })}
      // the browser's own list gets slow with hundreds of names
      isLong={state.listShown.value === "legends"}
      file={{ href: `${folder}models.json`, title: t("file") }}
      tools={
        <a class="btn primary" href={file && folder + file} aria-disabled={!file} download={file}>
          <Icon name="download" class="sm" />
          {t("download")}
        </a>
      }
    >
      <About t={t} state={state} />
    </ListHeader>
  );
}

/** what else says which unit it is, and the way to the numbers of a champion and to its sounds */
function About({ t, state: { version, shown, form } }: ModelPageProps) {
  const { about, lang, champion } = shown.value?.thing ?? {};
  const hasNumbers = champion && hasSet(version);
  // what players own has a number, by which its sounds are found
  const sounds = champion ?? form.value?.model.itemId;
  const links = [
    about && <span lang={lang}>{about}</span>,
    hasNumbers && (
      <a class="owner-link" href={setPageUrl(version, "champion", champion)}>
        {t("stats")}
      </a>
    ),
    sounds && hasSoundLists(version) && (
      <a class="owner-link" href={soundListUrl(version, sounds)}>
        {t("sounds")}
      </a>
    ),
  ].filter(Boolean);

  return links.map((link, place) => (
    <Fragment key={place}>
      {place > 0 && " · "}
      {link}
    </Fragment>
  ));
}

/** the stars of a little legend, or what a champion turns into */
function formsOf(t: Translate, { shown, form, pickForm }: ModelsState): StageForms {
  const { forms = [] } = shown.value?.thing ?? {};
  return {
    options: forms.map(({ model, name }) => ({ id: model.key, name: name || t("defaultForm") })),
    picked: form.value?.model.key,
    onPick: pickForm,
  };
}

/** an arena has none, and its parts take their place */
function Animations({ t, state: { player, listShown } }: ModelPageProps) {
  const rows = clipRows(player);
  if (listShown.value === "arenas") {
    return null;
  }
  return (
    <section class="model-lists">
      <h3 class="model-view__label">
        {t("animations")} {rows.length > 0 && <span class="num">{rows.length}</span>}
      </h3>
      <PlayRows rows={rows} find={t("filter")} none={t("noAnimation")}>
        {player.model.value && <p class="hint">{t("noAnimations")}</p>}
      </PlayRows>
    </section>
  );
}
