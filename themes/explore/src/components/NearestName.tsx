// A press for who mistyped a name: "Did you mean Teemo?" (lib/nearest-name).
import type { FunctionComponent } from "preact";
import { t } from "../api";

/** NearestName's props */
export interface NearestNameProps {
  /** "" for none */
  name?: string;
  onPick: (name: string) => void;
  class: string;
}

/** nothing without a name */
export const NearestName: FunctionComponent<NearestNameProps> = ({ name, onPick, class: look }) =>
  name ? (
    <button type="button" class={look} onClick={() => onPick(name)}>
      {t("list.nearest", { name })}
    </button>
  ) : null;

if (import.meta.env.MODE === "development") {
  NearestName.displayName = "NearestName";
}
