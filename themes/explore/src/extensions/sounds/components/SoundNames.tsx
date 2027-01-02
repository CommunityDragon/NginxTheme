// The names of what has sounds under their headings, each a link to its sounds.
import type { FunctionComponent } from "preact";
import { ArtTile, type TileShape, tileHeight } from "../../../components/ArtTile";
import { NAME_ROW_HEIGHT, NameRow } from "../../../components/NameRow";
import type { ShelfLayout } from "../../../components/ShelfRows";
import { type Shelf, Shelves, type ShelvesProps } from "../../../components/Shelves";

/** a champion, an agent, a weapon, a piece of music */
export interface Named {
  /** the list it is in */
  kind: string;
  thing: {
    id: string;
    name: string;
    lang?: string;
    picture?: string;
    /** a class of the picture */
    look?: string;
  };
}

/** SoundNames' props */
export interface SoundNamesProps {
  state: ShelvesProps<Named>["state"];
  shelves: Shelf<Named>[];
  /** the heading of a shelf, and of the one that stands there until the list is there */
  nameOf: (id: string) => string;
  blank: string;
  /** when nothing is found */
  none: string;
  clear: string;
}

/** three beside each other on a phone */
const TILE: TileShape = { width: 108, ratio: 1, look: "art-tile is-square", isNameOnly: true };
/** names such as "Summoner's Rift · Seasonal · 25s 1" end with what tells them apart */
const NAME_WIDTH = 240;
/** more than a page has room for */
const BLANKS = 60;

/** tiles for those with pictures, rows of names for the others */
export const SoundNames: FunctionComponent<SoundNamesProps> = (props) => {
  const { state, nameOf, blank, none, clear } = props;
  // each shelf has a look of its own, and the layout is asked for by the kind
  const shelves = props.shelves.map((shelf) => ({ ...shelf, kind: shelf.id }));
  return (
    <Shelves<Named>
      state={state}
      shelves={shelves}
      blanks={() => [
        { id: blank, kind: blank, things: Array.from({ length: BLANKS }, () => undefined) },
      ]}
      layoutOf={(id) => layoutOf(shelves.find((shelf) => shelf.id === id)?.things ?? [])}
      nameOf={({ id }) => nameOf(id)}
      none={none}
      clear={clear}
    />
  );
};

if (import.meta.env.MODE === "development") {
  SoundNames.displayName = "SoundNames";
}

function layoutOf(things: (Named | undefined)[]): ShelfLayout<Named> {
  if (things.length > 0 && !things.some((one) => one?.thing.picture)) {
    return {
      look: "name-row",
      columnWidth: NAME_WIDTH,
      rowHeight: () => NAME_ROW_HEIGHT,
      inside: (listed) => <NameRow thing={listed?.thing} />,
    };
  }
  return {
    look: TILE.look,
    columnWidth: TILE.width,
    rowHeight: (width) => tileHeight(TILE, width),
    inside: (listed) => (
      <ArtTile
        thing={
          listed && {
            name: listed.thing.name,
            lang: listed.thing.lang,
            source: listed.thing.picture,
            look: listed.thing.look ?? "is-whole",
          }
        }
      />
    ),
  };
}
