// The parts of the game to look in.
import type { FunctionComponent } from "preact";
import { KindBar } from "../../../components/KindBar";
import { placesOf } from "../state/places";
import type { InsideProps } from "./Inside";

/** a press on a part puts its path in the path field */
export const PlacesBar: FunctionComponent<Pick<InsideProps, "t" | "search">> = ({ t, search }) => {
  const [game] = search.patch.split("/");
  const places = Object.entries(placesOf(game));
  const shown = places.find(([, path]) => path === search.query.value.path.trim());
  return (
    <KindBar
      kinds={places.map(([id]) => ({ id, title: t(`in_${id}`) }))}
      shown={shown?.[0] ?? ""}
      onShow={(id) => search.ask({ path: placesOf(game)[id] })}
    />
  );
};

if (import.meta.env.MODE === "development") {
  PlacesBar.displayName = "PlacesBar";
}
