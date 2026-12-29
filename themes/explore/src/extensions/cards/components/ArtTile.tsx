// A tile with a picture of the game on top: a card, a champion, an adventure or a foe.
import type { ComponentChildren, FunctionComponent } from "preact";
import type { CardsState } from "../state/cards";
import { langOf } from "../state/names";
import { pictureOf } from "../state/pictures";

/** what a tile shows */
export interface ArtThing {
  name: string;
  /** null for what the game has no picture of */
  picture: string | null;
  /** the picture is a circle: the tile shows its middle */
  isRound?: boolean;
  /** on the picture's corner: what a card costs */
  badge?: string | number;
  /** on the other corner: how many of it a deck has */
  count?: number;
  /** a line under the name */
  about?: ComponentChildren;
}

/** ArtTile's props */
export interface ArtTileProps {
  state: CardsState;
  /** none while the list is on its way */
  thing?: ArtThing;
}

/** under the picture is room for a name of two lines and the line about it */
const TEXT_HEIGHT = 68;

/** how wide a tile is at least, and what is between two of them */
export const TILE_WIDTH = 158;
export const TILE_GAP = 12;

/** the picture is 3 to 2 */
export const tileHeight = (width: number) => Math.round((width * 2) / 3) + TEXT_HEIGHT;

/** inside a link with the class "art-tile"; it has its size from the start */
export const ArtTile: FunctionComponent<ArtTileProps> = ({ state, thing }) => {
  const source = pictureOf(state.version, thing?.picture ?? null, 320);
  return (
    <>
      <span class={thing?.isRound ? "art-tile__picture is-round" : "art-tile__picture"}>
        {source && <img src={source} alt="" loading="lazy" decoding="async" />}
        {thing?.badge !== undefined && <span class="art-tile__badge num">{thing.badge}</span>}
        {thing?.count && <span class="art-tile__badge is-count num">×{thing.count}</span>}
      </span>
      {thing && (
        <span class="art-tile__text">
          <b lang={langOf(state, thing.name)}>{thing.name}</b>
          <span class="art-tile__about">{thing.about}</span>
        </span>
      )}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ArtTile.displayName = "ArtTile";
}
