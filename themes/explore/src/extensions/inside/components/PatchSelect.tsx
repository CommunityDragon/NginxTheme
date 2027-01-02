// The patches that can be searched, in the bar of the sheet.
import { useSignal } from "@preact/signals";
import type { FunctionComponent } from "preact";
import { useEffect } from "preact/hooks";
import { FilterSelect } from "../../../components/FilterSelect";
import { channelsOf } from "../state/places";
import { searchOn } from "../state/search";
import { type Pack, packName, packs } from "../state/service";
import type { InsideProps } from "./Inside";

/** with the same words and the same part */
export const PatchSelect: FunctionComponent<InsideProps> = ({ t, search, ended }) => {
  const searchable = useSignal<Record<string, Pack>>({});
  useEffect(() => {
    packs(ended).then(
      (list) => {
        searchable.value = list;
      },
      () => {}, // the versions stay out
    );
  }, []);

  const [game] = search.patch.split("/");
  return (
    <div class="view-version">
      <FilterSelect
        label={t("patch")}
        choices={channelsOf(game).map((channel) => ({
          id: `${game}/${channel}`,
          name: channel,
          about: searchable.value[packName(`${game}/${channel}`)]?.patch,
        }))}
        picked={search.patch}
        onPick={(patch) => window.location.assign(searchOn(patch, search.query.value))}
        isAlwaysPicked
      />
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  PatchSelect.displayName = "PatchSelect";
}
