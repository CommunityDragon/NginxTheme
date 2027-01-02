// The ways that a list can show: as tiles, in a table, a few side by side. In the row over it (components/KindBar).
import type { FunctionComponent } from "preact";
import { useNarrow } from "../lib/narrow";
import { ChoiceBar, type ChoiceBarProps } from "./ChoiceBar";
import { FilterSelect } from "./FilterSelect";

/** beside each other, and behind one button on a phone */
export const ListForms: FunctionComponent<ChoiceBarProps> = (props) =>
  useNarrow() ? <FilterSelect {...props} icon="panels" isAlwaysPicked /> : <ChoiceBar {...props} />;

if (import.meta.env.MODE === "development") {
  ListForms.displayName = "ListForms";
}
