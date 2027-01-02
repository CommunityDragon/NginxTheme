// A tile with a picture of the game on top: a card, a champion, a skin. Its styles are in
// styles/list-views.css.
import type { ComponentChildren, FunctionComponent } from "preact";

/** what a tile shows */
export interface ArtThing {
  name: string;
  /** of the name, when it is not in the page's language */
  lang?: string;
  /** the small picture's address, none for what the game has no picture of */
  source?: string;
  /** in the place of a picture that the game does not have */
  word?: string;
  /** classes of the picture: "is-round" for a circle, of which the tile shows the middle */
  look?: string;
  /** on the picture's corner: what a card costs */
  badge?: ComponentChildren;
  /** on the other corner: how many of it a deck has */
  count?: number;
  /** a line under the name */
  about?: ComponentChildren;
}

/** ArtTile's props */
export interface ArtTileProps {
  /** none while the list is on its way */
  thing?: ArtThing;
}

/** Under the picture is room for a name of one line and the line about it. With the gap to the next row that leaves a
 *  name of two lines its room too, and most tiles without a hole under them (.art-tile__text) */
const TEXT_HEIGHT = 58;
const NAME_HEIGHT = 40;

/** the tiles of a list are alike */
export interface TileShape {
  /** how wide one is at least */
  width: number;
  /** how high its picture is for that */
  ratio: number;
  /** the classes of the link around it */
  look: string;
  /** there is no line about them */
  isNameOnly?: boolean;
}

/** a picture of 3 to 2 */
export const TILE: TileShape = { width: 158, ratio: 2 / 3, look: "art-tile" };

/** what is between two tiles */
export const TILE_GAP = 12;

/** how high a tile is that is `width` wide */
export const tileHeight = ({ ratio, isNameOnly }: TileShape, width: number) =>
  Math.round(width * ratio) + (isNameOnly ? NAME_HEIGHT : TEXT_HEIGHT);

/** inside a link with the look of its shape; it has its size from the start */
export const ArtTile: FunctionComponent<ArtTileProps> = ({ thing }) => {
  const { name, lang, source, word, look, badge, count, about } = thing ?? {};
  return (
    <>
      <span class={look ? `art-tile__picture ${look}` : "art-tile__picture"}>
        {source && <img src={source} alt="" loading="lazy" decoding="async" />}
        {word && <span class="art-tile__word">{word}</span>}
        {badge !== undefined && <span class="art-tile__badge num">{badge}</span>}
        {count && <span class="art-tile__badge is-count num">×{count}</span>}
      </span>
      {thing && (
        <span class="art-tile__text">
          <b lang={lang}>{name}</b>
          <span class="art-tile__about">{about}</span>
        </span>
      )}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ArtTile.displayName = "ArtTile";
}
