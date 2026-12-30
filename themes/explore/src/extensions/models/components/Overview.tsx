// All units of a list that the typed text leaves, as tiles with the game's own pictures.
import type { FunctionComponent } from "preact";
import { ArtTile, tileHeight } from "../../../components/ArtTile";
import type { ShelfLayout } from "../../../components/ShelfRows";
import { type Shelf, Shelves } from "../../../components/Shelves";
import type { Translate } from "../../../lib/dict";
import { smallPicture } from "../../../lib/small-picture";
import type { Listed, Unit } from "../state/files";
import type { ModelList, TileLook } from "../state/games";
import { headingsIn } from "../state/lists";
import type { ModelsState } from "../state/models";

/** Overview's props */
export interface OverviewProps {
  t: Translate;
  state: ModelsState;
}

const blankShelves = ({ id, count }: ModelList): Shelf<Listed>[] => [
  { id, kind: "models", things: Array.from({ length: count }, () => undefined) },
];

function layoutOf(tile: TileLook): ShelfLayout<Listed> {
  return {
    look: tile.look,
    columnWidth: tile.width,
    rowHeight: (width) => tileHeight(tile, width),
    inside: (listed) => <ArtTile thing={listed && tileOf(listed.thing, tile)} />,
  };
}

const tileOf = ({ name, lang, cost, picture, about, aboutLang = lang }: Unit, tile: TileLook) => ({
  name,
  lang,
  source: smallPicture(picture, 320) || undefined,
  look: tile.picture,
  badge: cost,
  about: about && !name.includes(about) ? <span lang={aboutLang}>{about}</span> : undefined,
});

/** the tiles under their headings */
export const Overview: FunctionComponent<OverviewProps> = ({ t, state }) => {
  const list = state.listShown.value;
  return (
    <Shelves
      state={state}
      shelves={state.groups.value}
      blanks={() => blankShelves(list)}
      layoutOf={() => layoutOf(list.tile)}
      nameOf={({ id }) => headingOf(t, state, id)}
      none={t("noMatch")}
      clear={t("clear")}
    />
  );
};

if (import.meta.env.MODE === "development") {
  Overview.displayName = "Overview";
}

/** a gun and a fighter have the game's name */
function headingOf(t: Translate, { headings, entries, listShown }: ModelsState, id: string) {
  const { name, lang } =
    headingsIn(headings.value, entries.value).find((heading) => heading.id === id) ?? {};
  return name && id !== listShown.value.id ? <span lang={lang}>{name}</span> : t(id);
}
