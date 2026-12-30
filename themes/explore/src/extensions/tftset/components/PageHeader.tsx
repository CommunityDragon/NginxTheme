// What a page is about: the picture, the name, which opens the list of all, and its file.
import type { ComponentChildren, FunctionComponent } from "preact";
import { ShortLinksChip } from "../../../components/ShortLinksChip";
import { ThingHeader } from "../../../components/ThingHeader";
import type { Translate } from "../../../lib/dict";
import { type ListKind, listOf, PARAMETERS } from "../state/address";
import { fileOf } from "../state/files";
import { rowsOf } from "../state/lists";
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

/** the names are those of the side column */
export const PageHeader: FunctionComponent<PageHeaderProps> = (props) => {
  const { t, state, subtitle, children } = props;
  const { kind, key } = state.picks.value;
  const rows = rowsOf(state);
  const own = rows.find((row) => row.key === key);

  return (
    <ThingHeader
      icon={own?.icon}
      look={lookOf(kind, own?.tier)}
      label={t(kind)}
      name={own?.name}
      lang={state.textLang}
      picked={key}
      rows={rows}
      onPick={(picked) => state.pick({ kind, key: picked })}
      subtitle={subtitle}
    >
      {children}
      <ShortLinksChip version={state.version} kind={PARAMETERS[kind as ListKind]} id={key} />
      <a class="chip" href={fileOf(state.version, listOf(kind))} title={t("file")}>
        JSON
      </a>
    </ThingHeader>
  );
};

if (import.meta.env.MODE === "development") {
  PageHeader.displayName = "PageHeader";
}
