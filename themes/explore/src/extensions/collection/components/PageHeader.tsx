// What a page is about: the name, what it is, and the ways to its file, its 3D model, its sounds and its links.
import type { FunctionComponent } from "preact";
import { t as siteText } from "../../../api";
import { ListHeader } from "../../../components/ListHeader";
import { PageLink } from "../../../components/PageLink";
import { ShortLinksChip } from "../../../components/ShortLinksChip";
import { SoundsLink } from "../../../components/SoundsLink";
import type { Translate } from "../../../lib/dict";
import { fileOf } from "../../../lib/file-library";
import { hasModels, modelPageUrl } from "../../../lib/models-url";
import { COLLECTION, type Collectible } from "../../../lib/tft-collection";
import type { CollectionState } from "../state/collection";
import type { Listed } from "../state/files";
import { langOf } from "../state/library";
import { filtersOf } from "../state/lists";
import { soundsOf } from "../state/sounds";
import { ONLY_PICTURES } from "./things";

/** PageHeader's props */
export interface PageHeaderProps {
  t: Translate;
  state: CollectionState;
  /** everything about the level that shows, when it is there */
  whole?: Collectible;
}

/** without a picture, which the page has right below, and as high before the list is there */
export const PageHeader: FunctionComponent<PageHeaderProps> = ({ t, state, whole }) => {
  const { version } = state;
  const { kind } = state.picks.value;
  const level = state.level.value;
  return (
    <ListHeader
      state={state}
      label={t(kind)}
      isPlain
      headOf={({ thing: { name } }: Listed) => ({ name, lang: langOf(state, name) })}
      isLong
      file={{ href: fileOf(version, kind, state.locale.value), title: t("file") }}
      tools={
        level && (
          <>
            {hasModels(version) && !ONLY_PICTURES.includes(kind) && (
              <ModelLink version={version} whole={whole} />
            )}
            {!ONLY_PICTURES.includes(kind) && (
              <SoundsLink
                version={version}
                find={(lists) => soundsOf(version, lists, kind, level)}
                text={t("sounds")}
              />
            )}
            <ShortLinksChip version={version} kind={COLLECTION[kind]} id={level.key} />
          </>
        )
      }
    >
      {t(COLLECTION[kind])}
      <FamilyLink state={state} />
    </ListHeader>
  );
};

if (import.meta.env.MODE === "development") {
  PageHeader.displayName = "PageHeader";
}

/** has its place until it is known that there is no model */
function ModelLink({ version, whole }: { version: string; whole?: Collectible }) {
  if (whole && !whole.model) {
    return null;
  }
  return (
    <a
      class="chip"
      href={whole?.model ? modelPageUrl(version, whole.model) : undefined}
      style={{ visibility: whole ? undefined : "hidden" }}
    >
      {siteText("details.model")}
    </a>
  );
}

/** its species or its group, with all others of it. Nothing in a list where everything is in the same one */
function FamilyLink({ state }: Pick<PageHeaderProps, "state">) {
  const { shown, entries } = state;
  const { kind, thing } = shown.value ?? {};
  if (!kind || !thing?.family || !filtersOf(kind, entries.value).includes("of")) {
    return null;
  }
  const { key, name } = thing.family;
  return (
    <>
      {" · "}
      <PageLink
        state={state}
        to={{ kind, key: "", filters: { of: [key] } }}
        class="owner-link"
        lang={langOf(state, name)}
      >
        {name}
      </PageLink>
    </>
  );
}
