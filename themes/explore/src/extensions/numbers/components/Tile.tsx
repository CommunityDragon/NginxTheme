// What is in a tile of an item, a rune or an augment: its picture, its name and what it costs.
import type { FunctionComponent } from "preact";
import { textLang } from "../state/files";

/** what a tile shows */
export interface TileThing {
  name: string;
  icon: string;
  /** a white sign, which needs something dark behind it on a light page too */
  isSign?: boolean;
  /** in gold */
  price?: number;
}

/** Tile's props */
export interface TileProps {
  thing: TileThing;
}

/** inside a link or a button with the class "numbers-tile" */
export const Tile: FunctionComponent<TileProps> = ({ thing }) => {
  const { name, icon, isSign, price } = thing;
  return (
    <>
      <img
        src={icon}
        alt=""
        width={40}
        height={40}
        loading="lazy"
        decoding="async"
        class={isSign ? "is-sign" : undefined}
      />
      <span class="numbers-tile__text">
        <span class="numbers-tile__name" lang={textLang}>
          {name}
        </span>
        {price !== undefined && price > 0 && <span class="numbers-tile__price num">{price}</span>}
      </span>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  Tile.displayName = "Tile";
}
