// Some things under a heading, as tiles: the cards a card makes, the deck of a champion.
import type { FunctionComponent } from "preact";
import type { Picks } from "../state/address";
import type { CardsState } from "../state/cards";
import { type ArtThing, ArtTile, TILE_WIDTH } from "./ArtTile";
import { PageLink } from "./PageLink";

/** a tile, and where it leads: nowhere without `to` */
export interface LinkedTile {
  key: string;
  to?: Picks;
  thing: ArtThing;
}

/** Tiles' props */
export interface TilesProps {
  state: CardsState;
  title: string;
  tiles: LinkedTile[];
}

/** nothing when there are none */
export const Tiles: FunctionComponent<TilesProps> = ({ state, title, tiles }) => {
  if (tiles.length === 0) {
    return null;
  }
  return (
    <section class="numbers-group">
      <h3>
        {title}
        <span class="num">{tiles.length}</span>
      </h3>
      <div class="art-tiles" style={{ "--tile": `${TILE_WIDTH}px` }}>
        {tiles.map(({ key, to, thing }) =>
          to ? (
            <PageLink key={key} state={state} to={to} class="art-tile">
              <ArtTile state={state} thing={thing} />
            </PageLink>
          ) : (
            <div key={key} class="art-tile">
              <ArtTile state={state} thing={thing} />
            </div>
          ),
        )}
      </div>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  Tiles.displayName = "Tiles";
}
