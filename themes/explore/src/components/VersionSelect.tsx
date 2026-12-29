// The version of the game that a view shows, beside the names of its lists: the way to all others. Its
// styles are in styles/list-views.css.
import type { ReadonlySignal } from "@preact/signals";
import type { FunctionComponent } from "preact";
import { FilterSelect } from "./FilterSelect";

/** VersionSelect's props */
export interface VersionSelectProps {
  label: string;
  /** the view's state (lib/version-choice) */
  state: {
    versions: ReadonlySignal<string[]>;
    versionInUse: ReadonlySignal<string>;
    toVersion: (version: string) => void;
  };
}

/** as wide before the versions are known */
export const VersionSelect: FunctionComponent<VersionSelectProps> = ({ label, state }) => (
  <div class="view-version">
    <FilterSelect
      label={label}
      choices={state.versions.value.map((version) => ({ id: version, name: version }))}
      picked={state.versionInUse.value}
      onPick={state.toVersion}
      isAlwaysPicked
    />
  </div>
);

if (import.meta.env.MODE === "development") {
  VersionSelect.displayName = "VersionSelect";
}
