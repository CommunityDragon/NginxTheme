// The version of the game that a view shows, and the way to all others. It stands in the bar of a sheet: of the view
// (the place view.bar) and of one of its things (components/ThingSheet). Its styles are in styles/tearsheet.css.
import type { ReadonlySignal } from "@preact/signals";
import type { FunctionComponent } from "preact";
import { TEST_SERVER } from "../lib/versions";
import { FilterSelect } from "./FilterSelect";

/** VersionSelect's props */
export interface VersionSelectProps {
  label: string;
  /** the view's state (lib/version-choice): "16.24", or with the game before it, "tft/17.1" */
  state: {
    versions: ReadonlySignal<string[]>;
    versionInUse: ReadonlySignal<string>;
    toVersion: (version: string) => void;
  };
}

/** its number and nothing else, which is as wide before the versions are known */
export const VersionSelect: FunctionComponent<VersionSelectProps> = ({ label, state }) => (
  <div class="view-version">
    <FilterSelect
      label={label}
      choices={state.versions.value.map((version) => ({ id: version, name: numberOf(version) }))}
      picked={state.versionInUse.value}
      onPick={state.toVersion}
      isAlwaysPicked
    />
  </div>
);

if (import.meta.env.MODE === "development") {
  VersionSelect.displayName = "VersionSelect";
}

function numberOf(version: string) {
  const number = version.slice(version.lastIndexOf("/") + 1);
  return number === TEST_SERVER ? "PBE" : number;
}
