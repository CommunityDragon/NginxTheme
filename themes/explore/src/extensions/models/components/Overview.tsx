// All units of a list that the typed text leaves, as tiles with the game's own pictures.
import type { FunctionComponent } from "preact";
import { ArtTile, TILE, type TileShape, tileHeight } from "../../../components/ArtTile";
import type { ShelfLayout } from "../../../components/ShelfRows";
import { type Shelf, Shelves } from "../../../components/Shelves";
import type { Translate } from "../../../lib/dict";
import { smallPicture } from "../../../lib/small-picture";
import type { ListName } from "../state/address";
import type { Listed, Unit } from "../state/files";
import { HEADINGS } from "../state/lists";
import type { ModelsState } from "../state/models";

/** Overview's props */
export interface OverviewProps {
  t: Translate;
  state: ModelsState;
}

const SQUARE: TileShape = { width: 132, ratio: 1, look: "art-tile is-square" };

/** the game's pictures of champions and arenas are square */
const SHAPES: Record<ListName, TileShape> = {
  champions: SQUARE,
  monsters: TILE,
  legends: TILE,
  arenas: SQUARE,
};

/** about how many there are: the page is as high before the list is there */
const COUNTS: Record<ListName, number> = {
  champions: 95,
  monsters: 9,
  legends: 800,
  arenas: 140,
};

function blankShelves(list: ListName): Shelf<Listed>[] {
  const [id] = HEADINGS[list];
  return [{ id, kind: "models", things: Array.from({ length: COUNTS[list] }, () => undefined) }];
}

function layoutOf(shape: TileShape): ShelfLayout<Listed> {
  return {
    look: shape.look,
    columnWidth: shape.width,
    rowHeight: (width) => tileHeight(shape, width),
    inside: (listed) => <ArtTile thing={listed && tileOf(listed.thing)} />,
  };
}

const tileOf = ({ name, lang, cost, picture, about }: Unit) => ({
  name,
  lang,
  source: smallPicture(picture, 320) || undefined,
  badge: cost,
  about: about && !name.includes(about) ? <span lang={lang}>{about}</span> : undefined,
});

/** the tiles under their headings */
export const Overview: FunctionComponent<OverviewProps> = ({ t, state }) => {
  const list = state.listShown.value;
  return (
    <Shelves
      state={state}
      shelves={state.groups.value}
      blanks={() => blankShelves(list)}
      layoutOf={() => layoutOf(SHAPES[list])}
      nameOf={({ id }) => t(id)}
      none={t("noMatch")}
      clear={t("clear")}
    />
  );
};

if (import.meta.env.MODE === "development") {
  Overview.displayName = "Overview";
}
