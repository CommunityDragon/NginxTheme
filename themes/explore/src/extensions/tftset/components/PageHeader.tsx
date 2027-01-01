// What a page is about: the picture, the name, which opens the list of all, and its file.
import type { ComponentChildren, FunctionComponent } from "preact";
import { ShortLinksChip } from "../../../components/ShortLinksChip";
import { ThingHeader } from "../../../components/ThingHeader";
import type { Translate } from "../../../lib/dict";
import { listOf, PARAMETERS } from "../state/address";
import { fileOf } from "../state/files";
import { pictureOf, thingsOf } from "../state/lists";
import type { SetState } from "../state/tftset";
import { lookOf } from "./signs";

/** PageHeader's props */
export interface PageHeaderProps {
  t: Translate;
  state: SetState;
  /** a line under the name */
  subtitle: ComponentChildren;
  /** more links, before the one to the file */
  children?: ComponentChildren;
}

/** the name opens the list of all */
export const PageHeader: FunctionComponent<PageHeaderProps> = (props) => {
  const { t, state, subtitle, children } = props;
  const { kind, key } = state.picks.value;
  const list = listOf(kind);
  const thing = state.thing.value;

  return (
    <ThingHeader
      icon={thing && pictureOf(state.version, thing.icon)}
      look={lookOf(kind, thing && "tier" in thing ? thing.tier : undefined)}
      label={t(kind)}
      name={thing?.name}
      lang={state.textLang}
      picked={key}
      rows={thingsOf(state, list)}
      onPick={(picked) => state.pick({ kind, key: picked })}
      subtitle={subtitle}
    >
      {children}
      <ShortLinksChip version={state.version} kind={PARAMETERS[list]} id={key} />
      <a class="chip" href={fileOf(state.version, list)} title={t("file")}>
        JSON
      </a>
    </ThingHeader>
  );
};

if (import.meta.env.MODE === "development") {
  PageHeader.displayName = "PageHeader";
}
