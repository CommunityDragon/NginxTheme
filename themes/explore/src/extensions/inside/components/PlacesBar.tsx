// The parts of the game to look in, and beside them the patches that can be searched.
import { useSignal } from "@preact/signals";
import type { FunctionComponent } from "preact";
import { useEffect } from "preact/hooks";
import { FilterSelect } from "../../../components/FilterSelect";
import { KindBar } from "../../../components/KindBar";
import { channelsOf, placesOf } from "../state/places";
import { searchOn } from "../state/search";
import { type Pack, packName, packs } from "../state/service";
import type { InsideProps } from "./Inside";

/** a press on a part puts its path in the path field */
export const PlacesBar: FunctionComponent<InsideProps> = ({ t, search, ended }) => {
  const searchable = useSignal<Record<string, Pack>>({});
  useEffect(() => {
    packs(ended).then(
      (list) => {
        searchable.value = list;
      },
      () => {}, // the versions stay out
    );
  }, []);

  const query = search.query.value;
  const [game] = search.patch.split("/");
  const places = Object.entries(placesOf(game));
  const shown = places.find(([, path]) => path === query.path.trim());
  return (
    <KindBar
      kinds={places.map(([id]) => ({ id, title: t(`in_${id}`) }))}
      shown={shown?.[0] ?? ""}
      onShow={(id) => search.ask({ path: placesOf(game)[id] })}
    >
      <div class="view-version">
        <FilterSelect
          label={t("patch")}
          choices={channelsOf(game).map((channel) => ({
            id: `${game}/${channel}`,
            name: channel,
            about: searchable.value[packName(`${game}/${channel}`)]?.patch,
          }))}
          picked={search.patch}
          onPick={(patch) => window.location.assign(searchOn(patch, query))}
          isAlwaysPicked
        />
      </div>
    </KindBar>
  );
};

if (import.meta.env.MODE === "development") {
  PlacesBar.displayName = "PlacesBar";
}
