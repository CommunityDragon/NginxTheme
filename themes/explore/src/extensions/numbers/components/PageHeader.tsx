// Whose numbers these are.
import type { ComponentChildren, FunctionComponent } from "preact";
import { ShortLinksChip } from "../../../components/ShortLinksChip";
import { ThingHeader } from "../../../components/ThingHeader";
import type { Translate } from "../../../lib/dict";
import { isCopy, PARAMETERS } from "../state/address";
import { pictureOf, rowsOf } from "../state/lists";
import type { NumbersState } from "../state/numbers";

/** PageHeader's props */
export interface PageHeaderProps {
  t: Translate;
  state: NumbersState;
  /** a line under the name */
  subtitle?: ComponentChildren;
  /** links on the right */
  children?: ComponentChildren;
}

/** what the short links call a rune; the other kinds have the same name there */
const RUNE = "perk";

/** the picture and the name from the list, which is there first most of the time; what only another mode has is not
 *  in it */
export const PageHeader: FunctionComponent<PageHeaderProps> = (props) => {
  const { t, state, subtitle, children } = props;
  const { kind, key } = state.picks.value;
  const { rows, lang } = rowsOf(state, kind);
  const listed = rows.find((row) => row.key === key);
  const own = kind === "champions" ? state.champion.value : state.outline.value;

  return (
    <ThingHeader
      icon={listed?.icon ?? pictureOf(state.patch, own?.icon)}
      look={kind === "augments" ? "is-sign" : undefined}
      label={t(kind)}
      name={listed?.name ?? own?.name ?? state.history.name.value}
      lang={lang}
      picked={key}
      rows={rows}
      onPick={(picked) => state.pick({ kind, key: picked })}
      subtitle={subtitle}
    >
      {children}
      {(kind === "units" || !isCopy(key)) && (
        <ShortLinksChip
          version={state.patch}
          kind={kind === "runes" ? RUNE : PARAMETERS[kind]}
          id={key}
        />
      )}
    </ThingHeader>
  );
};

if (import.meta.env.MODE === "development") {
  PageHeader.displayName = "PageHeader";
}
