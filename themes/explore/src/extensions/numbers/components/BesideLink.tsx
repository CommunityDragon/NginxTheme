// From the page of a champion or an item to it side by side with others, those that were picked before.
import type { FunctionComponent } from "preact";
import { InnerLink } from "../../../components/InnerLink";
import type { Translate } from "../../../lib/dict";
import { withOne } from "../../../lib/number-pages";
import type { NumbersState } from "../state/numbers";

/** BesideLink's props */
export interface BesideLinkProps {
  t: Translate;
  state: NumbersState;
}

/** a chip */
export const BesideLink: FunctionComponent<BesideLinkProps> = ({ t, state }) => {
  const { kind, key, table } = state.picks.value;
  const compare = withOne(table.compare, key);
  const to = { kind, key: "", table: { ...table, form: "side" as const, compare } };
  return (
    <InnerLink class="chip" {...state.linkTo(to)}>
      {t("sideBySide")}
    </InnerLink>
  );
};

if (import.meta.env.MODE === "development") {
  BesideLink.displayName = "BesideLink";
}
