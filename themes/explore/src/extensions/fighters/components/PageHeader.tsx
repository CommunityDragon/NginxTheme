// What a page is about: the picture, the name, which opens the list of all, whose it is and how rare, and
// its file.
import type { ComponentChildren, FunctionComponent } from "preact";
import { t as siteText } from "../../../api";
import { ListHeader } from "../../../components/ListHeader";
import { ModelLink } from "../../../components/ModelLink";
import { PageLink } from "../../../components/PageLink";
import { ShortLinksChip } from "../../../components/ShortLinksChip";
import type { Translate } from "../../../lib/dict";
import { fileOf } from "../../../lib/file-library";
import { hasSoundLists, soundListUrl } from "../../../lib/sounds-url";
import { pictureOf } from "../../../lib/version-pictures";
import { PARAMETERS } from "../state/address";
import type { FightersState } from "../state/fighters";
import type { Listed } from "../state/files";
import { fighterOf, langOf } from "../state/library";
import { ownerOf } from "../state/lists";
import { iconPathOf, LOOKS, nameOf, rarityOf } from "./things";

/** PageHeader's props */
export interface PageHeaderProps {
  t: Translate;
  state: FightersState;
  /** the line under the name, in place of whose it is and how rare */
  subtitle?: ComponentChildren;
}

/** those that the 3D views have */
const IN_3D: Listed["kind"][] = ["fighters", "skins", "stages"];

/** the browser's own list gets slow with many names */
const MOST_NAMES = 400;

/** a title has no picture: its fighter stands for it */
const faceOf = (state: FightersState, listed: Listed) =>
  iconPathOf(listed) ?? fighterOf(state, ownerOf(listed.thing))?.portraits.small ?? null;

/** what a fighter, a skin or a stage looks like: a fighter comes in one of the skins */
function lookOf(shown: Listed | undefined) {
  if (shown?.kind === "fighters") {
    return shown.thing.skin ?? undefined;
  }
  return shown?.thing.id;
}

/** as high before the lists are there */
export const PageHeader: FunctionComponent<PageHeaderProps> = ({ t, state, subtitle }) => {
  const { kind, key } = state.picks.value;
  if (kind === "collectibles") {
    return null;
  }

  const shown = state.shown.value;
  return (
    <ListHeader
      state={state}
      label={t(kind)}
      look={LOOKS[kind]}
      headOf={(listed: Listed) => ({
        name: listed.thing.name,
        lang: langOf(state, listed.thing.name),
        source: pictureOf(state.version, faceOf(state, listed), 80),
      })}
      isLong={state.lists[kind].value.length > MOST_NAMES}
      file={{ href: fileOf(state.version, kind, state.locale.value), title: t("file") }}
      tools={
        <>
          {IN_3D.includes(kind) && (
            <ModelLink
              version={state.version}
              id={lookOf(shown)}
              isMap={kind === "stages"}
              text={siteText("details.model")}
            />
          )}
          {kind === "fighters" && hasSoundLists(state.version) && (
            <a class="chip" href={soundListUrl(state.version, key)}>
              {siteText("tools.sounds")}
            </a>
          )}
          <ShortLinksChip
            version={state.version}
            kind={kind === "avatar" ? kind : PARAMETERS[kind]}
            id={key}
          />
        </>
      }
    >
      {subtitle ?? (shown && <Facts t={t} state={state} shown={shown} />)}
    </ListHeader>
  );
};

if (import.meta.env.MODE === "development") {
  PageHeader.displayName = "PageHeader";
}

/** the fighter it belongs to, and the few words that the files have about it */
function Facts({ t, state, shown }: { t: Translate; state: FightersState; shown: Listed }) {
  const { kind, thing } = shown;
  const owner = fighterOf(state, ownerOf(thing));
  const facts = [
    kind === "skins" && thing.isBase && t("base"),
    "rarity" in thing && rarityOf(t, state, thing.rarity),
    kind === "avatar" && nameOf(t, state, "part", thing.part),
    kind === "emotes" && thing.isGroup && t("forTwo"),
    kind === "fuses" && !thing.isPlayable && t("notPlayable"),
  ].filter(Boolean);
  return (
    <>
      {owner && (
        <PageLink state={state} to={{ kind: "fighters", key: owner.id }} class="owner-link">
          {owner.name}
        </PageLink>
      )}
      {owner && facts.length > 0 && " · "}
      {facts.join(" · ")}
    </>
  );
}
