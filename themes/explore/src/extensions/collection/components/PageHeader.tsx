// What a page is about: the name, what it is, and the ways to its file, its 3D model, its sounds and its links.
import type { FunctionComponent } from "preact";
import { t as siteText } from "../../../api";
import { ListHeader } from "../../../components/ListHeader";
import { PageLink } from "../../../components/PageLink";
import { ShortLinksChip } from "../../../components/ShortLinksChip";
import type { Translate } from "../../../lib/dict";
import { fileOf } from "../../../lib/file-library";
import { hasModels, modelPageUrl } from "../../../lib/models-url";
import { COLLECTION } from "../../../lib/tft-collection";
import type { CollectionState } from "../state/collection";
import type { Listed } from "../state/files";
import { langOf } from "../state/library";
import { filtersOf } from "../state/lists";
import { SoundsLink } from "./SoundsLink";

/** PageHeader's props */
export interface PageHeaderProps {
  t: Translate;
  state: CollectionState;
}

/** without a picture, which the page has right below, and as high before the list is there */
export const PageHeader: FunctionComponent<PageHeaderProps> = ({ t, state }) => {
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
            {level.model && hasModels(version) && (
              <a class="chip" href={modelPageUrl(version, level.model)}>
                {siteText("details.model")}
              </a>
            )}
            <SoundsLink version={version} kind={kind} thing={level} text={t("sounds")} />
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
