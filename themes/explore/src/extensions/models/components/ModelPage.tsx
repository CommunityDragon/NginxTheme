// A unit in 3D: the stage with its player, its animations and its parts beside it, and the file to save.
// Every box has its final size from the start, so nothing moves while the list or a model loads.
import { Fragment, type FunctionComponent } from "preact";
import { EmbedChip } from "../../../components/EmbedChip";
import { ListHeader } from "../../../components/ListHeader";
import { ModelStage, type StageForms } from "../../../components/ModelStage";
import { PartList } from "../../../components/PartList";
import { PlayerBar } from "../../../components/PlayerBar";
import { clipRows, PlayRows } from "../../../components/PlayRows";
import { TakeMenu } from "../../../components/TakeMenu";
import type { Translate } from "../../../lib/dict";
import { smallPicture } from "../../../lib/small-picture";
import { partNames } from "../state/clips";
import type { Form } from "../state/files";
import { folderOf } from "../state/library";
import type { ModelsState } from "../state/models";
import { ColourRow } from "./ColourRow";

/** ModelPage's props */
export interface ModelPageProps {
  t: Translate;
  state: ModelsState;
}

/** the whole page */
export const ModelPage: FunctionComponent<ModelPageProps> = ({ t, state }) => {
  const { game, player } = state;
  const { hasNoPlayer } = state.listShown.value;
  const unit = state.shown.value?.thing;
  const { key = "" } = state.form.value?.model ?? {};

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
          <ColourRow t={t} state={state} />
          {!hasNoPlayer && <PlayerBar t={t} player={player} />}
        </div>
        {/* what it has shows once it is known: an arena has no animations */}
        <div class={unit ? "model-view__side" : "model-view__side is-waiting"}>
          <Animations t={t} state={state} />
          <PartList
            title={t("parts")}
            player={player}
            namesOf={game.hasSurfaces ? (names) => partNames(names, key) : undefined}
          >
            {state.textures.value && (
              <a class="owner-link" href={state.textures.value}>
                {t("textures")}
              </a>
            )}
          </PartList>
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
  const list = state.listShown.value;
  return (
    <ListHeader
      state={state}
      label={t(list.id)}
      look={list.tile.picture}
      headOf={({ thing }) => ({
        name: thing.name,
        lang: thing.lang,
        source: smallPicture(thing.picture, 80),
      })}
      isLong={list.isLong ?? false}
      file={{ href: `${folder}models.json`, title: t("file") }}
      tools={
        <>
          <EmbedChip name={state.shown.value?.thing.name ?? ""} />
          <Downloads t={t} state={state} />
        </>
      }
    >
      <About t={t} state={state} />
    </ListHeader>
  );
}

/** pictures of the model as it stands there, and its file */
function Downloads({ t, state }: ModelPageProps) {
  const { shown, form, colour, player, version, toast } = state;
  const { name, forms = [] } = shown.value?.thing ?? {};
  const { colours = [], model } = form.value ?? {};
  const isFirst = colour.value === colours[0];
  const formName = form.value && form.value !== forms[0] ? nameOf(t, form.value) : undefined;
  return (
    <TakeMenu
      t={t}
      player={player}
      toast={toast}
      names={[name, formName, isFirst ? undefined : colour.value?.name]}
      models={
        model?.file
          ? [{ title: t("model3d"), note: ".glb", href: folderOf(version) + model.file }]
          : []
      }
    />
  );
}

/** what else says which unit it is, and the ways to what other pages have about it */
function About({ t, state: { game, version, shown, form } }: ModelPageProps) {
  const unit = shown.value?.thing;
  if (!unit || !form.value) {
    return null;
  }
  const { about, lang, aboutLang = lang, rarity } = unit;
  const links = [
    about && <span lang={aboutLang}>{about}</span>,
    rarity && <span>{rarity}</span>,
    ...game.linksOf(version, unit, form.value).map(({ href, text }) => (
      <a class="owner-link" href={href}>
        {t(text)}
      </a>
    )),
  ].filter(Boolean);

  return links.map((link, place) => (
    <Fragment key={place}>
      {place > 0 && " · "}
      {link}
    </Fragment>
  ));
}

const nameOf = (t: Translate, { name, level }: Form) =>
  level ? t("level", { n: level }) : name || t("defaultForm");

/** the stars of a little legend, what a champion turns into, the levels of a gun, what a fighter throws */
function formsOf(t: Translate, { shown, form, pickForm }: ModelsState): StageForms {
  const { forms = [] } = shown.value?.thing ?? {};
  return {
    options: forms.map((one) => ({ id: one.model.key, name: nameOf(t, one), lang: one.lang })),
    picked: form.value?.model.key,
    onPick: pickForm,
  };
}

/** an arena has none, and its parts take their place */
function Animations({ t, state: { player, clips, listShown } }: ModelPageProps) {
  const rows = clipRows(player, clips.value ?? []);
  if (listShown.value.isStill) {
    return null;
  }
  return (
    <section class="model-lists">
      <h3 class="model-view__label">
        {t("animations")} {rows.length > 0 && <span class="num">{rows.length}</span>}
      </h3>
      <PlayRows rows={rows} find={t("filter")} none={t("noAnimation")}>
        {clips.value && <p class="hint">{t("noAnimations")}</p>}
      </PlayRows>
    </section>
  );
}
