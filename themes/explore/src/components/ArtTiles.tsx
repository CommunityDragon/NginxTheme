// Some things under a heading, as tiles that lead to their pages: the cards of a deck, the skins of a
// fighter. Its styles are in styles/list-views.css.
import type { FunctionComponent } from "preact";
import { type ArtThing, ArtTile, TILE, type TileShape } from "./ArtTile";
import { InnerLink } from "./InnerLink";

/** a tile, and where it leads: nowhere without `link` */
export interface LinkedArt {
  key: string;
  link?: { href: string; onPick: () => void };
  thing: ArtThing;
}

/** ArtTiles' props */
export interface ArtTilesProps {
  title: string;
  tiles: LinkedArt[];
  shape?: TileShape;
  /** a title that ends with a number stands without that of the tiles */
  isUncounted?: boolean;
}

/** nothing when there are none */
export const ArtTiles: FunctionComponent<ArtTilesProps> = (props) => {
  const { title, tiles, shape = TILE, isUncounted } = props;
  if (tiles.length === 0) {
    return null;
  }
  return (
    <section class="numbers-group">
      <h3>
        {title}
        {!isUncounted && <span class="num">{tiles.length}</span>}
      </h3>
      <div class="art-tiles" style={{ "--tile": `${shape.width}px` }}>
        {tiles.map(({ key, link, thing }) =>
          link ? (
            <InnerLink key={key} class={shape.look} {...link}>
              <ArtTile thing={thing} />
            </InnerLink>
          ) : (
            <div key={key} class={shape.look}>
              <ArtTile thing={thing} />
            </div>
          ),
        )}
      </div>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  ArtTiles.displayName = "ArtTiles";
}
