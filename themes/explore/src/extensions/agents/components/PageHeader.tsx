// What a page is about: the picture, the name, which opens the list of all, what it belongs to, and its file.
import type { ComponentChildren, FunctionComponent } from "preact";
import { t as siteText } from "../../../api";
import { ListHeader } from "../../../components/ListHeader";
import { ModelLink } from "../../../components/ModelLink";
import { ShortLinksChip } from "../../../components/ShortLinksChip";
import type { Translate } from "../../../lib/dict";
import { fileOf } from "../../../lib/file-library";
import { hasSoundLists, soundListUrl, weaponSoundsUrl } from "../../../lib/sounds-url";
import { pictureOf } from "../../../lib/version-pictures";
import { isOverview, isSheet, PARAMETERS, type ThingKind } from "../state/address";
import type { AgentsState } from "../state/agents";
import type { Listed } from "../state/files";
import { langOf } from "../state/library";
import { nameOf } from "../state/lists";
import { iconOf, LOOKS } from "./things";

/** PageHeader's props */
export interface PageHeaderProps {
  t: Translate;
  state: AgentsState;
  /** the line under the name */
  children?: ComponentChildren;
}

/** of these there are hundreds, and the browser's own list gets slow */
const LONG: ThingKind[] = ["skins", "themes", "cards", "sprays", "buddies", "titles", "bundles"];

/** those whose picture says nothing as small as it is here: the page has it right below */
const PLAIN: ThingKind[] = [
  "skins",
  "weapons",
  "themes",
  "titles",
  "borders",
  "maps",
  "modes",
  "passes",
  "bundles",
  "seasons",
  "events",
];

/** those that the page of short links does not know */
const WITHOUT_LINKS: ThingKind[] = ["passes", "bundles", "seasons", "events"];

/** those that the 3D view has models of */
const IN_3D: ThingKind[] = ["skins", "buddies", "agents", "maps"];

/** as high before the lists are there */
export const PageHeader: FunctionComponent<PageHeaderProps> = ({ t, state, children }) => {
  const { kind, key } = state.picks.value;
  if (isOverview(kind) || isSheet(kind)) {
    return null;
  }

  const listed = state.shown.value;
  const sounds = hasSoundLists(state.version) && soundsOf(state.version, listed);
  return (
    <ListHeader
      state={state}
      label={t(kind)}
      look={LOOKS[kind]}
      isPlain={PLAIN.includes(kind) || !state.hasPictures}
      headOf={(listed: Listed) => ({
        name: nameOf(listed),
        lang: langOf(state, nameOf(listed)),
        source: pictureOf(state.version, iconOf(state, listed).path, 80),
      })}
      isLong={LONG.includes(kind)}
      file={{ href: fileOf(state.version, kind, state.locale.value), title: t("file") }}
      tools={
        <>
          {IN_3D.includes(kind) && (
            <ModelLink
              version={state.version}
              id={state.shown.value?.thing.id}
              isMap={kind === "maps"}
              text={siteText("details.model")}
            />
          )}
          {sounds && (
            <a class="chip" href={sounds}>
              {t("sounds")}
            </a>
          )}
          {!WITHOUT_LINKS.includes(kind) && (
            <ShortLinksChip version={state.version} kind={PARAMETERS[kind]} id={key} />
          )}
        </>
      }
    >
      {children}
    </ListHeader>
  );
};

if (import.meta.env.MODE === "development") {
  PageHeader.displayName = "PageHeader";
}

function soundsOf(version: string, listed?: Listed) {
  if (listed?.kind === "agents") {
    return soundListUrl(version, listed.thing.id);
  }
  if (listed?.kind === "weapons") {
    return weaponSoundsUrl(version, listed.thing.id);
  }
  if (listed?.kind === "skins") {
    return weaponSoundsUrl(version, listed.thing.weapon, listed.thing.id);
  }
  return undefined;
}
