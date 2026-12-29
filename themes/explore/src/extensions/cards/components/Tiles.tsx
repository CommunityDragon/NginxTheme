// Some things under a heading, as tiles: the cards a card makes, the deck of a champion.
import type { FunctionComponent } from "preact";
import type { ArtThing } from "../../../components/ArtTile";
import { ArtTiles } from "../../../components/ArtTiles";
import type { Picks } from "../state/address";
import type { CardsState } from "../state/cards";
import { linkTo } from "./PageLink";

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
export const Tiles: FunctionComponent<TilesProps> = ({ state, title, tiles }) => (
  <ArtTiles
    title={title}
    tiles={tiles.map(({ key, to, thing }) => ({ key, thing, link: to && linkTo(state, to) }))}
  />
);

if (import.meta.env.MODE === "development") {
  Tiles.displayName = "Tiles";
}
