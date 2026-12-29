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
  /** classes of the picture: "is-round" for a circle, of which the tile shows the middle */
  look?: string;
  /** on the picture's corner: what a card costs */
  badge?: string | number;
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

/** under the picture is room for a name of two lines and the line about it */
const TEXT_HEIGHT = 68;

/** how wide a tile is at least, and what is between two of them */
export const TILE_WIDTH = 158;
export const TILE_GAP = 12;

/** the picture is 3 to 2 */
export const tileHeight = (width: number) => Math.round((width * 2) / 3) + TEXT_HEIGHT;

/** inside a link with the class "art-tile"; it has its size from the start */
export const ArtTile: FunctionComponent<ArtTileProps> = ({ thing }) => {
  const { name, lang, source, look, badge, count, about } = thing ?? {};
  return (
    <>
      <span class={look ? `art-tile__picture ${look}` : "art-tile__picture"}>
        {source && <img src={source} alt="" loading="lazy" decoding="async" />}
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
