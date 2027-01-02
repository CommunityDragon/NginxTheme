// The versions of a map, over the stage: what each dragon makes of the Rift, or an arena before and after it levels up.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { Option } from "../state/layers";

/** Versions's props */
export interface VersionsProps {
  t: Translate;
  label: string;
  options: Option[];
  picked: number;
  onPick(bit: number): void;
}

/** the versions of a map, one row; none for a map with one version */
export const Versions: FunctionComponent<VersionsProps> = (props) => {
  const { t, label, options, picked, onPick } = props;
  return options.length === 0 ? null : (
    <div class="tabs" role="group" aria-label={label}>
      {options.map(({ bit, text }) => (
        <button
          key={bit}
          type="button"
          class={bit === picked ? "on" : ""}
          aria-pressed={bit === picked}
          onClick={() => onPick(bit)}
        >
          {t(text)}
        </button>
      ))}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  Versions.displayName = "Versions";
}
